import { z } from "zod";
import { GENDER_VALUES } from "@/lib/constants/patients";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";
import { ALL_PUBERTY_ITEMS } from "@/lib/constants/puberty";
import { isFutureDate } from "@/lib/utils/date";
import { calculateAge } from "@/lib/utils/patient";

/**
 * Shared, dependency-free validation for the patient demographics form,
 * safe to import on both server and client. Request-shape schemas (the
 * form-data inputs consumed by `patientsRouter`) stay in
 * `@/server/schemas/patients` and compose the primitives here.
 */

// A yyyy-MM-dd day, as submitted by <input type="date">.
const dateOfBirthDay = z
  .string()
  .min(1, "Missing Date of Birth!")
  .pipe(z.iso.date({ error: "Enter a valid date" }));

export const dateOfBirthSchema = dateOfBirthDay.refine(
  (value) => !isFutureDate(value),
  "Date of Birth cannot be in the future",
);

/**
 * The nine demographics fields shared by registration and editing. Both forms
 * compose this schema (edit also uses the registration extensions below), so
 * the create and edit demographics paths cannot drift apart.
 */
export const patientDemographicsSchema = z.object({
  name: z
    .string()
    .min(1, "Missing Name!")
    .max(TEXT_MAX_LENGTH, "Name must be 255 characters or fewer."),
  identificationNumber: z
    .string()
    .max(
      TEXT_MAX_LENGTH,
      "Identification Number must be 255 characters or fewer.",
    ),
  contactNo: z
    .string()
    .min(1, "Missing Contact Number!")
    .max(TEXT_MAX_LENGTH, "Contact Number must be 255 characters or fewer."),
  gender: z.enum(GENDER_VALUES, { error: "Missing Gender!" }),
  drugAllergy: z.string().min(1, "Missing Drug Allergy!"),
  dateOfBirth: dateOfBirthSchema,
  hasPoorCard: z.boolean(),
  hasBS2Card: z.boolean(),
  hasSabaiCard: z.boolean(),
});

export type PatientDemographicsValues = z.infer<
  typeof patientDemographicsSchema
>;

/**
 * Defaults for a blank demographics form. `gender` is intentionally omitted:
 * no empty value is valid for the enum, so the field starts unanswered and the
 * schema reports "Missing Gender!" on submit.
 */
export const blankPatientDemographics: Partial<PatientDemographicsValues> = {
  name: "",
  identificationNumber: "",
  contactNo: "",
  drugAllergy: "",
  dateOfBirth: "",
  hasPoorCard: false,
  hasBS2Card: false,
  hasSabaiCard: false,
};

/**
 * Registration adds the child-vitals fields screened on the create path.
 * Radios hold `true`/`false`/`null`; age inputs hold a string until the mapper
 * converts them to numbers, matching what RHF stores.
 */
export const patientRegistrationSchema = patientDemographicsSchema
  .extend({
    scoliosis: z.enum(["normal", "abnormal"]).or(z.literal("")).optional(),
    pallor: z.boolean().nullish(),
    voiceChange: z.boolean().nullish(),
    voiceChangeAge: z.string().optional(),
    pubarche: z.boolean().nullish(),
    pubarcheAge: z.string().optional(),
    menarche: z.boolean().nullish(),
    menarcheAge: z.string().optional(),
    thelarche: z.boolean().nullish(),
    thelarcheAge: z.string().optional(),
    registrationRemarks: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    const dob = new Date(`${data.dateOfBirth}T00:00:00`);
    if (Number.isNaN(dob.getTime())) return;
    const patientAge = calculateAge(dob);

    for (const { age, ageLabel } of ALL_PUBERTY_ITEMS) {
      const value = data[age];
      if (value === undefined || value === "") continue;

      const ageValue = Number(value);
      if (!Number.isInteger(ageValue) || ageValue <= 0) {
        ctx.addIssue({
          code: "custom",
          message: `${ageLabel} must be a whole number`,
          path: [age],
        });
      } else if (ageValue > patientAge) {
        ctx.addIssue({
          code: "custom",
          message: `${ageLabel} cannot exceed patient's age (${patientAge})`,
          path: [age],
        });
      }
    }
  });

export type PatientRegistrationValues = z.infer<
  typeof patientRegistrationSchema
>;

/** Defaults for a blank registration form, including optional visit remarks. */
export const blankPatientRegistration: Partial<PatientRegistrationValues> = {
  ...blankPatientDemographics,
  registrationRemarks: "",
};
