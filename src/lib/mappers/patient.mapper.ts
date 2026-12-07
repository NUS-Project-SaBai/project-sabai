import type {
  PatientDemographicsValues,
  PatientRegistrationValues,
} from "@/lib/validation/patients";
import {
  PUBERTY_ITEMS_BY_GENDER,
  type PubertyAgeField,
  type PubertyFlag,
  type PubertyPayload,
} from "@/lib/constants/puberty";

/**
 * Maps the patient form view models to the payloads accepted by
 * `patientsRouter`. Pure shape conversion only: the demographics and
 * registration schemas have already validated and normalised the values.
 */

/**
 * Builds the puberty part of a registration payload, limited to the milestones
 * screened for the patient's gender. An age is only sent when its milestone
 * is true, matching the rule enforced by the router.
 */
export function toPubertyPayload(
  values: Pick<
    PatientRegistrationValues,
    "gender" | PubertyFlag | PubertyAgeField
  >,
): PubertyPayload {
  const payload: PubertyPayload = {};
  for (const { flag, age } of PUBERTY_ITEMS_BY_GENDER[values.gender]) {
    payload[flag] = values[flag] ?? undefined;
    const ageValue = values[age];
    if (values[flag] === true && ageValue) {
      payload[age] = parseInt(ageValue, 10);
    }
  }
  return payload;
}

export type PatientCreateExtras = {
  patientImage: string;
  villageCodeId: number;
  /** Child vitals are only screened for patients below the pediatric age. */
  pediatric: boolean;
};

/**
 * Registration payload. The photo, village, and pediatric flag are supplied by
 * the caller so the edit path never has to invent them.
 */
export function toPatientCreateInput(
  values: PatientRegistrationValues,
  extras: PatientCreateExtras,
) {
  const { patientImage, villageCodeId, pediatric } = extras;

  return {
    name: values.name,
    identificationNumber: values.identificationNumber.trim() || undefined,
    contactNo: values.contactNo,
    gender: values.gender,
    drugAllergy: values.drugAllergy,
    dateOfBirth: values.dateOfBirth,
    hasPoorCard: values.hasPoorCard,
    hasBS2Card: values.hasBS2Card,
    hasSabaiCard: values.hasSabaiCard,
    patientImage,
    villageCodeId,
    registrationRemarks: values.registrationRemarks?.trim() || undefined,
    ...(pediatric && {
      scoliosis: values.scoliosis || undefined,
      pallor: values.pallor ?? undefined,
      ...toPubertyPayload(values),
    }),
  };
}

/** Update payload: the same nine demographics fields plus the patient id. */
export function toPatientUpdateInput(
  values: PatientDemographicsValues,
  id: number,
) {
  return { id, ...values };
}
