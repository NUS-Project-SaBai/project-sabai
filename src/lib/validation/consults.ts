import { z } from "zod";
import { REFERRAL_CATEGORIES } from "@/lib/constants/referralCategories";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";
import { positiveQuantity } from "@/lib/validation/orders";

/**
 * Consult form validation, shared by the consultation form and the consult
 * request schemas, safe to import on both server and client. Request-shape
 * schemas (createConsultInput/updateConsultInput) live in the server schemas.
 */

export const referralSummarySchema = z
  .string()
  .trim()
  .max(
    TEXT_MAX_LENGTH,
    `Referral summary must be ${TEXT_MAX_LENGTH} characters or fewer`,
  )
  .optional();

export const consultTextSchema = z.string().trim();

export const diagnosisDetailsSchema = z
  .string()
  .trim()
  .min(1, "Diagnosis details are required");

// Form variant: category is z.string() so "" is a valid blank default.
// The server re-validates with z.enum() before any DB write.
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
  referralSummary: referralSummarySchema,
  referralNotes: z.string().optional(),
  // Pending orders are validated in OrderModal and again by createConsultInput on submit.
  orders: z.array(
    z.object({
      quantity: positiveQuantity,
      dosageInstructions: z.string(),
      activeIngredientId: z.string(),
      activeIngredientName: z.string(), // only so that the pending order list has name it
    }),
  ),
});
