import { z } from "zod";
import { TEXT_MAX_LENGTH } from "@/lib/validation/text";
import {
  absentPresentNotAssessedValues,
  brushingFrequencyValues,
  cariesValues,
  doneNotDoneValues,
  dentalReferralReasonValues,
  dentalReferralPriorityValues,
  facialSymmetryValues,
  healthyInflamedBleedingValues,
  malocclusionValues,
  normalLimitedValues,
  oralHygieneValues,
  plaqueValues,
  sugarConsumptionValues,
  yesNoUnknownValues,
} from "@/lib/constants/dental";

/**
 * Dental consultation fields, one schema per form section. Shared by the
 * dental router and the consultation form so both use the same field list.
 *
 * Every field is nullable (`null` = unanswered) and mirrors its `dental`
 * column, so a section's inferred type is exactly its form values. The router
 * makes them optional for partial updates.
 */
const enumField = <T extends readonly [string, ...string[]]>(values: T) =>
  z.enum(values).nullable();
const booleanField = z.boolean().nullable();
/** Mirrors the `varchar(255)` dental columns. */
export const DENTAL_TEXT_MAX = TEXT_MAX_LENGTH;
const textField = z.string().max(DENTAL_TEXT_MAX).nullable();

export const dentalHistorySchema = z.object({
  previousDentalVisit: enumField(yesNoUnknownValues),
  extraction: booleanField,
  previousDentalTreatment: enumField(yesNoUnknownValues),
  toothache: booleanField,
  dentalTrauma: booleanField,
  currentToothache: booleanField,
  toothSensitivity: booleanField,
  bleedingGums: booleanField,
  brushingFrequency: enumField(brushingFrequencyValues),
  fluorideToothpaste: enumField(yesNoUnknownValues),
  sugarConsumption: enumField(sugarConsumptionValues),
  otherDentalHistory: textField,
});

export const chiefComplaintSchema = z.object({
  chiefComplaint: textField,
});

export const extraoralExamSchema = z.object({
  facialSymmetry: enumField(facialSymmetryValues),
  facialSwelling: booleanField,
  lymphadenopathy: enumField(absentPresentNotAssessedValues),
  mouthOpening: enumField(normalLimitedValues),
});

export const intraoralExamSchema = z.object({
  oralHygiene: enumField(oralHygieneValues),
  plaque: enumField(plaqueValues),
  calculus: booleanField,
  gingivalCondition: enumField(healthyInflamedBleedingValues),
  caries: enumField(cariesValues),
  missingTeeth: booleanField,
  fracturedTeeth: booleanField,
  mucosalLesions: booleanField,
  malocclusion: enumField(malocclusionValues),
});

export const dentalTreatmentSchema = z.object({
  fluorideStatus: enumField(doneNotDoneValues),
  fluorideOperator: textField,
  fluorideToothNumber: textField,
  sealantStatus: enumField(doneNotDoneValues),
  sealantOperator: textField,
  sealantToothNumber: textField,
  sdfStatus: enumField(doneNotDoneValues),
  sdfOperator: textField,
  sdfToothNumber: textField,
  scalingStatus: enumField(doneNotDoneValues),
  scalingOperator: textField,
  scalingToothNumber: textField,
});

export const dentalReferralSchema = z.object({
  referredFor: enumField(dentalReferralReasonValues),
  referralPriority: enumField(dentalReferralPriorityValues),
  referralNotes: textField,
  recommendedFacility: textField,
});

export const remarksSchema = z.object({
  remarks: textField,
});

/** Every editable `dental` column (all but `id`, `visitId` and `createdAt`). */
export const dentalSchema = dentalHistorySchema
  .extend(chiefComplaintSchema.shape)
  .extend(extraoralExamSchema.shape)
  .extend(intraoralExamSchema.shape)
  .extend(dentalTreatmentSchema.shape)
  .extend(dentalReferralSchema.shape)
  .extend(remarksSchema.shape)
  .extend({
    image: z.string().nullable(),
    mouthPhotoFileId: z.number().int().positive().nullable(),
  });

export type DentalHistory = z.infer<typeof dentalHistorySchema>;
export type ChiefComplaint = z.infer<typeof chiefComplaintSchema>;
export type ExtraoralExam = z.infer<typeof extraoralExamSchema>;
export type IntraoralExam = z.infer<typeof intraoralExamSchema>;
export type DentalTreatment = z.infer<typeof dentalTreatmentSchema>;
export type DentalReferral = z.infer<typeof dentalReferralSchema>;
export type Remarks = z.infer<typeof remarksSchema>;
export type DentalFields = z.infer<typeof dentalSchema>;

/** Form default values for a schema: every field unanswered (`null`). */
export const nullDefaults = <S extends z.ZodObject>(schema: S) =>
  Object.fromEntries(
    Object.keys(schema.shape).map((key) => [key, null]),
  ) as z.infer<S>;
