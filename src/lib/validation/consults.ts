import { z } from "zod";
import { REFERRAL_CATEGORIES } from "@/lib/constants/referralCategories";
import { positiveQuantity } from "@/lib/validation/orders";

export const consultTextSchema = z.string().trim();

export const diagnosisDetailsSchema = z
  .string()
  .trim()
  .min(1, "Diagnosis details are required");

// Category is a plain string so "" can be the blank default; the request
// schema re-validates it as an enum.
export const consultFormSchema = z.object({
  pastMedicalHistory: consultTextSchema,
  consultation: consultTextSchema,
  treatmentPlan: consultTextSchema,
  remarks: consultTextSchema,
  diagnoses: z.array(
    z.object({
      details: diagnosisDetailsSchema,
      category: z.string().min(1, "Please select a category"),
    }),
  ),
  referredFor: z.enum(REFERRAL_CATEGORIES),
  referralNotes: z.string().optional(),
  // Pending orders are validated in OrderModal and again by createConsultInput on submit.
  orders: z.array(
    z.object({
      quantity: positiveQuantity,
      dosageInstructions: z.string(),
      activeIngredientId: z.string(),
      activeIngredientName: z.string(), // shown in the pending order list
    }),
  ),
});
