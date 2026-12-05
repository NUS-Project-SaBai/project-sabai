import { z } from "zod";
import { zfd } from "zod-form-data";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { withUserTransaction } from "@/db/withUserTransaction";
import { eq, desc, ne, gte, and, sum, sql } from "drizzle-orm";
import {
  medicationBrands,
  medicationStock,
  medicationActiveIngredients,
} from "@/db/schema/pharmacy";
import { TRPCError } from "@trpc/server";
import { splitSchema, StockStatusSchema } from "@/types/medication-stock";
import { validateSplits } from "@/lib/utils/medication-stock";
import {
  MAX_SPLITS,
  MIN_SPLITS,
  MAX_STOCK_PAGE_SIZE,
  STOCK_STATUS_DISPLAY_RANK,
} from "@/lib/constants/medicationStock";

// CASE expression mapping each stock status to its display rank. Statuses and
// ranks come from a compile-time constant, so inlining them as literals is safe
// and keeps the ranks numeric (bound parameters would be inferred as text).
const stockStatusDisplayRank = sql`CASE ${medicationStock.stockStatus} ${sql.join(
  Object.entries(STOCK_STATUS_DISPLAY_RANK).map(([status, rank]) =>
    sql.raw(`WHEN '${status}' THEN ${rank}`),
  ),
  sql` `,
)} END`;

// Active stock is listed in the order orders allocate it (soonest expiry, then
// oldest batch), so the top active row of an ingredient is the next one taken.
// The CASE leaves other statuses NULL here, so they fall through to newest first.
const isActiveStock = sql`${medicationStock.stockStatus} = 'active'`;
const stockListOrder = [
  stockStatusDisplayRank,
  sql`CASE WHEN ${isActiveStock} THEN ${medicationStock.expiry} END`,
  sql`CASE WHEN ${isActiveStock} THEN ${medicationStock.id} END`,
  desc(medicationStock.id),
];

export const medicationStockRouter = router({
  list: protectedProcedure.query(async () => {
    const result = await db
      .select({
        id: medicationStock.id,
        medicationBrandId: medicationStock.medicationBrandId,
        quantity: medicationStock.quantity,
        expiry: medicationStock.expiry,
        location: medicationStock.location,
        stockStatus: medicationStock.stockStatus,
        remarks: medicationStock.remarks,
      })
      .from(medicationStock)
      .where(ne(medicationStock.quantity, 0));
    return result;
  }),

  listWithBrandAndActiveIngredient: protectedProcedure
    .input(
      z.object({
        page: z.number().int().min(1),
        pageSize: z.number().int().min(1).max(MAX_STOCK_PAGE_SIZE),
      }),
    )
    .query(async ({ input }) => {
      const { page, pageSize } = input;
      const listedStock = ne(medicationStock.quantity, 0);

      // Low stock is judged on all active stock of an ingredient, not just the
      // batches on the requested page.
      const activeTotals = db
        .select({
          activeIngredientId: medicationBrands.activeIngredientId,
          total: sum(medicationStock.quantity)
            .mapWith(Number)
            .as("active_total"),
        })
        .from(medicationStock)
        .innerJoin(
          medicationBrands,
          eq(medicationStock.medicationBrandId, medicationBrands.id),
        )
        .where(eq(medicationStock.stockStatus, "active"))
        .groupBy(medicationBrands.activeIngredientId)
        .as("active_totals");

      const [rows, total] = await Promise.all([
        db
          .select({
            id: medicationStock.id,
            medicationBrandId: medicationStock.medicationBrandId,
            quantity: medicationStock.quantity,
            expiry: medicationStock.expiry,
            location: medicationStock.location,
            stockStatus: medicationStock.stockStatus,
            remarks: medicationStock.remarks,
            medicationBrandName: medicationBrands.name,
            medicationActiveIngredientName: medicationActiveIngredients.name,
            medicationActiveIngredientId: medicationActiveIngredients.id,
            fallBelow: medicationActiveIngredients.fallBelow,
            activeTotal: activeTotals.total,
          })
          .from(medicationStock)
          .innerJoin(
            medicationBrands,
            eq(medicationStock.medicationBrandId, medicationBrands.id),
          )
          .innerJoin(
            medicationActiveIngredients,
            eq(
              medicationActiveIngredients.id,
              medicationBrands.activeIngredientId,
            ),
          )
          .leftJoin(
            activeTotals,
            eq(activeTotals.activeIngredientId, medicationActiveIngredients.id),
          )
          .where(listedStock)
          .orderBy(...stockListOrder)
          .limit(pageSize)
          .offset((page - 1) * pageSize),
        db.$count(medicationStock, listedStock),
      ]);

      const items = rows.map(({ activeTotal, ...item }) => ({
        ...item,
        isLowStock:
          item.stockStatus === "active" && (activeTotal ?? 0) <= item.fallBelow,
      }));

      return { items, total };
    }),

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
          eq(medicationStock.stockStatus, "active"),
          gte(medicationStock.expiry, new Date()),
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
      zfd.formData({
        medicationBrandId: zfd.numeric(z.number().int()),
        quantity: zfd.numeric(z.number().int()),
        expiry: zfd.text(z.coerce.date()),
        location: zfd.text(),
        stockStatus: zfd.text(StockStatusSchema),
        remarks: zfd.text(z.string().optional()),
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
      zfd.formData({
        id: zfd.numeric(z.number().int()),
        location: zfd.text(z.string().optional()),
        stockStatus: zfd.text(StockStatusSchema.optional()),
        remarks: z.preprocess(
          // To insert null instead of empty string into the db
          (val: string | undefined) =>
            val === undefined || val === null || val.trim() === ""
              ? null
              : val.trim(),
          z.string().nullable(),
        ),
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
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Stock item not found.",
          });
        }

        if (
          prevStock.stockStatus === "reserved" ||
          prevStock.stockStatus === "dispensed"
        ) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Cannot update a stock with reserved or dispensed status.",
          });
        }

        const [result] = await tx
          .update(medicationStock)
          .set({ ...updateData })
          .where(eq(medicationStock.id, id))
          .returning();

        return result ? result : null;
      });
    }),

  createSplits: protectedProcedure
    .input(
      z.object({
        parentId: zfd.numeric(z.number().int()),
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
          throw new TRPCError({
            code: "NOT_FOUND",
            message: "Parent stock item not found.",
          });
        }

        if (parent.quantity === 0) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "The parent stock has already split.",
          });
        }

        if (
          parent.stockStatus === "reserved" ||
          parent.stockStatus === "dispensed"
        ) {
          throw new TRPCError({
            code: "CONFLICT",
            message: "Cannot split a stock with reserved or dispensed status.",
          });
        }

        const { success, message } = validateSplits(splits, parent.quantity);

        if (!success) {
          throw new TRPCError({
            code: "CONFLICT",
            message: message,
          });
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

        // parent stock quantity reduces to 0
        await tx
          .update(medicationStock)
          .set({ quantity: 0 })
          .where(eq(medicationStock.id, parentId));

        return { success: true };
      });
    }),
});
