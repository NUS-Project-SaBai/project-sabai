export const MAX_SPLITS = 10;
export const MIN_SPLITS = 2;

/**
 * Values of the `medication_status` Postgres enum, kept client-safe so pages
 * do not import the Drizzle schema just for the union type.
 */
export const MEDICATION_STATUS_VALUES = [
  "active",
  "discarded",
  "donated",
  "dispensed",
  "reserved",
] as const;

export type MedicationStatus = (typeof MEDICATION_STATUS_VALUES)[number];

export const stockPageStatusValues = [
  "active",
  "discarded",
  "donated",
] as const;
