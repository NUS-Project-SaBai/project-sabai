import { BROADCAST_SEVERITIES } from "@/lib/constants/broadcasts";

/**
 * The fields of a Realtime `new` broadcast the client uses.
 *
 * This lives outside `broadcasts.ts` because that module imports Zod for the
 * compose form; the realtime listener is mounted app-wide, so it uses this
 * dependency-free parser instead of pulling Zod into every page's bundle.
 */
export type BroadcastNotification = {
  id: number;
  title: string;
  body: string;
  severity: (typeof BROADCAST_SEVERITIES)[number];
  senderName: string | null;
};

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

  const payload = raw as Record<string, unknown>;
  const { id, title, body, severity, senderName } = payload;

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
  if (senderName !== null && typeof senderName !== "string") {
    return null;
  }

  return { id, title, body, severity, senderName } as BroadcastNotification;
}
