import { z } from "zod";

export const createOrderInput = z.object({
  consultId: z.number().int().positive(),
  activeIngredientId: z.number().int().positive(),
  quantity: z.number().int().positive(),
  dosageInstructions: z.string().trim().min(1),
});

export const createConsultOrderInput = createOrderInput.omit({
  consultId: true,
});
