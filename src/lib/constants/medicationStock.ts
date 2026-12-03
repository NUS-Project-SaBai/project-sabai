import type { medicationStatusValues } from "@/db/schema/pharmacy";

export const MAX_SPLITS = 10;
export const MIN_SPLITS = 2;

export const STOCK_PAGE_SIZE = 25;
export const MAX_STOCK_PAGE_SIZE = 100;

export const stockPageStatusValues = [
  "active",
  "discarded",
  "donated",
] as const;

// Position of each status on the medication stock page, top to bottom.
// Statuses sharing a rank are interleaved. Typed against the DB enum so a new
// status fails to compile until it is given a rank.
export const STOCK_STATUS_DISPLAY_RANK = {
  active: 0,
  reserved: 1,
  discarded: 2,
  donated: 2,
  dispensed: 3,
} as const satisfies Record<(typeof medicationStatusValues)[number], number>;
