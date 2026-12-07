import {
  pgTable,
  serial,
  varchar,
  boolean,
  timestamp,
  text,
  pgEnum,
  integer,
  index,
} from "drizzle-orm/pg-core";

import { GENDER_VALUES } from "@/lib/constants/patients";
import { villageCodes } from "./villageCodes";

export const genderEnum = pgEnum("gender", GENDER_VALUES);

// Derive runtime values and the TypeScript type from the database enum so
// validation and UI consumers cannot drift from the persisted values.
export const genderValues = genderEnum.enumValues;
export type Gender = (typeof genderValues)[number];

/*
Patients Table:
- id: Primary key, auto-incrementing integer.
- villageCodeId: Foreign key referencing the village code.
- name: Name of the patient.
- identificationNumber: Identification number of the patient.
- contactNo: Contact number of the patient.
- gender: Gender of the patient.
- drugAllergy: Drug allergy information of the patient.
- dateOfBirth: Date of birth of the patient.
- hasPoorCard Indicates if the patient has a POOR card or not.
- hasBS2Card: Indicates if the patient has a BS2 card or not.
- hasSabaiCard: Indicates if the patient has a Sabai card or not.
- patientImagePublicId: Cloudinary public ID of the patient's image.
- rekognitionFaceId: Rekognition Face ID for facial recognition.
*/
export const patients = pgTable("patients", {
  id: serial("id").primaryKey(),
  name: varchar("name", { length: 255 }).notNull(),
  identificationNumber: varchar("identification_number", { length: 255 }),
  contactNo: varchar("contact_no", { length: 255 }),
  gender: genderEnum("gender").notNull(),
  drugAllergy: text("drug_allergy").notNull(),
  dateOfBirth: timestamp("date_of_birth", {
    withTimezone: true,
    mode: "date",
  }).notNull(),
  hasPoorCard: boolean("has_poor_card").notNull(),
  hasBS2Card: boolean("has_bs2_card").notNull(),
  hasSabaiCard: boolean("has_sabai_card").notNull(),
  patientImagePublicId: text("patient_image_public_id").notNull(),
  rekognitionFaceId: text("rekognition_face_id"),
}).enableRLS();

export type Patient = typeof patients.$inferSelect;
export type NewPatient = typeof patients.$inferInsert;

/*
Visits Table:
- id: Primary key, auto-incrementing integer.
- date: Date and time of the visit.
- patientId: Foreign key referencing the patient.
- villageCodeId: Foreign key referencing the village code.
- registrationRemarks: Free-text remarks captured at registration / check-in.
 */
export const visits = pgTable(
  "visits",
  {
    id: serial("id").primaryKey(),
    date: timestamp("date", { withTimezone: true }).defaultNow().notNull(),
    patientId: integer("patient_id")
      .notNull()
      .references(() => patients.id),
    villageCodeId: integer("village_code_id")
      .notNull()
      .references(() => villageCodes.id),
    registrationRemarks: text("registration_remarks"),
  },
  // Per-patient visit lookups filter by patient and sort newest first;
  // listWithLatestVisit's DISTINCT ON uses the same ordering.
  (table) => [
    index("visits_patient_id_date_idx").on(
      table.patientId,
      table.date.desc().nullsFirst(),
    ),
  ],
).enableRLS();

export type Visit = typeof visits.$inferSelect;
export type NewVisit = typeof visits.$inferInsert;
