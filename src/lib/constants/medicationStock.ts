import {
  isStockLockedStatus,
  STAFF_SETTABLE_STOCK_STATUSES,
} from "@/lib/domain/medicationStock";

export const MAX_SPLITS = 10;
export const MIN_SPLITS = 2;

export const STOCK_PAGE_SIZE = 25;
export const MAX_STOCK_PAGE_SIZE = 100;

/**
 * Values of the `medication_status` enum, kept out of the Drizzle schema so
 * client pages don't bundle it.
 */
export const MEDICATION_STATUS_VALUES = [
  "active",
  "discarded",
  "donated",
  "dispensed",
  "reserved",
] as const;

export type MedicationStatus = (typeof MEDICATION_STATUS_VALUES)[number];

/**
 * Stock committed to an order; it can no longer be edited or split. Derived
 * from the lifecycle table in `src/lib/domain/medicationStock.ts`.
 */
export const LOCKED_STOCK_STATUSES = ["reserved", "dispensed"] as const;

export type LockedStockStatus = (typeof LOCKED_STOCK_STATUSES)[number];

export function isStockLocked(status: string): status is LockedStockStatus {
  return (
    (MEDICATION_STATUS_VALUES as readonly string[]).includes(status) &&
    isStockLockedStatus(status)
  );
}

/** Statuses offered by the stock page: every status except the locked ones. */
export const stockPageStatusValues = MEDICATION_STATUS_VALUES.filter(
  (status): status is Exclude<MedicationStatus, LockedStockStatus> =>
    !isStockLocked(status),
);

// Position of each status on the medication stock page, top to bottom.
// Statuses sharing a rank are interleaved. Typed against the status enum so a new
// status fails to compile until it is given a rank.
export const STOCK_STATUS_DISPLAY_RANK = {
  active: 0,
  reserved: 1,
  discarded: 2,
  donated: 2,
  dispensed: 3,
} as const satisfies Record<MedicationStatus, number>;
