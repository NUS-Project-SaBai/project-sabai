/**
 * Broadcast delivery (transactional outbox). The row is saved first; the
 * Realtime push is best-effort and its outcome is recorded on the row:
 *
 *   pending --push ok--> published   (publishedAt set; final)
 *   pending --push failed--> failed  (attempts + 1, publishedAt still null)
 *   failed  --push ok--> published   (only a retry relay would do this;
 *                                     none is built yet)
 *
 * A push that succeeded but whose publishedAt could not be saved leaves the
 * row looking pending/failed; `broadcastsRouter.send` reports it with
 * `delivery: "published"` and `deliveryRecorded: false`.
 */
export type BroadcastDelivery = "pending" | "published" | "failed";

/** The delivery state stored on a broadcast row. */
export function broadcastDelivery(row: {
  publishedAt: Date | string | null;
  attempts: number;
}): BroadcastDelivery {
  if (row.publishedAt !== null) return "published";
  return row.attempts > 0 ? "failed" : "pending";
}
