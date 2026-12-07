import type { MedicationStatus } from "@/lib/constants/medicationStock";

export type StockStatus = MedicationStatus;

/**
 * Medication stock lifecycle: which status may follow which, and what moves
 * it. Enforced by the stock and order routers; read by the stock page to
 * decide which actions and status options to offer.
 *
 * ```
 *               edit / split (stock page)
 *   active ⇄ discarded ⇄ donated ⇄ active
 *     │ reserve (doctor orders)
 *     ▼
 *   reserved ── dispense (Orders: Dispense) ──▶ dispensed (final)
 *     └─────── cancel (Orders: Reject) ──────▶ active
 * ```
 *
 * Besides its status, a row can be **split away**: its quantity drops to 0
 * when it is split into children, by staff (Split) or by an order that takes
 * only part of it. A split-away row is hidden from every list and takes no
 * further transitions; its children carry the stock on.
 */
export type StockEvent =
  /** Staff edit location, status or remarks (medicationStockRouter.update). */
  | "edit"
  /** Staff split a row into children (medicationStockRouter.createSplits); `to` are the statuses a child may take. */
  | "split"
  /** An order reserves stock (ordersRouter.create, consultsRouter.create). */
  | "reserve"
  /** The pharmacist dispenses the order (ordersRouter.resolve APPROVED). */
  | "dispense"
  /** The pharmacist rejects the order (ordersRouter.resolve CANCELLED). */
  | "cancel";

/** Statuses staff can set by hand: on create, edit and split. */
export const STAFF_SETTABLE_STOCK_STATUSES = [
  "active",
  "discarded",
  "donated",
] as const satisfies readonly StockStatus[];

export type StaffSettableStockStatus =
  (typeof STAFF_SETTABLE_STOCK_STATUSES)[number];

/**
 * The transition table: for each status, the events it accepts and the
 * statuses each event may lead to. A missing event is refused.
 *
 * Decisions encoded as they are today: discarded and donated stock can be
 * set back to active (a mistake is corrected by editing), and editing to the
 * same status (only location or remarks change) is allowed.
 */
export const STOCK_TRANSITIONS = {
  active: {
    edit: STAFF_SETTABLE_STOCK_STATUSES,
    split: STAFF_SETTABLE_STOCK_STATUSES,
    reserve: ["reserved"],
  },
  discarded: {
    edit: STAFF_SETTABLE_STOCK_STATUSES,
    split: STAFF_SETTABLE_STOCK_STATUSES,
  },
  donated: {
    edit: STAFF_SETTABLE_STOCK_STATUSES,
    split: STAFF_SETTABLE_STOCK_STATUSES,
  },
  reserved: {
    dispense: ["dispensed"],
    cancel: ["active"],
  },
  dispensed: {},
} as const satisfies Record<
  StockStatus,
  Partial<Record<StockEvent, readonly StockStatus[]>>
>;

/** What the transition rules need to know about a stock row. */
export type StockRowState = { stockStatus: string; quantity: number };

/** A row's status, or "split" once its quantity has been split away. */
export type StockPhase = StockStatus | "split";

export function stockPhase(row: StockRowState): StockPhase {
  return row.quantity === 0 ? "split" : (row.stockStatus as StockStatus);
}

/** The statuses `event` may move a row in `from` to; empty when refused. */
export function stockTargets(
  from: string,
  event: StockEvent,
): readonly StockStatus[] {
  const events: Partial<Record<StockEvent, readonly StockStatus[]>> =
    (STOCK_TRANSITIONS as Record<string, typeof events>)[from] ?? {};
  return events[event] ?? [];
}

/** The one status a system event leads to, e.g. reserve: active -> reserved. */
export function stockStatusAfter(
  from: StockStatus,
  event: "reserve" | "dispense" | "cancel",
): StockStatus {
  const [to] = stockTargets(from, event);
  if (!to) throw new Error(`Stock cannot ${event} from ${from}.`);
  return to;
}

const LOCKED_REASON: Partial<Record<StockStatus, string>> = {
  reserved:
    "This stock is reserved for a pending order. Manage it from Orders (Dispense or Reject).",
  dispensed: "This stock has been dispensed and can no longer be changed.",
};

/** Shown when a row was split away after the dialog was opened. */
export const STOCK_SPLIT_AWAY_MESSAGE =
  "This stock was split since you opened it (for example, an order took part of it). Close this and reopen the row to edit the stock that remains.";

/**
 * Why `event` (optionally to status `to`) is refused for `row`, or null when
 * it is allowed. The routers throw CONFLICT with this message; the UI uses it
 * to disable an action and say why.
 */
export function stockTransitionError(
  row: StockRowState,
  event: StockEvent,
  to?: string,
): string | null {
  const phase = stockPhase(row);
  if (phase === "split") {
    return event === "split"
      ? "This stock has already been split. Reopen the row to split the stock that remains."
      : STOCK_SPLIT_AWAY_MESSAGE;
  }
  const targets = stockTargets(phase, event);
  if (targets.length === 0) {
    return (
      LOCKED_REASON[phase] ?? `Stock that is ${phase} cannot take "${event}".`
    );
  }
  if (to !== undefined && !(targets as readonly string[]).includes(to)) {
    return `Stock that is ${phase} cannot be set to ${to}.`;
  }
  return null;
}

/** True when staff can no longer edit or split a row of this status. */
export function isStockLockedStatus(status: string): boolean {
  return stockTargets(status, "edit").length === 0;
}

/**
 * Stock still on the shelf: active, or reserved and waiting to be dispensed.
 * Only live stock raises expiry alerts; discarded, donated and dispensed
 * stock has left the shelf.
 */
export function isLiveStock(status: string): boolean {
  return status === "active" || status === "reserved";
}

// ---------------------------------------------------------------------------
// Expiry and availability: one definition for the server and every page.
// ---------------------------------------------------------------------------

const DAY_MS = 86_400_000;

/** A batch is flagged this many days before it expires. */
export const EXPIRING_SOON_DAYS = 90;

function startOfUtcDay(date: Date | string) {
  const time = new Date(date).getTime();
  return time - (((time % DAY_MS) + DAY_MS) % DAY_MS);
}

/**
 * Day-boundary rule: an expiry is a calendar day (stored as UTC midnight and
 * printed as that UTC date). Stock can be used through the whole of its
 * expiry day and is expired from the next UTC day on. Every expiry check
 * (server allocation, low-stock flags, badges) uses this.
 *
 * Stock whose expiry is before the returned instant is expired.
 */
export function expiryCutoff(now: Date = new Date()): Date {
  return new Date(startOfUtcDay(now));
}

export function isExpired(expiry: Date | string, now: Date = new Date()) {
  return new Date(expiry).getTime() < expiryCutoff(now).getTime();
}

/** Whole days left until the expiry day (0 on the day, negative after). */
export function daysUntilExpiry(
  expiry: Date | string,
  now: Date = new Date(),
): number {
  return Math.round((startOfUtcDay(expiry) - startOfUtcDay(now)) / DAY_MS);
}

export type ExpiryFlag = "expired" | "soon" | null;

/** "expired", "soon" (within `EXPIRING_SOON_DAYS`) or null. */
export function expiryFlag(
  expiry: Date | string,
  now: Date = new Date(),
): ExpiryFlag {
  if (isExpired(expiry, now)) return "expired";
  return daysUntilExpiry(expiry, now) < EXPIRING_SOON_DAYS ? "soon" : null;
}

/** The status of stock that can be ordered. */
export const ORDERABLE_STOCK_STATUS = "active" satisfies StockStatus;

/**
 * Available stock: what an order can take right now. Active, not split away,
 * and not expired. Order allocation, the low-stock flags and the pharmacy
 * pages' stock levels all count this.
 */
export function isAvailableStock(
  row: StockRowState & { expiry: Date | string },
  now: Date = new Date(),
): boolean {
  return (
    row.stockStatus === ORDERABLE_STOCK_STATUS &&
    row.quantity > 0 &&
    !isExpired(row.expiry, now)
  );
}

/** Available quantity per key (e.g. active ingredient or brand id). */
export function availableQuantityBy<
  T extends StockRowState & { expiry: Date | string },
  K,
>(rows: readonly T[], keyOf: (row: T) => K, now: Date = new Date()) {
  const totals = new Map<K, number>();
  for (const row of rows) {
    if (!isAvailableStock(row, now)) continue;
    const key = keyOf(row);
    totals.set(key, (totals.get(key) ?? 0) + row.quantity);
  }
  return totals;
}

export type StockLevel = "out" | "low" | "ok";

/** "out" at zero available, "low" at or below the ingredient's threshold. */
export function stockLevel(available: number, fallBelow: number): StockLevel {
  if (available <= 0) return "out";
  return available <= fallBelow ? "low" : "ok";
}
