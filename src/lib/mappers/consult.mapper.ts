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
 * Maps between the consult DTOs returned and accepted by `consultsRouter` and
 * the consult form's view model. Shape conversion only: validation belongs to
 * the server schemas. Create also converts the form-only order fields (string
 * ingredient ids, raw text) into the request shape.
 */

/**
 * DTO → view model. Loads a saved consult into the form: null text fields
 * become "", a consult without diagnoses gets one blank row, and orders and
 * referrals start blank because they are not editable.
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

/** Consult fields shared by create and update; referrals and orders are create-only. */
function toConsultFields(values: ConsultFormValues) {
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

/**
 * View model → DTO. The consult fields of the form, shared by create (add
 * `visitId`) and update (add `id`). Referral and order fields are left out;
 * only create sends them.
 */
export function toConsultInput(
  values: ConsultFormValues,
): Omit<CreateConsultInput, "visitId"> {
  return toConsultFields(values);
}

/**
 * View model → create DTO. Sends everything the form collects: the consult
 * fields, the visit it belongs to, an optional referral ("Not Referred" means
 * no referral row) and the pending orders converted to their request shape.
 */
export function toCreateConsultInput(
  values: ConsultFormValues,
  visitId: number,
): CreateConsultInput {
  return {
    visitId,
    ...toConsultFields(values),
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

/**
 * View model → update DTO. Updates are asymmetric with create: editing only
 * sends the consult and its diagnoses, mirroring `updateConsultInput` (no
 * referral or orders).
 */
export function toUpdateConsultInput(
  values: ConsultFormValues,
  id: number,
): UpdateConsultInput {
  return {
    id,
    ...toConsultFields(values),
  };
}
