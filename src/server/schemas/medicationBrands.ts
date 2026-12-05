import { z } from "zod";
import { brandFormSchema } from "@/lib/validation/medicationBrands";
import { blankToNull } from "@/lib/validation/text";

export const createBrandInput = brandFormSchema.extend({
  activeIngredientId: z.number().int().positive(),
  remarks: brandFormSchema.shape.remarks.transform(blankToNull),
});

export const updateBrandInput = createBrandInput.extend({
  id: z.number().int().positive(),
});
