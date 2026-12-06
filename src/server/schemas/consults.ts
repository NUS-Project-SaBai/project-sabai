import { z } from "zod";
import { DIAGNOSIS_CATEGORIES } from "@/lib/constants/consults";
import { REFERRAL_CATEGORIES } from "@/lib/constants/referralCategories";
import {
  consultTextSchema,
  diagnosisDetailsSchema,
  referralSummarySchema,
} from "@/lib/validation/consults";
import { createConsultOrderInput } from "@/server/schemas/orders";
import { blankToNull } from "@/lib/validation/text";

// Blank text is stored as NULL. Always sending a value means an update can clear it.
const consultTextInput = consultTextSchema.nullish().transform(blankToNull);

export const diagnosisInput = z.object({
  details: diagnosisDetailsSchema,
  category: z.enum(DIAGNOSIS_CATEGORIES),
});

export const createConsultInput = z.object({
  visitId: z.number().int().positive(),
  pastMedicalHistory: consultTextInput,
  consultation: consultTextInput,
  treatmentPlan: consultTextInput,
  remarks: consultTextInput,
  diagnoses: z
    .array(diagnosisInput)
    .min(1, "At least one diagnosis is required"),
  referral: z
    .object({
      referredFor: z.enum(REFERRAL_CATEGORIES),
      referralSummary: referralSummarySchema,
      referralNotes: z.string().optional(),
    })
    .optional(),
  orders: z.array(createConsultOrderInput).default([]),
});

export const updateConsultInput = createConsultInput
  .omit({ visitId: true, referral: true, orders: true })
  .extend({ id: z.number().int().positive() });

export type CreateConsultInput = z.input<typeof createConsultInput>;
export type UpdateConsultInput = z.input<typeof updateConsultInput>;
