import { getQueryKey } from "@trpc/react-query";
import { act } from "@testing-library/react";
import BroadcastListener from "@/components/BroadcastListener";
import { showBroadcastToast } from "@/components/BroadcastToast";
import { useSession } from "@/lib/context/SessionContext";
import { useBroadcastListener } from "@/lib/hooks/useBroadcastListener";
import type { BroadcastNotification } from "@/lib/validation/broadcasts";
import { renderWithTrpc, testTrpc } from "@/__tests__/utils/trpc-harness";

vi.mock("@/lib/context/SessionContext", () => ({ useSession: vi.fn() }));
vi.mock("@/lib/hooks/useBroadcastListener", () => ({
  useBroadcastListener: vi.fn(),
}));
vi.mock("@/components/BroadcastToast", () => ({ showBroadcastToast: vi.fn() }));

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const mockUseSession = useSession as any;
const listKey = getQueryKey(testTrpc.broadcastsRouter.list, undefined, "query");

const BROADCAST: BroadcastNotification = {
  id: 4,
  title: "Low stock",
  body: "Paracetamol is running low",
  severity: "warning",
  createdBy: null,
  createdAt: new Date("2026-12-01T09:00:00Z"),
  publishedAt: null,
  attempts: 0,
  senderName: "Alice",
};

const OLDER: BroadcastNotification = {
  ...BROADCAST,
  id: 3,
  title: "Welcome",
  severity: "info",
  createdAt: new Date("2026-11-30T09:00:00Z"),
};

function onBroadcast() {
  return vi.mocked(useBroadcastListener).mock.calls[0][0].onBroadcast;
}

describe("BroadcastListener", () => {
  it("listens with the signed-in user's token", () => {
    mockUseSession.mockReturnValue({ session: { access_token: "token-1" } });

    renderWithTrpc(<BroadcastListener />, { handlers: () => undefined });

    expect(useBroadcastListener).toHaveBeenCalledWith(
      expect.objectContaining({ accessToken: "token-1" }),
    );
  });

  it("toasts each broadcast and writes it into the cached history", () => {
    mockUseSession.mockReturnValue({ session: { access_token: "token-1" } });
    const { queryClient, requests } = renderWithTrpc(<BroadcastListener />, {
      handlers: () => undefined,
    });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    queryClient.setQueryData(listKey, [OLDER]);

    act(() => onBroadcast()(BROADCAST));

    expect(showBroadcastToast).toHaveBeenCalledWith(BROADCAST);
    expect(queryClient.getQueryData(listKey)).toEqual([BROADCAST, OLDER]);
    expect(invalidate).not.toHaveBeenCalled();
    expect(requests).toEqual([]);
  });

  it("does not duplicate a broadcast already in the cached history", () => {
    mockUseSession.mockReturnValue({ session: { access_token: "token-1" } });
    const { queryClient } = renderWithTrpc(<BroadcastListener />, {
      handlers: () => undefined,
    });
    queryClient.setQueryData(listKey, [BROADCAST, OLDER]);

    act(() => onBroadcast()(BROADCAST));

    expect(queryClient.getQueryData(listKey)).toEqual([BROADCAST, OLDER]);
  });

  it("falls back to invalidating when the history is not cached", () => {
    mockUseSession.mockReturnValue({ session: { access_token: "token-1" } });
    const { queryClient } = renderWithTrpc(<BroadcastListener />, {
      handlers: () => undefined,
    });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    act(() => onBroadcast()(BROADCAST));

    expect(showBroadcastToast).toHaveBeenCalledWith(BROADCAST);
    expect(invalidate).toHaveBeenCalled();
    expect(queryClient.getQueryData(listKey)).toBeUndefined();
  });

  it("does not listen while signed out", () => {
    mockUseSession.mockReturnValue({ session: null });

    renderWithTrpc(<BroadcastListener />, { handlers: () => undefined });

    expect(useBroadcastListener).toHaveBeenCalledWith(
      expect.objectContaining({ accessToken: null }),
    );
  });

  it("backfills the history each time the channel (re)subscribes", () => {
    mockUseSession.mockReturnValue({ session: { access_token: "token-1" } });
    const { queryClient } = renderWithTrpc(<BroadcastListener />, {
      handlers: () => undefined,
    });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    act(() =>
      vi.mocked(useBroadcastListener).mock.lastCall?.[0].onSubscribed?.(),
    );

    expect(invalidate).toHaveBeenCalledTimes(1);
  });
});
