import {
  httpBatchStreamLink,
  httpLink,
  isNonJsonSerializable,
  loggerLink,
  splitLink,
  type TRPCLink,
} from "@trpc/client";
import { createTRPCNext } from "@trpc/next";
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import { observable } from "@trpc/server/observable";
import type { AppRouter } from "@/server/routers/_app";
import { reportUnauthorized } from "@/lib/context/authEvents";
import { transformer } from "./transformer";

/**
 * Reports every `UNAUTHORIZED` response to the session provider, which ends
 * the session and sends the user to log in. Client-side navigation skips the
 * proxy, so without this an expired session only shows up on reload.
 */
export const unauthorizedLink: TRPCLink<AppRouter> =
  () =>
  ({ next, op }) =>
    observable((observer) =>
      next(op).subscribe({
        next: (value) => observer.next(value),
        error: (error) => {
          if (error.data?.code === "UNAUTHORIZED") reportUnauthorized();
          observer.error(error);
        },
        complete: () => observer.complete(),
      }),
    );

function getBaseUrl() {
  if (typeof window !== "undefined")
    // browser should use relative path
    return "";
  const vercelUrl = process.env.VERCEL_URL;
  if (vercelUrl)
    // reference for vercel.com
    return `https://${vercelUrl}`;
  // assume localhost
  return `http://localhost:${process.env.PORT ?? 3000}`;
}

export const trpc = createTRPCNext<AppRouter>({
  config() {
    return {
      links: [
        unauthorizedLink,
        // adds pretty logs to your console in development and logs errors in production
        loggerLink({
          enabled: (opts) =>
            process.env.NODE_ENV === "development" ||
            (opts.direction === "down" && opts.result instanceof Error),
        }),
        splitLink({
          condition: (op) => isNonJsonSerializable(op.input),
          // FormData uploads: unbatched and left unserialized.
          true: httpLink({
            url: `${getBaseUrl()}/api/trpc`,
            transformer: {
              serialize: (data) => data,
              deserialize: transformer.deserialize,
            },
          }),
          false: httpBatchStreamLink({
            url: `${getBaseUrl()}/api/trpc`,
            transformer,
          }),
        }),
      ],
      // Cached data renders immediately on navigation; mutations invalidate
      // the queries they affect.
      queryClientConfig: {
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            gcTime: 5 * 60_000,
            // Refetching every mounted query (including the full patient
            // roster) on focus or on a flapping clinic Wi-Fi causes request
            // bursts; mutations and realtime events already invalidate data.
            refetchOnWindowFocus: false,
            refetchOnReconnect: false,
            // Auth and missing-record failures will not succeed on retry.
            retry: (failureCount, error) => {
              const code = (
                error as { data?: { code?: string } } | null | undefined
              )?.data?.code;
              if (
                code === "UNAUTHORIZED" ||
                code === "FORBIDDEN" ||
                code === "NOT_FOUND"
              ) {
                return false;
              }
              return failureCount < 2;
            },
          },
        },
      },
    };
  },
  ssr: false,
  transformer,
});

export type RouterInput = inferRouterInputs<AppRouter>;
export type RouterOutput = inferRouterOutputs<AppRouter>;
