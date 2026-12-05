import { z } from "zod";
import {
  FALL_BELOW_MESSAGE,
  ingredientFormSchema,
  type IngredientFormValues,
} from "@/lib/validation/medicationActiveIngredients";
import { blankToNull } from "@/lib/validation/text";

/**
 * Request input for `medicationActiveIngredientsRouter`. The form schema lives
 * in `@/lib/validation/medicationActiveIngredients`; the router adds the
 * server-only differences below.
 */
export const createActiveIngredientInput = ingredientFormSchema.extend({
  // The threshold is a whole number in the `integer` column.
  fallBelow: z
    .number({ error: FALL_BELOW_MESSAGE })
    .int()
    .min(1, FALL_BELOW_MESSAGE),

  // Store empty remarks as null.
  remarks: ingredientFormSchema.shape.remarks.transform(blankToNull),
});

export const updateActiveIngredientInput = createActiveIngredientInput.extend({
  id: z.number().int(),
});

export type { IngredientFormValues };
