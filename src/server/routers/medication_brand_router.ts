import { z } from "zod";
import { TRPCError } from "@trpc/server";
import { router, protectedProcedure } from "@/server/trpc";
import { db } from "@/db/drizzle";
import { and, eq } from "drizzle-orm";
import {
  medicationActiveIngredients,
  medicationBrands,
  medicationStock,
} from "@/db/schema/pharmacy";
import {
  createBrandInput,
  updateBrandInput,
} from "@/server/schemas/medicationBrands";
import { mapDrizzleError } from "@/server/utils/dbErrors";

const MISSING_INGREDIENT_MESSAGE =
  "The selected active ingredient no longer exists. It may have been deleted; please refresh and try again.";

export const BRAND_IN_USE_MESSAGE =
  "This brand still has stock records (including split, dispensed or discarded stock), so it cannot be deleted.";

export const BRAND_HAS_RESERVED_STOCK_MESSAGE =
  "This brand has stock reserved for pending orders. Dispense or reject those orders before changing its active ingredient.";

export const medicationBrandRouter = router({
  list: protectedProcedure.query(async () => {
    const result = await db
      .select({
        id: medicationBrands.id,
        name: medicationBrands.name,
        activeIngredientId: medicationBrands.activeIngredientId,
        remarks: medicationBrands.remarks,
      })
      .from(medicationBrands);
    return result;
  }),

  listWithActiveIngredientName: protectedProcedure.query(async () => {
    const result = await db
      .select({
        id: medicationBrands.id,
        name: medicationBrands.name,
        activeIngredientId: medicationBrands.activeIngredientId,
        activeIngredientName: medicationActiveIngredients.name,
        unitOfMeasurement: medicationActiveIngredients.unitOfMeasurement,
        remarks: medicationBrands.remarks,
      })
      .from(medicationBrands)
      .innerJoin(
        medicationActiveIngredients,
        eq(medicationActiveIngredients.id, medicationBrands.activeIngredientId),
      )
      .orderBy(medicationBrands.id);

    return result;
  }),

  create: protectedProcedure
    .input(createBrandInput)
    .mutation(async ({ input }) => {
      try {
        const [newMedicationBrand] = await db
          .insert(medicationBrands)
          .values(input)
          .returning();
        return newMedicationBrand;
      } catch (error) {
        mapDrizzleError(error, { fkMessage: MISSING_INGREDIENT_MESSAGE });
      }
    }),

  /**
   * Updates a brand. Changing its active ingredient is refused while the
   * brand has reserved stock: a pending order was placed for the old
   * ingredient and would silently dispense the new one.
   */
  update: protectedProcedure
    .input(updateBrandInput)
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;
      return db.transaction(async (tx) => {
        const [current] = await tx
          .select({ activeIngredientId: medicationBrands.activeIngredientId })
          .from(medicationBrands)
          .where(eq(medicationBrands.id, id))
          .for("update");

        if (
          current &&
          current.activeIngredientId !== updateData.activeIngredientId
        ) {
          const [reserved] = await tx
            .select({ id: medicationStock.id })
            .from(medicationStock)
            .where(
              and(
                eq(medicationStock.medicationBrandId, id),
                eq(medicationStock.stockStatus, "reserved"),
              ),
            )
            .limit(1);
          if (reserved) {
            throw new TRPCError({
              code: "CONFLICT",
              message: BRAND_HAS_RESERVED_STOCK_MESSAGE,
            });
          }
        }

        try {
          const [result] = await tx
            .update(medicationBrands)
            .set(updateData)
            .where(eq(medicationBrands.id, id))
            .returning();
          return result;
        } catch (error) {
          mapDrizzleError(error, { fkMessage: MISSING_INGREDIENT_MESSAGE });
        }
      });
    }),

  delete: protectedProcedure
    .input(
      z.object({
        id: z.number().int(),
      }),
    )
    .mutation(async ({ input }) => {
      try {
        const [result] = await db
          .delete(medicationBrands)
          .where(eq(medicationBrands.id, input.id))
          .returning({ id: medicationBrands.id });
        return { success: !!result };
      } catch (error) {
        mapDrizzleError(error, { fkMessage: BRAND_IN_USE_MESSAGE });
      }
    }),
});
