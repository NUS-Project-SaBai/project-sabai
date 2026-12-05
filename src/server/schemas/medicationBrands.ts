import { z } from "zod";
import {
  brandFormSchema,
  type AddFormFields,
  type EditFormFields,
} from "@/lib/validation/medicationBrands";

/**
 * Request input for `medicationBrandRouter`. The form schema lives in
 * `@/lib/validation/medicationBrands`; the router adds the server-only
 * differences below.
 */
export const createBrandInput = brandFormSchema.extend({
  // The dropdown stores the selected ingredient's numeric id as-is.
  activeIngredientId: z.number().int().positive(),

  // Store empty remarks as null.
  remarks: brandFormSchema.shape.remarks.transform((value) => value || null),
});

export const updateBrandInput = createBrandInput.extend({
  id: z.number().int().positive(),
});

export type { AddFormFields, EditFormFields };
