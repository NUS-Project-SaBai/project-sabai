import { createTRPCClient, TRPCClientError, type TRPCLink } from "@trpc/client";
import { observable } from "@trpc/server/observable";
import type { AppRouter } from "@/server/routers/_app";
import { onUnauthorized } from "@/lib/context/authEvents";
import { unauthorizedLink } from "@/utils/trpc";

function failingWith(code: string): TRPCLink<AppRouter> {
  return () => () =>
    observable((observer) => {
      observer.error(
        TRPCClientError.from({
          error: { message: code, code: -32001, data: { code } },
        }),
      );
    });
}

function client(code: string) {
  return createTRPCClient<AppRouter>({
    links: [unauthorizedLink, failingWith(code)],
  });
}

describe("unauthorizedLink", () => {
  it("reports an UNAUTHORIZED response, and still fails the request", async () => {
    const listener = vi.fn();
    const stop = onUnauthorized(listener);
    await expect(
      client("UNAUTHORIZED").patientsRouter.listWithLatestVisit.query(),
    ).rejects.toThrow();
    expect(listener).toHaveBeenCalledTimes(1);
    stop();
  });

  it("ignores other failures", async () => {
    const listener = vi.fn();
    const stop = onUnauthorized(listener);
    await expect(
      client("FORBIDDEN").patientsRouter.listWithLatestVisit.query(),
    ).rejects.toThrow();
    expect(listener).not.toHaveBeenCalled();
    stop();
  });
});
