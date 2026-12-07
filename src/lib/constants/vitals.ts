/**
 * Vitals column limits safe to import from client code.
 *
 * The numeric precision/scale values are also used by the Drizzle table
 * definition, so the form validation and the database columns stay in sync
 * without bundling Drizzle into the vitals page.
 */

export const VITALS_NUMERIC_COLUMNS = {
  height: { precision: 5, scale: 2 },
  weight: { precision: 5, scale: 2 },
  temperature: { precision: 4, scale: 2 },
  hemocueCount: { precision: 5, scale: 2 },
  bloodGlucoseNonFasting: { precision: 5, scale: 2 },
  bloodGlucoseFasting: { precision: 5, scale: 2 },
  hba1c: { precision: 5, scale: 2 },
} as const;

export const GROWTH_CHART_MIN_HEIGHT_CM = 80;
export const GROWTH_CHART_MIN_WEIGHT_KG = 10;
