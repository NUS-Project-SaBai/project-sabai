import {
  boolean,
  integer,
  pgEnum,
  pgTable,
  primaryKey,
  serial,
  text,
  timestamp,
  varchar,
} from "drizzle-orm/pg-core";

import { files } from "./files";
import { visits } from "./patients";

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

export const yesNoUnknownEnum = pgEnum(
  "dental_yes_no_unknown",
  yesNoUnknownValues,
);
export const brushingFrequencyEnum = pgEnum(
  "dental_brushing_frequency",
  brushingFrequencyValues,
);
export const sugarConsumptionEnum = pgEnum(
  "dental_sugar_consumption",
  sugarConsumptionValues,
);
export const facialSymmetryEnum = pgEnum(
  "dental_facial_symmetry",
  facialSymmetryValues,
);
export const absentPresentNotAssessedEnum = pgEnum(
  "dental_absent_present_not_assessed",
  absentPresentNotAssessedValues,
);
export const normalLimitedEnum = pgEnum(
  "dental_normal_limited",
  normalLimitedValues,
);
export const oralHygieneEnum = pgEnum("dental_oral_hygiene", oralHygieneValues);
export const plaqueEnum = pgEnum("dental_plaque", plaqueValues);
export const healthyInflamedBleedingEnum = pgEnum(
  "dental_gingival_condition",
  healthyInflamedBleedingValues,
);
export const cariesEnum = pgEnum("dental_caries", cariesValues);
export const malocclusionEnum = pgEnum(
  "dental_malocclusion",
  malocclusionValues,
);
export const doneNotDoneEnum = pgEnum(
  "dental_done_not_done",
  doneNotDoneValues,
);

export const dentalReferralReasonEnum = pgEnum(
  "dental_referral_reason",
  dentalReferralReasonValues,
);
export const dentalReferralPriorityEnum = pgEnum(
  "dental_referral_priority",
  dentalReferralPriorityValues,
);

export const dental = pgTable("dental", {
  id: serial("id").primaryKey(),

  // Dental history
  previousDentalVisit: yesNoUnknownEnum("previous_dental_visit"),
  extraction: boolean("extraction"),
  previousDentalTreatment: yesNoUnknownEnum("previous_dental_treatment"),
  toothache: boolean("toothache"),
  dentalTrauma: boolean("dental_trauma"),
  currentToothache: boolean("current_toothache"),
  toothSensitivity: boolean("tooth_sensitivity"),
  bleedingGums: boolean("bleeding_gums"),
  brushingFrequency: brushingFrequencyEnum("brushing_frequency"),
  fluorideToothpaste: yesNoUnknownEnum("fluoride_toothpaste"),
  sugarConsumption: sugarConsumptionEnum("sugar_consumption"),
  otherDentalHistory: varchar("other_dental_history", { length: 255 }),

  // Chief complaint
  chiefComplaint: varchar("chief_complaint", { length: 255 }),

  // Clinical examination: extraoral
  facialSymmetry: facialSymmetryEnum("facial_symmetry"),
  facialSwelling: boolean("facial_swelling"),
  lymphadenopathy: absentPresentNotAssessedEnum("lymphadenopathy"),
  mouthOpening: normalLimitedEnum("mouth_opening"),

  // Clinical examination: intraoral
  oralHygiene: oralHygieneEnum("oral_hygiene"),
  plaque: plaqueEnum("plaque"),
  calculus: boolean("calculus"),
  gingivalCondition: healthyInflamedBleedingEnum("gingival_condition"),
  caries: cariesEnum("caries"),
  missingTeeth: boolean("missing_teeth"),
  fracturedTeeth: boolean("fractured_teeth"),
  mucosalLesions: boolean("mucosal_lesions"),
  malocclusion: malocclusionEnum("malocclusion"),

  // Treatment provided (the mockup's date fields are intentionally excluded)
  fluorideStatus: doneNotDoneEnum("fluoride_status"),
  fluorideOperator: varchar("fluoride_operator", { length: 255 }),
  fluorideToothNumber: varchar("fluoride_tooth_number", { length: 255 }),
  sealantStatus: doneNotDoneEnum("sealant_status"),
  sealantOperator: varchar("sealant_operator", { length: 255 }),
  sealantToothNumber: varchar("sealant_tooth_number", { length: 255 }),
  sdfStatus: doneNotDoneEnum("sdf_status"),
  sdfOperator: varchar("sdf_operator", { length: 255 }),
  sdfToothNumber: varchar("sdf_tooth_number", { length: 255 }),
  scalingStatus: doneNotDoneEnum("scaling_status"),
  scalingOperator: varchar("scaling_operator", { length: 255 }),
  scalingToothNumber: varchar("scaling_tooth_number", { length: 255 }),

  // Referral
  referredFor: dentalReferralReasonEnum("referred_for"),
  referralPriority: dentalReferralPriorityEnum("referral_priority"),
  referralNotes: varchar("referral_notes", { length: 255 }),
  recommendedFacility: varchar("recommended_facility", { length: 255 }),

  // Remarks
  remarks: varchar("remarks", { length: 255 }),

  // Additional fields
  image: text("image"),
  // Photo of the patient's mouth, uploaded as a patient document.
  mouthPhotoFileId: integer("mouth_photo_file_id").references(() => files.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow(),
  visitId: integer("visit_id")
    .unique()
    .references(() => visits.id),
}).enableRLS();

export type Dental = typeof dental.$inferSelect;
export type NewDental = typeof dental.$inferInsert;

// Dental Diagnosis Table
export const dentalDiagnosis = pgTable("dental_diagnosis", {
  id: serial("id").primaryKey(),
  dentalId: integer("dental_id")
    .notNull()
    .references(() => dental.id),
  description: text("description").notNull(),
}).enableRLS();

export type DentalDiagnosis = typeof dentalDiagnosis.$inferSelect;
export type NewDentalDiagnosis = typeof dentalDiagnosis.$inferInsert;

/** Files uploaded from a dental consultation, scoped to that patient's visit. */
export const dentalAttachments = pgTable(
  "dental_attachments",
  {
    visitId: integer("visit_id")
      .notNull()
      .references(() => visits.id, { onDelete: "cascade" }),
    fileId: integer("file_id")
      .notNull()
      .references(() => files.id, { onDelete: "cascade" }),
  },
  (table) => [primaryKey({ columns: [table.visitId, table.fileId] })],
).enableRLS();

/** A dental record as the router returns it: with its diagnoses attached. */
export type DentalWithDiagnoses = Dental & { diagnoses: DentalDiagnosis[] };
