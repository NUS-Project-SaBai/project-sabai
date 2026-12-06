import { z } from "zod";
import { router, protectedProcedure } from "@/server/trpc";
import { withUserTransaction } from "@/db/withUserTransaction";
import { createOrderInput } from "@/server/schemas/orders";
import { createOrderInTransaction } from "@/server/utils/createOrder";
import { db } from "@/db/drizzle";
import { eq, and, asc, inArray } from "drizzle-orm";
import {
  medicationActiveIngredients,
  medicationBrands,
  medicationStock,
  orders,
  orderItems,
} from "@/db/schema/pharmacy";
import { consults, diagnosis } from "@/db/schema/consults";
import { patients, visits } from "@/db/schema/patients";
import { villageCodes } from "@/db/schema/villageCodes";
import { TRPCError } from "@trpc/server";
import { getPatientWithImageUrl } from "@/server/utils/cloudinary";
import { RESOLVED_ORDER_STATUSES } from "@/lib/constants/order";
import { orderTransitionError, stockStatusOnResolve } from "@/lib/domain/order";
import { throwNotFound } from "@/server/utils/dbErrors";

const resolveOrderInput = z.object({
  orderId: z.number().int().positive(),
  status: z.enum(RESOLVED_ORDER_STATUSES),
});

type PendingOrder = {
  id: number;
  quantity: number;
  dosageInstructions: string;
  /** Null when the order reserved no stock (e.g. a migrated legacy order). */
  activeIngredientName: string | null;
  unitOfMeasurement: string | null;
  items: {
    stockId: number;
    brandName: string;
    expiry: Date;
    location: string;
    quantity: number;
  }[];
};

type PendingVisit = {
  visitId: number;
  visitDate: Date;
  patientId: number;
  patientName: string;
  patientImageUrl: string | null;
  /** Free text, as recorded at registration; shown to the pharmacist. */
  drugAllergy: string;
  villageCode: string;
  villageColorHex: string;
  diagnoses: { id: number; details: string; category: string | null }[];
  orders: PendingOrder[];
};

/** Every PENDING order with its visit, patient and village, oldest visit first. */
function fetchPendingOrders() {
  return db
    .select({
      orderId: orders.id,
      quantity: orders.quantity,
      dosageInstructions: orders.dosageInstructions,
      visitId: visits.id,
      visitDate: visits.date,
      patientId: patients.id,
      patientName: patients.name,
      drugAllergy: patients.drugAllergy,
      patientImagePublicId: patients.patientImagePublicId,
      villageCode: villageCodes.code,
      villageColorHex: villageCodes.colorHex,
    })
    .from(orders)
    .innerJoin(consults, eq(orders.consultId, consults.id))
    .innerJoin(visits, eq(consults.visitId, visits.id))
    .innerJoin(patients, eq(visits.patientId, patients.id))
    .innerJoin(villageCodes, eq(visits.villageCodeId, villageCodes.id))
    .where(eq(orders.status, "PENDING"))
    .orderBy(asc(visits.date), asc(visits.id), asc(orders.id));
}

type PendingOrderRow = Awaited<ReturnType<typeof fetchPendingOrders>>[number];

/** The stock rows reserved by the given orders, earliest expiry first. */
function fetchReservedItems(orderIds: number[]) {
  return db
    .select({
      orderId: orderItems.orderId,
      stockId: medicationStock.id,
      quantity: medicationStock.quantity,
      expiry: medicationStock.expiry,
      location: medicationStock.location,
      brandName: medicationBrands.name,
      activeIngredientName: medicationActiveIngredients.name,
      unitOfMeasurement: medicationActiveIngredients.unitOfMeasurement,
    })
    .from(orderItems)
    .innerJoin(medicationStock, eq(orderItems.stockId, medicationStock.id))
    .innerJoin(
      medicationBrands,
      eq(medicationStock.medicationBrandId, medicationBrands.id),
    )
    .innerJoin(
      medicationActiveIngredients,
      eq(medicationBrands.activeIngredientId, medicationActiveIngredients.id),
    )
    .where(inArray(orderItems.orderId, orderIds))
    .orderBy(asc(medicationStock.expiry), asc(medicationStock.id));
}

type ReservedItemRow = Awaited<ReturnType<typeof fetchReservedItems>>[number];

/** The diagnoses from every consult of the given visits, in consult order. */
function fetchVisitDiagnoses(visitIds: number[]) {
  return db
    .select({
      id: diagnosis.id,
      details: diagnosis.details,
      category: diagnosis.category,
      visitId: consults.visitId,
    })
    .from(diagnosis)
    .innerJoin(consults, eq(diagnosis.consultId, consults.id))
    .where(inArray(consults.visitId, visitIds))
    .orderBy(asc(consults.date), asc(diagnosis.id));
}

type VisitDiagnosisRow = Awaited<
  ReturnType<typeof fetchVisitDiagnoses>
>[number];

/**
 * Groups pending orders under their visit, attaching each visit's diagnoses
 * and each order's reserved stock. Keeps the order of `pendingOrders`, so
 * visits stay oldest first.
 */
function groupByVisit(
  pendingOrders: PendingOrderRow[],
  reservedItems: ReservedItemRow[],
  diagnoses: VisitDiagnosisRow[],
): PendingVisit[] {
  // Map keeps insertion order.
  const visitsById = new Map<number, PendingVisit>();

  for (const order of pendingOrders) {
    let visit = visitsById.get(order.visitId);
    if (!visit) {
      const { patientImageUrl } = getPatientWithImageUrl(order);
      visit = {
        visitId: order.visitId,
        visitDate: order.visitDate,
        patientId: order.patientId,
        patientName: order.patientName,
        patientImageUrl,
        drugAllergy: order.drugAllergy,
        villageCode: order.villageCode,
        villageColorHex: order.villageColorHex,
        diagnoses: diagnoses
          .filter((d) => d.visitId === order.visitId)
          .map(({ id, details, category }) => ({ id, details, category })),
        orders: [],
      };
      visitsById.set(order.visitId, visit);
    }

    const reserved = reservedItems.filter(
      (item) => item.orderId === order.orderId,
    );
    visit.orders.push({
      id: order.orderId,
      quantity: order.quantity,
      dosageInstructions: order.dosageInstructions,
      activeIngredientName: reserved[0]?.activeIngredientName ?? null,
      unitOfMeasurement: reserved[0]?.unitOfMeasurement ?? null,
      items: reserved.map(
        ({ stockId, brandName, expiry, location, quantity }) => ({
          stockId,
          brandName,
          expiry,
          location,
          quantity,
        }),
      ),
    });
  }

  return [...visitsById.values()];
}

export const ordersRouter = router({
  /**
   * Every visit with a PENDING order, oldest first, with its patient, the
   * diagnoses from all of its consults, and each order's reserved stock rows.
   */
  listPending: protectedProcedure.query(async (): Promise<PendingVisit[]> => {
    const pendingOrders = await fetchPendingOrders();
    if (pendingOrders.length === 0) return [];

    const visitIds = [...new Set(pendingOrders.map((order) => order.visitId))];
    const [reservedItems, diagnoses] = await Promise.all([
      fetchReservedItems(pendingOrders.map((order) => order.orderId)),
      fetchVisitDiagnoses(visitIds),
    ]);

    return groupByVisit(pendingOrders, reservedItems, diagnoses);
  }),

  /**
   * Approves (reserved stock -> dispensed) or cancels (reserved stock ->
   * active) a PENDING order. Runs as the user so the stock audit trigger
   * records who resolved it. Throws CONFLICT if already resolved.
   */
  resolve: protectedProcedure
    .input(resolveOrderInput)
    .mutation(async ({ input, ctx }) => {
      return await withUserTransaction(ctx.appUser.id, async (tx) => {
        const [order] = await tx
          .select()
          .from(orders)
          .where(eq(orders.id, input.orderId))
          .for("update"); // lock so two pharmacists can't resolve it twice

        if (!order) {
          throwNotFound("Order not found");
        }

        const refused = orderTransitionError(order.status, input.status);
        if (refused) {
          throw new TRPCError({ code: "CONFLICT", message: refused });
        }

        // Only rows still reserved move; see ORDER_RESOLUTIONS.
        await tx
          .update(medicationStock)
          .set({ stockStatus: stockStatusOnResolve(input.status) })
          .where(
            and(
              eq(medicationStock.stockStatus, "reserved"),
              inArray(
                medicationStock.id,
                tx
                  .select({ id: orderItems.stockId })
                  .from(orderItems)
                  .where(eq(orderItems.orderId, order.id)),
              ),
            ),
          );

        const [updated] = await tx
          .update(orders)
          .set({ status: input.status })
          .where(eq(orders.id, order.id))
          .returning();

        return updated;
      });
    }),

  /**
   * Places an order against the active, unexpired stock of one active
   * ingredient: fully used stock rows are reserved, and a partly used last row
   * is split into a reserved part and an active remainder. Reserved rows are
   * recorded in `order_items`.
   */
  create: protectedProcedure
    .input(createOrderInput)
    .mutation(async ({ input, ctx }) => {
      return withUserTransaction(ctx.appUser.id, (tx) =>
        createOrderInTransaction(tx, input),
      );
    }),
});
