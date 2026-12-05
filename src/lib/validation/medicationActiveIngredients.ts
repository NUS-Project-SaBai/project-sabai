import { z } from "zod";

export const FALL_BELOW_MESSAGE = "Please input only positive values.";

/** Active-ingredient create/edit form, used by the add modal and inline row. */
export const ingredientFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  unitOfMeasurement: z
    .string()
    .trim()
    .min(1, "Unit of Measurement is required")
    .max(255),
  fallBelow: z.number({ error: FALL_BELOW_MESSAGE }).min(1, FALL_BELOW_MESSAGE),
  remarks: z.string().trim().optional(),
});

export type IngredientFormValues = z.infer<typeof ingredientFormSchema>;

/** `fallBelow` starts unset (empty), not at a made-up threshold. */
export const INGREDIENT_DEFAULT_VALUES: Partial<IngredientFormValues> = {
  name: "",
  unitOfMeasurement: "",
  remarks: "",
};

/** Defaults for editing an existing row; `null` remarks are edited as "". */
export const toIngredientFormValues = (ingredient: {
  name: string;
  unitOfMeasurement: string;
  fallBelow: number;
  remarks: string | null;
}): IngredientFormValues => ({
  name: ingredient.name,
  unitOfMeasurement: ingredient.unitOfMeasurement,
  fallBelow: ingredient.fallBelow,
  remarks: ingredient.remarks ?? "",
});

/** Payload for `medicationActiveIngredientsRouter.create`. */
export const toIngredientPayload = (values: IngredientFormValues) => ({
  name: values.name,
  unitOfMeasurement: values.unitOfMeasurement,
  fallBelow: values.fallBelow,
  remarks: values.remarks,
});

/** Payload for `medicationActiveIngredientsRouter.update`. */
export const toIngredientUpdatePayload = (
  id: number,
  values: IngredientFormValues,
) => ({
  id,
  ...toIngredientPayload(values),
});
