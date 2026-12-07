import { blankToOmitted } from "@/lib/validation/text";
import type { DiagnosisCategory } from "@/lib/constants/consults";
import type {
  CreateConsultInput,
  UpdateConsultInput,
} from "@/server/schemas/consults";
import {
  BLANK_CONSULT,
  ConsultFormValues,
  ConsultWithDiagnoses,
} from "@/types/consults";

/**
 * Loads a saved consult into the form: null text becomes "", a consult without
 * diagnoses gets one blank row, and orders and referral start blank because
 * they can't be edited.
 */
export function toConsultFormValues(
  dto: ConsultWithDiagnoses,
): ConsultFormValues {
  return {
    ...BLANK_CONSULT,
    pastMedicalHistory: dto.pastMedicalHistory ?? "",
    consultation: dto.consultation ?? "",
    treatmentPlan: dto.treatmentPlan ?? "",
    remarks: dto.remarks ?? "",
    diagnoses:
      dto.diagnoses.length > 0
        ? dto.diagnoses.map((d) => ({
            details: d.details,
            category: d.category ?? "",
          }))
        : BLANK_CONSULT.diagnoses,
  };
}

/** The consult fields shared by create and update. */
export function toConsultInput(
  values: ConsultFormValues,
): Omit<CreateConsultInput, "visitId"> {
  return {
    pastMedicalHistory: values.pastMedicalHistory,
    consultation: values.consultation,
    treatmentPlan: values.treatmentPlan,
    remarks: values.remarks,
    // consultFormSchema has already rejected blank categories.
    diagnoses: values.diagnoses.map((d) => ({
      details: d.details,
      category: d.category as DiagnosisCategory,
    })),
  };
}

/** Create payload: the consult fields plus the referral and pending orders. */
export function toCreateConsultInput(
  values: ConsultFormValues,
  visitId: number,
): CreateConsultInput {
  return {
    visitId,
    ...toConsultInput(values),
    referral:
      values.referredFor === "Not Referred"
        ? undefined
        : {
            referredFor: values.referredFor,
            referralSummary: blankToOmitted(values.referralSummary),
            referralNotes: values.referralNotes?.trim() || undefined,
          },
    orders: values.orders.map((order) => ({
      activeIngredientId: Number(order.activeIngredientId),
      quantity: order.quantity,
      dosageInstructions: order.dosageInstructions.trim(),
    })),
  };
}

/** Update payload: the consult fields only. */
export function toUpdateConsultInput(
  values: ConsultFormValues,
  id: number,
): UpdateConsultInput {
  return {
    id,
    ...toConsultInput(values),
  };
}
