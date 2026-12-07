import { z } from "zod";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { withUserTransaction } from "@/db/withUserTransaction";
import {
  eq,
  asc,
  desc,
  ne,
  gte,
  gt,
  and,
  or,
  ilike,
  inArray,
  sum,
  sql,
} from "drizzle-orm";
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
  isStockLocked,
  MAX_STOCK_PAGE_SIZE,
  STOCK_STATUS_DISPLAY_RANK,
} from "@/lib/constants/medicationStock";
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
// oldest batch). Orders skip expired stock, which sorts to the top here, so the
// first unexpired active row of an ingredient is the next one taken.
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
      .select(selectStockFields)
      .from(medicationStock)
      .where(ne(medicationStock.quantity, 0));
    return result;
  }),

  listWithBrandAndActiveIngredient: protectedProcedure
    .input(
      z.object({
        search: z.string().trim().max(255).optional(),
        page: z.number().int().min(1),
        pageSize: z.number().int().min(1).max(MAX_STOCK_PAGE_SIZE),
      }),
    )
    .query(async ({ input }) => {
      const { page, pageSize } = input;
      // Escape LIKE wildcards so search text is treated as a literal substring.
      const pattern = `%${(input.search ?? "").replace(/[\\%_]/g, "\\$&")}%`;
      const listedStock = and(
        ne(medicationStock.quantity, 0),
        input.search
          ? or(
              ilike(medicationStock.location, pattern),
              ilike(medicationStock.remarks, pattern),
              inArray(
                medicationStock.medicationBrandId,
                db
                  .select({ id: medicationBrands.id })
                  .from(medicationBrands)
                  .innerJoin(
                    medicationActiveIngredients,
                    eq(
                      medicationActiveIngredients.id,
                      medicationBrands.activeIngredientId,
                    ),
                  )
                  .where(
                    or(
                      ilike(medicationBrands.name, pattern),
                      ilike(medicationActiveIngredients.name, pattern),
                    ),
                  ),
              ),
            )
          : undefined,
      );

      // Low stock is judged on available stock of an ingredient (active,
      // unexpired; see isAvailableStock), not just the batches on this page.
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
        .where(
          and(
            eq(medicationStock.stockStatus, ORDERABLE_STOCK_STATUS),
            gt(medicationStock.quantity, 0),
            gte(medicationStock.expiry, expiryCutoff()),
          ),
        )
        .groupBy(medicationBrands.activeIngredientId)
        .as("active_totals");

      const [rows, total] = await Promise.all([
        db
          .select({
            ...selectStockFields,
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
      )
      // Alphabetical, so staff can find a medicine when ordering in a consult.
      // lower() keeps the order case-insensitive whatever the database collation.
      .orderBy(
        asc(sql`lower(${medicationActiveIngredients.name})`),
        asc(medicationActiveIngredients.id),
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
