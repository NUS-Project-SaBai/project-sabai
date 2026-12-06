/**
 * Postgres column limits safe to import from client code.
 *
 * These describe the persisted column types, so form validation and the
 * database stay in sync without bundling Drizzle into client pages.
 */

/** Largest value a Postgres `integer` (int4) column can hold. */
export const PG_INTEGER_MAX = 2_147_483_647;

/**
 * Largest value a Postgres `numeric(precision, scale)` column can hold,
 * e.g. numeric(5, 2) → 999.99. Anything larger fails with
 * "numeric field overflow".
 */
export function numericMax(precision: number, scale = 0): number {
  return (10 ** precision - 1) / 10 ** scale;
}
