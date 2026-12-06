import {
  isStockLockedStatus,
  STAFF_SETTABLE_STOCK_STATUSES,
} from "@/lib/domain/medicationStock";

export const MAX_SPLITS = 10;
export const MIN_SPLITS = 2;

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

/** Statuses offered by the stock page (create, edit, split). */
export const stockPageStatusValues = STAFF_SETTABLE_STOCK_STATUSES;
