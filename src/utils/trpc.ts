import {
  httpBatchStreamLink,
  httpLink,
  isNonJsonSerializable,
  loggerLink,
  splitLink,
} from "@trpc/client";
import { createTRPCNext } from "@trpc/next";
import type { inferRouterInputs, inferRouterOutputs } from "@trpc/server";
import type { AppRouter } from "@/server/routers/_app";
import { transformer } from "./transformer";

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

/**
 * A set of strongly-typed React hooks from your `AppRouter` type signature with `createReactQueryHooks`.
 * @see https://trpc.io/docs/v11/react#3-create-trpc-hooks
 */
export const trpc = createTRPCNext<AppRouter>({
  config() {
    /**
     * If you want to use SSR, you need to use the server's full URL
     * @see https://trpc.io/docs/v11/ssr
     */
    return {
      /**
       * @see https://trpc.io/docs/v11/client/links
       */
      links: [
        // adds pretty logs to your console in development and logs errors in production
        loggerLink({
          enabled: (opts) =>
            process.env.NODE_ENV === "development" ||
            (opts.direction === "down" && opts.result instanceof Error),
        }),
        splitLink({
          condition: (op) => isNonJsonSerializable(op.input),
          // File/FormData uploads — single request, no serialization
          true: httpLink({
            url: `${getBaseUrl()}/api/trpc`,
            transformer: {
              serialize: (data) => data, // leave FormData untouched
              deserialize: transformer.deserialize,
            },
          }),
          // Normal JSON queries/mutations — batched as before
          false: httpBatchStreamLink({
            url: `${getBaseUrl()}/api/trpc`,
            transformer,
          }),
        }),
      ],
      /**
       * Keep recently loaded data warm so navigating between pages renders
       * immediately from cache instead of refetching everything from scratch.
       * Mutations explicitly invalidate the queries they affect.
       *
       * @see https://tanstack.com/query/v5/docs/reference/QueryClient
       */
      queryClientConfig: {
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            gcTime: 5 * 60_000,
            // Refetching all mounted queries whenever the tab regains focus
            // (including the full patient roster) causes avoidable request
            // bursts; mutations and realtime events already invalidate data.
            refetchOnWindowFocus: false,
            // A flapping clinic Wi-Fi shouldn't refetch every active query,
            // and auth/permission failures must not spin through retries.
            refetchOnReconnect: false,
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
  /**
   * @see https://trpc.io/docs/v11/ssr
   */
  ssr: false,
  /**
   * @see https://trpc.io/docs/v11/data-transformers
   */
  transformer,
});

export type RouterInput = inferRouterInputs<AppRouter>;
export type RouterOutput = inferRouterOutputs<AppRouter>;
