import { PgNumeric, type PgColumn } from "drizzle-orm/pg-core";

/** Largest value a Postgres `integer` (int4) column can hold. */
export const PG_INTEGER_MAX = 2_147_483_647;

/**
 * Largest value a Postgres `numeric(precision, scale)` column can hold,
 * e.g. numeric(5, 2) → 999.99. Anything larger fails with
 * "numeric field overflow".
 */
export function numericColumnMax(column: PgColumn): number {
  if (!(column instanceof PgNumeric) || column.precision === undefined) {
    throw new Error(
      `numericColumnMax: "${column.name}" is not a numeric column with a precision`,
    );
  }
  const { precision, scale = 0 } = column;
  return (10 ** precision - 1) / 10 ** scale;
}
