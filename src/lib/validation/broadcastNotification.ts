import { BROADCAST_SEVERITIES } from "@/lib/constants/broadcasts";

/**
 * A Realtime `new` broadcast, shaped like a `broadcastsRouter.list` row so the
 * listener can write it straight into the history cache.
 *
 * Kept out of the Zod-based `broadcasts.ts`: the listener is mounted app-wide,
 * and this hand-written parser keeps Zod out of every page's bundle.
 */
export type BroadcastNotification = {
  id: number;
  title: string;
  body: string;
  severity: (typeof BROADCAST_SEVERITIES)[number];
  createdBy: string | null;
  createdAt: Date;
  publishedAt: Date | null;
  attempts: number;
  senderName: string | null;
};

/** Realtime payloads carry timestamps as ISO strings; tests may pass Dates. */
function parseTimestamp(value: unknown): Date | null {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== "string") {
    return null;
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Validates a raw Realtime payload and copies only the known fields, so
 * unknown columns never leak into the UI. Returns null for invalid payloads.
 */
export function parseBroadcastNotification(
  raw: unknown,
): BroadcastNotification | null {
  if (typeof raw !== "object" || raw === null) {
    return null;
  }

  const {
    id,
    title,
    body,
    severity,
    createdBy,
    createdAt,
    publishedAt,
    attempts,
    senderName,
  } = raw as Record<string, unknown>;

  if (typeof id !== "number" || !Number.isInteger(id) || id <= 0) {
    return null;
  }
  if (typeof title !== "string" || typeof body !== "string") {
    return null;
  }
  if (
    typeof severity !== "string" ||
    !BROADCAST_SEVERITIES.includes(
      severity as (typeof BROADCAST_SEVERITIES)[number],
    )
  ) {
    return null;
  }
  if (createdBy !== null && typeof createdBy !== "string") {
    return null;
  }
  const createdAtDate = parseTimestamp(createdAt);
  if (!createdAtDate) {
    return null;
  }
  // The outbox row is broadcast before it is marked published, so null is
  // expected.
  const publishedAtDate =
    publishedAt === null ? null : parseTimestamp(publishedAt);
  if (publishedAtDate === null && publishedAt !== null) {
    return null;
  }
  if (
    typeof attempts !== "number" ||
    !Number.isInteger(attempts) ||
    attempts < 0
  ) {
    return null;
  }
  if (senderName !== null && typeof senderName !== "string") {
    return null;
  }

  return {
    id,
    title,
    body,
    severity: severity as (typeof BROADCAST_SEVERITIES)[number],
    createdBy,
    createdAt: createdAtDate,
    publishedAt: publishedAtDate,
    attempts,
    senderName,
  };
}
