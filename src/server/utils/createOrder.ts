import { eq, and, gt, gte, asc, inArray } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { allocateStock } from "@/lib/utils/medication-stock";
import {
  expiryCutoff,
  ORDERABLE_STOCK_STATUS,
  stockStatusAfter,
} from "@/lib/domain/medicationStock";
import {
  medicationBrands,
  medicationStock,
  orders,
  orderItems,
} from "@/db/schema/pharmacy";
import type { Tx } from "@/db/withUserTransaction";
import type { createOrderInput } from "@/server/schemas/orders";
import type { z } from "zod";

type CreateOrderInput = z.infer<typeof createOrderInput>;

/** reserve: active -> reserved (see STOCK_TRANSITIONS). */
const RESERVED = stockStatusAfter(ORDERABLE_STOCK_STATUS, "reserve");

export async function createOrderInTransaction(
  tx: Tx,
  input: CreateOrderInput,
) {
  const candidates = await tx
    .select()
    .from(medicationStock)
    .where(
      and(
        // Available stock: see isAvailableStock.
        eq(medicationStock.stockStatus, ORDERABLE_STOCK_STATUS),
        gt(medicationStock.quantity, 0),
        gte(medicationStock.expiry, expiryCutoff()),
        // Keep FOR UPDATE off medication_brands by filtering through a subquery.
        inArray(
          medicationStock.medicationBrandId,
          tx
            .select({ id: medicationBrands.id })
            .from(medicationBrands)
            .where(
              eq(medicationBrands.activeIngredientId, input.activeIngredientId),
            ),
        ),
      ),
    )
    .orderBy(asc(medicationStock.expiry), asc(medicationStock.id))
    .for("update");

  const allocation = allocateStock(candidates, input.quantity);

  if (!allocation.success) {
    throw new TRPCError({
      code: "CONFLICT",
      message: allocation.message,
    });
  }

  const { wholeStockIds, partial } = allocation;
  const reservedStockIds: number[] = [];

  if (wholeStockIds.length > 0) {
    await tx
      .update(medicationStock)
      .set({ stockStatus: RESERVED })
      .where(inArray(medicationStock.id, wholeStockIds));

    reservedStockIds.push(...wholeStockIds);
  }

  if (partial) {
    const { stock, take } = partial;
    const reservedChild = await splitStockForReservation(tx, stock, take);
    reservedStockIds.push(reservedChild.id);
  }

  const [order] = await tx
    .insert(orders)
    .values({
      consultId: input.consultId,
      dosageInstructions: input.dosageInstructions,
      quantity: input.quantity,
    })
    .returning();

  await tx
    .insert(orderItems)
    .values(
      reservedStockIds.map((stockId) => ({ orderId: order.id, stockId })),
    );

  return order;
}

/**
 * Splits `stock` into a reserved child for the amount taken by the order and
 * an active remainder, then zeroes the parent stock. The caller must already
 * hold a row lock on `stock`.
 */
async function splitStockForReservation(
  tx: Tx,
  stock: typeof medicationStock.$inferSelect,
  take: number,
) {
  const [reservedChild] = await tx
    .insert(medicationStock)
    .values([
      {
        medicationBrandId: stock.medicationBrandId,
        expiry: stock.expiry,
        quantity: take,
        location: stock.location,
        stockStatus: RESERVED,
        remarks: stock.remarks,
      },
      {
        medicationBrandId: stock.medicationBrandId,
        expiry: stock.expiry,
        quantity: stock.quantity - take,
        location: stock.location,
        stockStatus: ORDERABLE_STOCK_STATUS,
        remarks: stock.remarks,
      },
    ])
    .returning();

  await tx
    .update(medicationStock)
    .set({ quantity: 0 })
    .where(eq(medicationStock.id, stock.id));

  return reservedChild;
}
