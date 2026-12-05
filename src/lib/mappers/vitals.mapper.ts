import {
  vitalsFieldsSchema,
  type UpdateVitalsByVisitIdInput,
  type VitalsFormInput,
  type VitalsFormOutput,
} from "@/server/schemas/vitals";

/** The router payload without `visitId`, which callers add. */
export type VitalsPayload = Omit<UpdateVitalsByVisitIdInput, "visitId">;

/**
 * Blank fields are sent as `null` so an update clears the column; Drizzle
 * skips `undefined`, which would keep the old value. A numeric `0` stays `0`.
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

/** Every vitals field unanswered (`null`), derived from the schema keys. */
export function blankVitalsFormValues(): VitalsFormInput {
  return Object.fromEntries(
    Object.keys(vitalsFieldsSchema.shape).map((key) => [key, null]),
  ) as VitalsFormInput;
}
