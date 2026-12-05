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
