import { z } from "zod";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { withUserTransaction } from "@/db/withUserTransaction";
import { eq, desc, ne, gte, gt, and, sum } from "drizzle-orm";
import {
  medicationBrands,
  medicationStock,
  medicationActiveIngredients,
} from "@/db/schema/pharmacy";
import { TRPCError } from "@trpc/server";
import { splitSchema, StockStatusSchema } from "@/types/medication-stock";
import { throwNotFound } from "@/server/utils/dbErrors";
import { annotateLowStock, validateSplits } from "@/lib/utils/medication-stock";
import { MAX_SPLITS, MIN_SPLITS } from "@/lib/constants/medicationStock";
import {
  expiryCutoff,
  ORDERABLE_STOCK_STATUS,
  stockTransitionError,
} from "@/lib/domain/medicationStock";
import { positiveQuantity } from "@/lib/validation/orders";
import { blankToNull, blankToOmitted } from "@/lib/validation/text";

const selectStockFields = {
  id: medicationStock.id,
  medicationBrandId: medicationStock.medicationBrandId,
  quantity: medicationStock.quantity,
  expiry: medicationStock.expiry,
  location: medicationStock.location,
  stockStatus: medicationStock.stockStatus,
  remarks: medicationStock.remarks,
};

export const medicationStockRouter = router({
  list: protectedProcedure.query(async () => {
    const result = await db
      .select(selectStockFields)
      .from(medicationStock)
      .where(ne(medicationStock.quantity, 0));
    return result;
  }),

  listWithBrandAndActiveIngredient: protectedProcedure.query(async () => {
    const result = await db
      .select({
        ...selectStockFields,
        medicationBrandName: medicationBrands.name,
        medicationActiveIngredientName: medicationActiveIngredients.name,
        medicationActiveIngredientId: medicationActiveIngredients.id,
        fallBelow: medicationActiveIngredients.fallBelow,
      })
      .from(medicationStock)
      .innerJoin(
        medicationBrands,
        eq(medicationStock.medicationBrandId, medicationBrands.id),
      )
      .innerJoin(
        medicationActiveIngredients,
        eq(medicationActiveIngredients.id, medicationBrands.activeIngredientId),
      )
      .where(ne(medicationStock.quantity, 0))
      .orderBy(desc(medicationStock.id));

    return annotateLowStock(result);
  }),

  /** Available stock (see `isAvailableStock`) per active ingredient. */
  listGroupByActiveIngredient: protectedProcedure.query(async () => {
    const result = await db
      .select({
        id: medicationActiveIngredients.id,
        activeIngredientName: medicationActiveIngredients.name,
        unitOfMeasurement: medicationActiveIngredients.unitOfMeasurement,
        quantity: sum(medicationStock.quantity),
      })
      .from(medicationStock)
      .innerJoin(
        medicationBrands,
        eq(medicationStock.medicationBrandId, medicationBrands.id),
      )
      .innerJoin(
        medicationActiveIngredients,
        eq(medicationActiveIngredients.id, medicationBrands.activeIngredientId),
      )
      .where(
        and(
          eq(medicationStock.stockStatus, ORDERABLE_STOCK_STATUS),
          gt(medicationStock.quantity, 0),
          gte(medicationStock.expiry, expiryCutoff()),
        ),
      )
      .groupBy(
        medicationActiveIngredients.id,
        medicationActiveIngredients.name,
        medicationActiveIngredients.unitOfMeasurement,
      );

    return result;
  }),

  create: protectedProcedure
    .input(
      z.object({
        medicationBrandId: z.coerce.number().int(),
        quantity: z.coerce.number().pipe(positiveQuantity),
        expiry: z.coerce.date(),
        location: z.string().min(1),
        stockStatus: StockStatusSchema,
        remarks: z.string().optional().transform(blankToNull),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      return await withUserTransaction(ctx.appUser.id, async (tx) => {
        const [newStock] = await tx
          .insert(medicationStock)
          .values(input)
          .returning();

        return newStock;
      });
    }),

  update: protectedProcedure
    .input(
      z.object({
        id: z.coerce.number().int(),
        // Blank fields are omitted so a partial update leaves them untouched.
        location: z.preprocess(blankToOmitted, z.string().optional()),
        stockStatus: StockStatusSchema.optional(),
        // Remarks are always sent; a blank one clears the column.
        remarks: z.string().nullish().transform(blankToNull),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      return await withUserTransaction(ctx.appUser.id, async (tx) => {
        const { id, ...updateData } = input;

        const [prevStock] = await tx
          .select()
          .from(medicationStock)
          .where(eq(medicationStock.id, id))
          .for("update")
          .limit(1);

        if (!prevStock) {
          throwNotFound("Stock item not found.");
        }

        // Also refuses a row split away since the dialog opened (quantity
        // 0), so the edit never lands on a hidden row.
        const refused = stockTransitionError(
          prevStock,
          "edit",
          updateData.stockStatus,
        );
        if (refused) {
          throw new TRPCError({ code: "CONFLICT", message: refused });
        }

        const [result] = await tx
          .update(medicationStock)
          .set(updateData)
          .where(eq(medicationStock.id, id))
          .returning();

        return result ?? null;
      });
    }),

  createSplits: protectedProcedure
    .input(
      z.object({
        parentId: z.coerce.number().int(),
        splits: z.array(splitSchema).min(MIN_SPLITS).max(MAX_SPLITS),
      }),
    )
    .mutation(async ({ input, ctx }) => {
      const { splits, parentId } = input;

      return await withUserTransaction(ctx.appUser.id, async (tx) => {
        const [parent] = await tx
          .select()
          .from(medicationStock)
          .where(eq(medicationStock.id, parentId))
          .for("update") // row-level lock
          .limit(1);

        if (!parent) {
          throwNotFound("Parent stock item not found.");
        }

        const refused =
          stockTransitionError(parent, "split") ??
          splits
            .map((split) =>
              stockTransitionError(parent, "split", split.stockStatus),
            )
            .find(Boolean);
        if (refused) {
          throw new TRPCError({ code: "CONFLICT", message: refused });
        }

        const { success, message } = validateSplits(splits, parent.quantity);

        if (!success) {
          throw new TRPCError({ code: "CONFLICT", message });
        }

        await tx.insert(medicationStock).values(
          splits.map((s) => ({
            medicationBrandId: parent.medicationBrandId,
            expiry: parent.expiry,
            quantity: s.quantity,
            location: s.location,
            stockStatus: s.stockStatus,
            remarks: s.remarks,
          })),
        );

        await tx
          .update(medicationStock)
          .set({ quantity: 0 })
          .where(eq(medicationStock.id, parentId));

        return { success: true };
      });
    }),
});
