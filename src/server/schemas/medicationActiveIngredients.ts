import { z } from "zod";
import {
  FALL_BELOW_MESSAGE,
  ingredientFormSchema,
} from "@/lib/validation/medicationActiveIngredients";
import { blankToNull } from "@/lib/validation/text";

export const createActiveIngredientInput = ingredientFormSchema.extend({
  // The threshold is a whole number in the `integer` column.
  fallBelow: z
    .number({ error: FALL_BELOW_MESSAGE })
    .int()
    .min(1, FALL_BELOW_MESSAGE),
  remarks: ingredientFormSchema.shape.remarks.transform(blankToNull),
});

export const updateActiveIngredientInput = createActiveIngredientInput.extend({
  id: z.number().int(),
});
