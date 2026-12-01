// Single source of truth for order statuses, shared by orderStatusEnum
// (src/db/schema/pharmacy.ts) and the orders router.
export const ORDER_STATUSES = ["APPROVED", "CANCELLED", "PENDING"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Statuses a PENDING order can be resolved to from the orders page. */
export const RESOLVED_ORDER_STATUSES = ["APPROVED", "CANCELLED"] as const;

export type ResolvedOrderStatus = (typeof RESOLVED_ORDER_STATUSES)[number];

/** Stock status the order's reserved stock moves to when the order is resolved. */
export const RESOLVED_STOCK_STATUS = {
  APPROVED: "dispensed",
  CANCELLED: "active",
} as const satisfies Record<ResolvedOrderStatus, string>;
