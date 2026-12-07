/**
 * Also the values of the Drizzle `gender` enum; kept out of the schema module
 * so client pages don't bundle Drizzle.
 */
export const GENDER_VALUES = ["male", "female"] as const;
export type Gender = (typeof GENDER_VALUES)[number];

/**
 * Patients younger than this are screened for child vitals, and their
 * guardians can't be marked "Not applicable".
 */
export const PEDIATRIC_AGE_THRESHOLD = 18;
