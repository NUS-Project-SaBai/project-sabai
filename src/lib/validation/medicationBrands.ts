import { z } from "zod";

/** Medication-brand create/edit form, used by the add modal and inline row. */
export const brandFormSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(255),
  activeIngredientId: z
    .number({ error: "Missing Active Ingredient!" })
    .int()
    .positive(),
  remarks: z.string().trim().optional(),
});

export const editBrandFormSchema = brandFormSchema.extend({
  id: z.number().int().positive(),
});

export type AddFormFields = z.infer<typeof brandFormSchema>;
export type EditFormFields = z.infer<typeof editBrandFormSchema>;

/** Defaults for a new brand; the ingredient must be picked explicitly. */
export const BRAND_DEFAULT_VALUES: Partial<AddFormFields> = {
  name: "",
  remarks: "",
};

/** Defaults for editing an existing row; `null` remarks are edited as "". */
export const toBrandFormValues = (brand: {
  id: number;
  name: string;
  activeIngredientId: number;
  remarks: string | null;
}): EditFormFields => ({
  id: brand.id,
  name: brand.name,
  activeIngredientId: brand.activeIngredientId,
  remarks: brand.remarks ?? "",
});

/** Payload for `medicationBrandRouter.create`. */
export const toBrandPayload = (values: AddFormFields) => ({
  name: values.name,
  activeIngredientId: values.activeIngredientId,
  remarks: values.remarks,
});

/** Payload for `medicationBrandRouter.update`. */
export const toBrandUpdatePayload = (
  values: EditFormFields,
): AddFormFields & { id: number } => ({
  id: values.id,
  ...toBrandPayload(values),
});
