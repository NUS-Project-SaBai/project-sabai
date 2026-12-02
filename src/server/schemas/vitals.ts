import { z } from "zod";
import { PgNumeric, type PgColumn } from "drizzle-orm/pg-core";
import { vitals } from "@/db/schema/vitals";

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

const toNumberOrNull = (value: unknown) => {
  if (value === null) return null;

  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return null;
    return Number(trimmed); // Returns a valid number or NaN
  }

  return value;
};

/**
 * Validator for a PostgreSQL `numeric` column. Accepts a number or numeric
 * string, checks it fits the column (bounds derived from the column's
 * precision/scale) and the input's `step`, then serializes back to the string
 * that Drizzle `numeric` columns expect.
 * A blank/cleared field is preserved as `null` (never coerced to 0).
 * `label` is used in error messages.
 */
const numericColumn = (
  label: string,
  column: PgColumn,
  { step }: { step: number },
) => {
  const max = numericColumnMax(column);
  return z
    .union([z.number(), z.string(), z.null()])
    .transform(toNumberOrNull)
    .pipe(
      z
        .number({ error: `${label} must be a number` })
        .min(0, { error: `${label} cannot be negative` })
        .max(max, { error: `${label} must be at most ${max}` })
        .multipleOf(step, { error: `${label} must be in steps of ${step}` })
        .transform((n) => n.toString())
        .nullable(),
    )
    .optional();
};

/**
 * Validator for a PostgreSQL `integer` column. Bounded to the int4 range so it
 * can never overflow. A blank/cleared value stays `null`.
 */
const integerColumn = (label: string) =>
  z
    .union([z.number(), z.string(), z.null()])
    .transform(toNumberOrNull)
    .pipe(
      z
        .number({ error: `${label} must be a number` })
        .int({ error: `${label} must be a whole number` })
        .min(0, { error: `${label} cannot be negative` })
        .max(PG_INTEGER_MAX, {
          error: `${label} must be at most ${PG_INTEGER_MAX}`,
        })
        .nullable(),
    )
    .optional();

/**
 * The editable vitals fields, shared by the tRPC router and the vitals form.
 * `step` values mirror the form input `step`; bounds come from the DB columns.
 */
export const vitalsFieldsSchema = z.object({
  height: numericColumn("Height", vitals.height, { step: 0.1 }), // cm
  weight: numericColumn("Weight", vitals.weight, { step: 0.01 }), // kg
  temperature: numericColumn("Body temperature", vitals.temperature, {
    step: 0.1,
  }), // °C
  systolic: integerColumn("Systolic blood pressure"), // mmHg
  diastolic: integerColumn("Diastolic blood pressure"), // mmHg
  heartRate: integerColumn("Heart rate"), // bpm
  hemocueCount: numericColumn("Hemocue count", vitals.hemocueCount, {
    step: 0.01,
  }), // g/dL
  diabetesMellitus: z.boolean().nullable().optional(),
  urineTest: z.string().nullable().optional(),
  bloodGlucoseNonFasting: numericColumn(
    "Non-fasting blood glucose",
    vitals.bloodGlucoseNonFasting,
    { step: 0.01 },
  ), // mmol/L
  bloodGlucoseFasting: numericColumn(
    "Fasting blood glucose",
    vitals.bloodGlucoseFasting,
    { step: 0.01 },
  ), // mmol/L
  hba1c: numericColumn("HbA1c", vitals.hba1c, { step: 0.01 }), // %
  others: z.string().nullable().optional(),
});

export const createVitalsInput = vitalsFieldsSchema.extend({
  visitId: z.number().int().positive(),
});

export const updateVitalsInput = vitalsFieldsSchema.partial().extend({
  id: z.number().int().positive(),
});

export const updateVitalsByVisitIdInput = vitalsFieldsSchema.partial().extend({
  visitId: z.number().int().positive(),
});

/** Form variant: also carries the page's visit dropdown value. */
export const vitalsFormSchema = vitalsFieldsSchema.extend({
  visitSelect: z.string().optional(),
});

export type VitalsFormInput = z.input<typeof vitalsFormSchema>;
export type VitalsFormOutput = z.output<typeof vitalsFormSchema>;
export type CreateVitalsInput = z.infer<typeof createVitalsInput>;
export type UpdateVitalsInput = z.infer<typeof updateVitalsInput>;
export type UpdateVitalsByVisitIdInput = z.infer<
  typeof updateVitalsByVisitIdInput
>;
