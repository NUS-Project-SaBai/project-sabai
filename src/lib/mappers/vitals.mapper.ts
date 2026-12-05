import {
  vitalsFieldsSchema,
  type UpdateVitalsByVisitIdInput,
  type VitalsFormInput,
  type VitalsFormOutput,
} from "@/server/schemas/vitals";

/**
 * Maps between the vitals form and the payload accepted by `vitalsRouter`.
 * Pure shape conversion only: validation and normalisation belong to the server
 * schemas.
 */

/** The router payload fields; callers add `visitId` for create/update. */
export type VitalsPayload = Omit<UpdateVitalsByVisitIdInput, "visitId">;

/**
 * View model → payload. `?? null` (and `|| null` for the free-text fields) is
 * load-bearing: a blank input must be sent as an explicit `null` so an update
 * clears the column. `undefined` is skipped by Drizzle and would leave the
 * previous value untouched. An explicit numeric `0` stays `0`.
 *
 * The visit id is not part of the form; callers add it to the payload.
 */
export function toVitalsPayload(data: VitalsFormOutput): VitalsPayload {
  return {
    height: data.height ?? null,
    weight: data.weight ?? null,
    temperature: data.temperature ?? null,
    systolic: data.systolic ?? null,
    diastolic: data.diastolic ?? null,
    heartRate: data.heartRate ?? null,
    hemocueCount: data.hemocueCount ?? null,
    diabetesMellitus: data.diabetesMellitus ?? null,
    urineTest: data.urineTest || null,
    bloodGlucoseNonFasting: data.bloodGlucoseNonFasting ?? null,
    bloodGlucoseFasting: data.bloodGlucoseFasting ?? null,
    hba1c: data.hba1c ?? null,
    others: data.others || null,
  };
}

/**
 * Blank form values derived from the schema keys, so adding or removing a
 * vitals field does not require updating a second hand-written list. Every
 * field starts unanswered (`null`).
 */
export function blankVitalsFormValues(): VitalsFormInput {
  return Object.fromEntries(
    Object.keys(vitalsFieldsSchema.shape).map((key) => [key, null]),
  ) as VitalsFormInput;
}
