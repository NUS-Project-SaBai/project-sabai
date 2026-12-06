import type { OrderStatus, ResolvedOrderStatus } from "@/lib/constants/order";
import {
  stockStatusAfter,
  type StockStatus,
} from "@/lib/domain/medicationStock";

/**
 * Order lifecycle: an order is placed PENDING (reserving stock) and the
 * pharmacist resolves it once, from the Orders page.
 *
 * ```
 *   PENDING ── Dispense ──▶ APPROVED   (reserved stock -> dispensed)
 *      └────── Reject ────▶ CANCELLED  (reserved stock -> active)
 * ```
 *
 * APPROVED and CANCELLED are final. Enforced by `ordersRouter.resolve`.
 *
 * Decisions encoded as they are today: an order can be dispensed even when
 * its reserved stock has expired since it was placed, or when it reserved no
 * stock at all (legacy orders); the Orders page flags both instead.
 */
export const ORDER_TRANSITIONS = {
  PENDING: ["APPROVED", "CANCELLED"],
  APPROVED: [],
  CANCELLED: [],
} as const satisfies Record<OrderStatus, readonly ResolvedOrderStatus[]>;

/**
 * One vocabulary for resolving an order: the UI action, the order status it
 * sets, and the stock event (and so the stock status) it causes.
 */
export const ORDER_RESOLUTIONS = {
  APPROVED: {
    action: "Dispense",
    done: "dispensed",
    stockEvent: "dispense",
  },
  CANCELLED: {
    action: "Reject",
    done: "rejected",
    stockEvent: "cancel",
  },
} as const satisfies Record<
  ResolvedOrderStatus,
  { action: string; done: string; stockEvent: "dispense" | "cancel" }
>;

/** The status the order's reserved stock moves to when it is resolved. */
export function stockStatusOnResolve(status: ResolvedOrderStatus): StockStatus {
  return stockStatusAfter("reserved", ORDER_RESOLUTIONS[status].stockEvent);
}

/** Past-tense word for a resolved status, e.g. "dispensed" for APPROVED. */
function describe(status: OrderStatus) {
  return status === "PENDING" ? "placed" : ORDER_RESOLUTIONS[status].done;
}

/** Why `from` -> `to` is refused, or null when allowed. */
export function orderTransitionError(
  from: OrderStatus,
  to: ResolvedOrderStatus,
): string | null {
  if ((ORDER_TRANSITIONS[from] as readonly string[]).includes(to)) return null;
  return `This order has already been ${describe(from)}.`;
}
