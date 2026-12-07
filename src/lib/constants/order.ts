// Single source of truth for order statuses, shared by orderStatusEnum
// (src/db/schema/pharmacy.ts) and the orders router.
export const ORDER_STATUSES = ["APPROVED", "CANCELLED", "PENDING"] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Statuses a PENDING order can be resolved to from the orders page. */
export const RESOLVED_ORDER_STATUSES = ["APPROVED", "CANCELLED"] as const;

export type ResolvedOrderStatus = (typeof RESOLVED_ORDER_STATUSES)[number];

// The lifecycle (which status follows which, and what it does to the
// reserved stock) lives in src/lib/domain/order.ts.
