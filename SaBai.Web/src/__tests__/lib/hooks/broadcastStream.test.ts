import { connectBroadcastStream } from "@/lib/hooks/broadcastStream";
import type { BroadcastEventSource } from "@/lib/hooks/broadcastStream";

class FakeEventSource implements BroadcastEventSource {
  listeners: Record<string, ((event: MessageEvent) => void)[]> = {};
  closed = false;
  addEventListener(type: string, listener: (event: MessageEvent) => void) {
    (this.listeners[type] ??= []).push(listener);
  }
  close() {
    this.closed = true;
  }
  emit(type: string, data?: unknown) {
    const event = { data: JSON.stringify(data) } as MessageEvent;
    this.listeners[type]?.forEach((listener) => listener(event));
  }
}

const broadcast = (id: string, publishedAt: string | null = "2026-01-01") => ({
  id,
  title: `title ${id}`,
  body: "body",
  severity: "info" as const,
  createdBy: null,
  createdAt: "2026-01-01",
  publishedAt,
  attempts: 0,
});

function setup(missed: unknown[] = []) {
  const source = new FakeEventSource();
  const onBroadcast = vi.fn();
  const fetchSince = vi.fn().mockResolvedValue(missed);
  const close = connectBroadcastStream({
    onBroadcast,
    fetchSince,
    createEventSource: () => source,
  });
  return { source, onBroadcast, fetchSince, close };
}

describe("connectBroadcastStream", () => {
  it("delivers valid broadcasts and ignores invalid payloads", () => {
    const { source, onBroadcast } = setup();
    vi.spyOn(console, "error").mockImplementation(() => {});

    source.emit("broadcast", { nope: true });
    source.emit("broadcast", broadcast("a"));

    expect(onBroadcast).toHaveBeenCalledTimes(1);
    expect(onBroadcast.mock.calls[0][0]).toMatchObject({ id: "a" });
  });

  it("does not catch up on the first open", () => {
    const { source, fetchSince } = setup();
    source.emit("open");
    source.emit("broadcast", broadcast("a"));
    expect(fetchSince).not.toHaveBeenCalled();
  });

  it("catches up after a reconnect, oldest first, skipping unpublished and seen ones", async () => {
    const { source, onBroadcast, fetchSince } = setup([
      broadcast("d"),
      broadcast("c", null),
      broadcast("b"),
      broadcast("a"),
    ]);
    source.emit("open");
    source.emit("broadcast", broadcast("a"));

    source.emit("error");
    source.emit("open");

    await vi.waitFor(() => expect(onBroadcast).toHaveBeenCalledTimes(3));
    expect(fetchSince).toHaveBeenCalledWith("a");
    expect(onBroadcast.mock.calls.map(([b]) => b.id)).toEqual(["a", "b", "d"]);

    // a later live event older than the newest seen is a duplicate
    source.emit("broadcast", broadcast("d"));
    expect(onBroadcast).toHaveBeenCalledTimes(3);
  });

  it("closes the source and drops results that arrive after close", async () => {
    const { source, onBroadcast, close } = setup([broadcast("b")]);
    source.emit("broadcast", broadcast("a"));
    source.emit("error");
    source.emit("open");
    close();

    await Promise.resolve();
    expect(source.closed).toBe(true);
    expect(onBroadcast).toHaveBeenCalledTimes(1);
  });
});
