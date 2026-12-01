import {
  BROADCAST_EVENT,
  BROADCAST_STREAM_PATH,
} from "@/lib/constants/broadcasts";
import {
  broadcastNotificationSchema,
  type BroadcastNotification,
} from "@/lib/validation/broadcasts";

/** The part of `EventSource` the stream uses (lets tests pass a fake). */
export interface BroadcastEventSource {
  addEventListener(type: string, listener: (event: MessageEvent) => void): void;
  addEventListener(type: "open" | "error", listener: () => void): void;
  close(): void;
}

export interface BroadcastStreamOptions {
  /** Called once for every valid published broadcast, oldest first. */
  onBroadcast: (broadcast: BroadcastNotification) => void;
  /**
   * Fetches the broadcasts created after `sinceId` (`GET /broadcasts?since=`).
   * Used to catch up on whatever was published while the stream was down.
   */
  fetchSince: (sinceId: string) => Promise<unknown[]>;
  createEventSource?: (url: string) => BroadcastEventSource;
  url?: string;
}

// Broadcast ids are UUIDv7, so the canonical lowercase string orders like the
// ids do in the database (the API's `since` filter).
const isNewer = (id: string, than: string | null) =>
  than === null || id.toLowerCase() > than.toLowerCase();

/**
 * Opens the server-sent events stream of published broadcasts and keeps it
 * delivering across reconnects. `EventSource` reconnects by itself; on each
 * reconnect the broadcasts newer than the last one seen are fetched so none
 * are missed. Returns a function that closes the stream.
 */
export function connectBroadcastStream({
  onBroadcast,
  fetchSince,
  url = `/api${BROADCAST_STREAM_PATH}`,
  createEventSource = (target) => new EventSource(target),
}: BroadcastStreamOptions): () => void {
  let closed = false;
  let lastId: string | null = null;
  let hadError = false;
  let catchUpRun = 0;

  const deliver = (raw: unknown) => {
    // Stream data is network input: validate before passing it on.
    const parsed = broadcastNotificationSchema.safeParse(raw);
    if (!parsed.success) {
      console.error("Ignoring invalid broadcast payload:", parsed.error);
      return;
    }
    const broadcast = parsed.data;
    if (!isNewer(broadcast.id, lastId)) return; // already shown
    lastId = broadcast.id;
    onBroadcast(broadcast);
  };

  const catchUp = async () => {
    if (lastId === null) return; // nothing seen yet, so nothing to resume from
    const run = ++catchUpRun;
    try {
      const missed = await fetchSince(lastId);
      if (closed || run !== catchUpRun) return;
      // The list is newest first and includes unpublished rows; show oldest first.
      for (const item of [...missed].reverse()) {
        if (
          item &&
          typeof item === "object" &&
          (item as { publishedAt?: unknown }).publishedAt
        ) {
          deliver(item);
        }
      }
    } catch (error) {
      console.error("Failed to catch up on missed broadcasts:", error);
    }
  };

  const source = createEventSource(url);

  source.addEventListener(BROADCAST_EVENT, (event: MessageEvent) => {
    try {
      deliver(JSON.parse(event.data as string));
    } catch (error) {
      console.error("Ignoring unreadable broadcast event:", error);
    }
  });
  source.addEventListener("error", () => {
    // EventSource retries on its own; remember to catch up once it is back.
    hadError = true;
  });
  source.addEventListener("open", () => {
    if (!hadError) return;
    hadError = false;
    void catchUp();
  });

  return () => {
    closed = true;
    source.close();
  };
}
