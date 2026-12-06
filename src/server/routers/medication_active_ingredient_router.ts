import { z } from "zod";
import { db } from "@/db/drizzle";
import { router, protectedProcedure } from "@/server/trpc";
import { medicationActiveIngredients } from "@/db/schema/pharmacy";
import { eq } from "drizzle-orm";
import {
  createActiveIngredientInput,
  updateActiveIngredientInput,
} from "@/server/schemas/medicationActiveIngredients";
import { mapDrizzleError } from "@/server/utils/dbErrors";

export const INGREDIENT_IN_USE_MESSAGE =
  "This active ingredient still has brands. Delete or reassign its brands before deleting it.";

export const medicationActiveIngredientsRouter = router({
  list: protectedProcedure.query(async () => {
    const result = await db
      .select({
        id: medicationActiveIngredients.id,
        name: medicationActiveIngredients.name,
        unitOfMeasurement: medicationActiveIngredients.unitOfMeasurement,
        fallBelow: medicationActiveIngredients.fallBelow,
        remarks: medicationActiveIngredients.remarks,
      })
      .from(medicationActiveIngredients)
      .orderBy(medicationActiveIngredients.id);
    return result;
  }),

  create: protectedProcedure
    .input(createActiveIngredientInput)
    .mutation(async ({ input }) => {
      const [newActiveIngredient] = await db
        .insert(medicationActiveIngredients)
        .values(input)
        .returning();
      return newActiveIngredient;
    }),

  update: protectedProcedure
    .input(updateActiveIngredientInput)
    .mutation(async ({ input }) => {
      const { id, ...updateData } = input;
      const [result] = await db
        .update(medicationActiveIngredients)
        .set(updateData)
        .where(eq(medicationActiveIngredients.id, id))
        .returning();
      return result;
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
          .delete(medicationActiveIngredients)
          .where(eq(medicationActiveIngredients.id, input.id))
          .returning({ id: medicationActiveIngredients.id });
        return { success: !!result };
      } catch (error) {
        mapDrizzleError(error, { fkMessage: INGREDIENT_IN_USE_MESSAGE });
      }
    }),
});
