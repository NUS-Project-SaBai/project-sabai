/**
 * Patient constants safe to import from client code.
 *
 * The Drizzle schema uses the same values for its `gender` enum, so the
 * database, server validation, and UI dropdown cannot drift apart. Keeping
 * this out of `src/db/schema/patients.ts` stops pages that only need the
 * dropdown from bundling Drizzle and the whole table definition.
 */
export const GENDER_VALUES = ["male", "female"] as const;
export type Gender = (typeof GENDER_VALUES)[number];

/**
 * Patients younger than this are screened for child vitals (and must not be
 * marked "Not applicable" for guardians). Used by the registration form, the
 * patient router, and the referral booth so the age cut-off cannot drift.
 */
export const PEDIATRIC_AGE_THRESHOLD = 18;

/**
 * Yes = scoliosis present (stored as "abnormal"); No = absent ("normal").
 * Shared by registration and edit so the labels/values cannot drift.
 */
export const SCOLIOSIS_OPTIONS = [
  { label: "Yes", value: "abnormal" },
  { label: "No", value: "normal" },
] as const;
