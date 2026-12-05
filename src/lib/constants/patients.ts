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
