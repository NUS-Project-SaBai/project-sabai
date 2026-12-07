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
 * The milestones screened for the patient's gender. An age is only sent when
 * its milestone is true, as the router requires.
 */
function toPubertyPayload(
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

export function toPatientCreateInput(
  values: PatientRegistrationValues,
  { patientImage, villageCodeId, pediatric }: PatientCreateExtras,
) {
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
    ...(pediatric && {
      scoliosis: values.scoliosis || undefined,
      pallor: values.pallor ?? undefined,
      ...toPubertyPayload(values),
    }),
  };
}

/** Update payload: the demographics fields plus the patient id. */
export function toPatientUpdateInput(
  values: PatientDemographicsValues,
  id: number,
) {
  return { id, ...values };
}
