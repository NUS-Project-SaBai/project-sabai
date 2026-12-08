import { z } from "zod";
import { eq, desc, asc, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { consults, diagnosis } from "@/db/schema/consults";
import {
  medicationActiveIngredients,
  medicationBrands,
  medicationStock,
  orderItems,
  orders,
} from "@/db/schema/pharmacy";
import { referrals } from "@/db/schema/referrals";
import { withUserTransaction } from "@/db/withUserTransaction";
import { createOrderInTransaction } from "@/server/utils/createOrder";
import { insertReferral } from "@/server/utils/createReferral";
import { isWithinConsultEditWindow } from "@/lib/utils/consult";
import {
  createConsultInput,
  updateConsultInput,
} from "@/server/schemas/consults";
import { throwNotFound } from "@/server/utils/dbErrors";

/** Medicine name/unit for each order, via its reserved stock rows. */
function fetchOrderMedications(orderIds: number[]) {
  return db
    .select({
      orderId: orderItems.orderId,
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
    .orderBy(asc(orderItems.orderId), asc(medicationStock.id));
}

export const consultsRouter = router({
  /**
   * Creates a consult, diagnoses, referral, and fulfilled orders in one
   * transaction. Order stock conflicts are returned without rolling back
   * other successful work. `doctorId` is the public.users id of the logged-in account.
   */
  create: protectedProcedure
    .input(createConsultInput)
    .mutation(async ({ input, ctx }) => {
      const { diagnoses, referral, orders, ...consultData } = input;

      return withUserTransaction(ctx.appUser.id, async (tx) => {
        const [consult] = await tx
          .insert(consults)
          .values({ ...consultData, doctorId: ctx.appUser.id })
          .returning();

        if (diagnoses.length > 0) {
          await tx.insert(diagnosis).values(
            diagnoses.map((d) => ({
              details: d.details,
              category: d.category,
              consultId: consult.id,
            })),
          );
        }

        if (referral) {
          await insertReferral(tx, {
            consultId: consult.id,
            referredFor: referral.referredFor,
            referralSummary: referral.referralSummary,
            referralNotes: referral.referralNotes,
          });
        }

        const failedOrders: { index: number; message: string }[] = [];
        for (const [index, order] of orders.entries()) {
          try {
            await createOrderInTransaction(tx, {
              ...order,
              consultId: consult.id,
            });
          } catch (error) {
            if (error instanceof TRPCError && error.code === "CONFLICT") {
              failedOrders.push({ index, message: error.message });
              continue;
            }
            throw error;
          }
        }

        return { ...consult, failedOrders };
      });
    }),

  /**
   * Retrieves all consults for a visit, most recent first. Each consult
   * carries diagnoses, orders (prescriptions), referrals, and `isAuthor`
   * so the UI can show history and block editing by other doctors.
   * Orders and referrals are read-only in the previous-consults view.
   */
  getByVisitId: protectedProcedure
    .input(z.object({ visitId: z.number().int().positive() }))
    .query(async ({ input, ctx }) => {
      const rows = await db
        .select()
        .from(consults)
        .where(eq(consults.visitId, input.visitId))
        .orderBy(desc(consults.date));

      const ids = rows.map((c) => c.id);
      if (ids.length === 0) {
        return [];
      }

      const [diagnoses, orderRows, referralRows] = await Promise.all([
        db.select().from(diagnosis).where(inArray(diagnosis.consultId, ids)),
        db
          .select({
            id: orders.id,
            consultId: orders.consultId,
            quantity: orders.quantity,
            dosageInstructions: orders.dosageInstructions,
            status: orders.status,
          })
          .from(orders)
          .where(inArray(orders.consultId, ids))
          .orderBy(asc(orders.id)),
        db
          .select({
            id: referrals.id,
            consultId: referrals.consultId,
            referredFor: referrals.referredFor,
            referralSummary: referrals.referralSummary,
            referralNotes: referrals.referralNotes,
            referralState: referrals.referralState,
          })
          .from(referrals)
          .where(inArray(referrals.consultId, ids))
          .orderBy(asc(referrals.id)),
      ]);

      const orderIds = orderRows.map((order) => order.id);
      const medicationRows =
        orderIds.length > 0 ? await fetchOrderMedications(orderIds) : [];

      // One order can reserve several stock rows of the same ingredient;
      // keep the first name/unit seen per order.
      const medicationByOrderId = new Map<
        number,
        { activeIngredientName: string; unitOfMeasurement: string }
      >();
      for (const row of medicationRows) {
        if (!medicationByOrderId.has(row.orderId)) {
          medicationByOrderId.set(row.orderId, {
            activeIngredientName: row.activeIngredientName,
            unitOfMeasurement: row.unitOfMeasurement,
          });
        }
      }

      return rows.map((consult) => ({
        ...consult,
        isAuthor: consult.doctorId === ctx.appUser.id,
        diagnoses: diagnoses.filter((d) => d.consultId === consult.id),
        orders: orderRows
          .filter((order) => order.consultId === consult.id)
          .map((order) => {
            const medication = medicationByOrderId.get(order.id);
            return {
              ...order,
              activeIngredientName: medication?.activeIngredientName ?? null,
              unitOfMeasurement: medication?.unitOfMeasurement ?? null,
            };
          }),
        referrals: referralRows.filter(
          (referral) => referral.consultId === consult.id,
        ),
      }));
    }),

  /**
   * Updates an existing consult and replaces all of its diagnoses.
   * Only the doctor who wrote the consult may edit it, and only within
   * 24 hours of creation.
   */
  update: protectedProcedure
    .input(updateConsultInput)
    .mutation(async ({ input, ctx }) => {
      const { id, diagnoses, ...fields } = input;

      const [existing] = await db
        .select({ date: consults.date, doctorId: consults.doctorId })
        .from(consults)
        .where(eq(consults.id, id));

      if (!existing) {
        throwNotFound("Consult not found.");
      }

      if (existing.doctorId !== ctx.appUser.id) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message: "Only the doctor who wrote this consult can edit it.",
        });
      }

      if (!isWithinConsultEditWindow(existing.date)) {
        throw new TRPCError({
          code: "FORBIDDEN",
          message:
            "This consult can no longer be edited (24-hour window has passed).",
        });
      }

      return db.transaction(async (tx) => {
        const [updated] = await tx
          .update(consults)
          .set(fields)
          .where(eq(consults.id, id))
          .returning();

        await tx.delete(diagnosis).where(eq(diagnosis.consultId, id));

        await tx.insert(diagnosis).values(
          diagnoses.map((d) => ({
            details: d.details,
            category: d.category,
            consultId: id,
          })),
        );

        return updated;
      });
    }),
});
