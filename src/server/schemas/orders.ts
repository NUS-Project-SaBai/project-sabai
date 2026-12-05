import { z } from "zod";
import { positiveQuantity } from "@/lib/validation/orders";

export const createOrderInput = z.object({
  consultId: z.number().int().positive(),
  activeIngredientId: z.number().int().positive(),
  quantity: positiveQuantity,
  dosageInstructions: z.string().trim().min(1),
});

export const createConsultOrderInput = createOrderInput.omit({
  consultId: true,
});
