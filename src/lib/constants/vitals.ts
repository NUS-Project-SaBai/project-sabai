/**
 * Vitals column limits safe to import from client code.
 *
 * The numeric precision/scale values are also used by the Drizzle table
 * definition, so the form validation and the database columns stay in sync
 * without bundling Drizzle into the vitals page.
 */

/** Largest value a Postgres `integer` (int4) column can hold. */
export const PG_INTEGER_MAX = 2_147_483_647;

export const VITALS_NUMERIC_COLUMNS = {
  height: { precision: 5, scale: 2 },
  weight: { precision: 5, scale: 2 },
  temperature: { precision: 4, scale: 2 },
  hemocueCount: { precision: 5, scale: 2 },
  bloodGlucoseNonFasting: { precision: 5, scale: 2 },
  bloodGlucoseFasting: { precision: 5, scale: 2 },
  hba1c: { precision: 5, scale: 2 },
} as const;

/** Largest value a numeric(precision, scale) column can hold. */
export function numericMax(precision: number, scale = 0): number {
  return (10 ** precision - 1) / 10 ** scale;
}
