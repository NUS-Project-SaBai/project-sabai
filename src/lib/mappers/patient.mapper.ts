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

export type PatientUpdateExtras = {
  /** Child vitals are only screened for patients below the pediatric age. */
  pediatric: boolean;
};

/**
 * Update payload: demographics plus the same registration screening fields as
 * create. `registrationRemarks` is always sent (blank clears the column).
 * Child vitals are only attached when the patient is pediatric.
 */
export function toPatientUpdateInput(
  values: PatientRegistrationValues,
  id: number,
  extras: PatientUpdateExtras,
) {
  const { pediatric } = extras;

  const identificationNumber = values.identificationNumber.trim() || undefined;

  return {
    id,
    name: values.name,
    // Blank stays optional: omit rather than send an empty string.
    ...(identificationNumber ? { identificationNumber } : {}),
    contactNo: values.contactNo,
    gender: values.gender,
    drugAllergy: values.drugAllergy,
    dateOfBirth: values.dateOfBirth,
    hasPoorCard: values.hasPoorCard,
    hasBS2Card: values.hasBS2Card,
    hasSabaiCard: values.hasSabaiCard,
    registrationRemarks: values.registrationRemarks?.trim() || null,
    ...(pediatric && {
      scoliosis: values.scoliosis || undefined,
      pallor: values.pallor ?? undefined,
      ...toPubertyPayload(values),
    }),
  };
}

/** Registration screening fields returned by `patientsRouter.getById`. */
export type PatientRegistrationScreening = {
  registrationRemarks?: string | null;
  scoliosis?: string | null;
  pallor?: boolean | null;
  voiceChange?: boolean | null;
  voiceChangeAge?: number | null;
  pubarche?: boolean | null;
  pubarcheAge?: number | null;
  menarche?: boolean | null;
  menarcheAge?: number | null;
  thelarche?: boolean | null;
  thelarcheAge?: number | null;
};

/**
 * Prefills the shared registration form. `dateOfBirth` must already be a
 * `yyyy-MM-DD` string (see `toDateInputValue`). Ages are strings because RHF
 * number inputs store text until the mapper converts them.
 */
export function toPatientRegistrationFormValues(
  patient: Omit<PatientDemographicsValues, "identificationNumber"> &
    PatientRegistrationScreening & {
      identificationNumber?: string | null;
    },
): PatientRegistrationValues {
  const ageString = (value: number | null | undefined) =>
    value == null ? undefined : String(value);

  return {
    name: patient.name,
    identificationNumber: patient.identificationNumber ?? "",
    contactNo: patient.contactNo,
    gender: patient.gender,
    drugAllergy: patient.drugAllergy,
    dateOfBirth: patient.dateOfBirth,
    hasPoorCard: patient.hasPoorCard,
    hasBS2Card: patient.hasBS2Card,
    hasSabaiCard: patient.hasSabaiCard,
    registrationRemarks: patient.registrationRemarks ?? "",
    scoliosis:
      patient.scoliosis === "normal" || patient.scoliosis === "abnormal"
        ? patient.scoliosis
        : "",
    pallor: patient.pallor ?? null,
    voiceChange: patient.voiceChange ?? null,
    voiceChangeAge: ageString(patient.voiceChangeAge),
    pubarche: patient.pubarche ?? null,
    pubarcheAge: ageString(patient.pubarcheAge),
    menarche: patient.menarche ?? null,
    menarcheAge: ageString(patient.menarcheAge),
    thelarche: patient.thelarche ?? null,
    thelarcheAge: ageString(patient.thelarcheAge),
  };
}
