import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TRPCClientError, type TRPCLink } from "@trpc/client";
import { createTRPCReact } from "@trpc/react-query";
import { observable } from "@trpc/server/observable";
import { render } from "@testing-library/react";
import type { ReactElement } from "react";
import type { AppRouter } from "@/server/routers/_app";

/**
 * The application and this harness share tRPC's module-level React context, so
 * a Provider here wires real `trpc.*` hooks from `@/utils/trpc` too. Tests do
 * not need to mock the tRPC module.
 */
export const testTrpc = createTRPCReact<AppRouter>();

export type TrpcRequest = {
  path: string;
  input: unknown;
};

export type TrpcHandler = (path: string, input: unknown) => unknown;

/**
 * Renders `ui` against a real tRPC client whose terminating link answers each
 * operation with `handlers`. The returned `requests` records every operation in
 * order (use it to assert refetches), and each render gets a fresh QueryClient
 * so cache state cannot leak between tests.
 *
 * @example
 * ```tsx
 * const { requests } = renderWithTrpc(<OrdersPage />, {
 *   handlers: (path) => (path === "ordersRouter.listPending" ? visits : undefined),
 * });
 * ```
 */
export function renderWithTrpc(
  ui: ReactElement,
  { handlers }: { handlers: TrpcHandler },
) {
  const requests: TrpcRequest[] = [];

  const link: TRPCLink<AppRouter> =
    () =>
    ({ op }) =>
      observable((observer) => {
        requests.push({ path: op.path, input: op.input });
        let active = true;

        Promise.resolve()
          .then(() => handlers(op.path, op.input))
          .then(
            (data) => {
              if (!active) return;
              observer.next({ result: { data } });
              observer.complete();
            },
            (error) => {
              if (!active) return;
              observer.error(TRPCClientError.from(error));
            },
          );

        return () => {
          active = false;
        };
      });

  const client = testTrpc.createClient({ links: [link] });
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity },
      mutations: { retry: false },
    },
  });

  const view = render(
    <QueryClientProvider client={queryClient}>
      <testTrpc.Provider client={client} queryClient={queryClient}>
        {ui}
      </testTrpc.Provider>
    </QueryClientProvider>,
  );

  return { ...view, requests, queryClient };
}
