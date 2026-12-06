export const MAX_SPLITS = 10;
export const MIN_SPLITS = 2;

export const STOCK_PAGE_SIZE = 25;
export const MAX_STOCK_PAGE_SIZE = 100;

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

/**
 * Stock in these states is committed to an order and can no longer be edited
 * or split through the stock page.
 */
export const LOCKED_STOCK_STATUSES = ["reserved", "dispensed"] as const;

export type LockedStockStatus = (typeof LOCKED_STOCK_STATUSES)[number];

export function isStockLocked(status: string): status is LockedStockStatus {
  return (LOCKED_STOCK_STATUSES as readonly string[]).includes(status);
}

/** Status is selectable on the stock page, i.e. not one of the locked states. */
function isStockPageStatus(
  status: MedicationStatus,
): status is Exclude<MedicationStatus, LockedStockStatus> {
  return !isStockLocked(status);
}

/**
 * Statuses offered by the stock page: the medication statuses minus the
 * locked ones. Derived from the same list, so it cannot drift.
 */
export const stockPageStatusValues =
  MEDICATION_STATUS_VALUES.filter(isStockPageStatus);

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
