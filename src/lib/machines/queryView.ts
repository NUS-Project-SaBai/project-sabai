/**
 * What a screen should show for a query, as one explicit state instead of
 * three loose booleans.
 *
 * - `pending`: no data yet (first load, or a disabled query with nothing).
 * - `error`: the load failed and there is nothing to show.
 * - `empty`: loaded, and there is nothing in it.
 * - `ready`: loaded with data.
 *
 * `empty` and `ready` carry `refreshError` when a background refetch failed:
 * the data on screen is the last good copy. Screens keep showing it (with a
 * quiet warning) instead of replacing it with an error, so a flaky clinic
 * connection never wipes a worklist or a half-filled form.
 */
export type QueryView<T> =
  | { status: "pending" }
  | { status: "error"; error: unknown }
  | { status: "empty"; refreshError?: unknown }
  | { status: "ready"; data: T; refreshError?: unknown };

/** The fields of a TanStack/tRPC query result that decide the view. */
export interface QueryLike<T> {
  data: T | undefined;
  isError: boolean;
  error?: unknown;
}

/**
 * Derives the view for a query. `isEmpty` decides when loaded data counts as
 * empty; by default an empty array and `null` (e.g. "no record yet") do.
 */
export function queryView<T>(
  query: QueryLike<T>,
  isEmpty: (data: T) => boolean = defaultIsEmpty,
): QueryView<T> {
  const { data, isError, error } = query;
  if (data === undefined) {
    return isError ? { status: "error", error } : { status: "pending" };
  }
  const refreshError = isError ? (error ?? true) : undefined;
  if (isEmpty(data)) {
    return refreshError === undefined
      ? { status: "empty" }
      : { status: "empty", refreshError };
  }
  return refreshError === undefined
    ? { status: "ready", data }
    : { status: "ready", data, refreshError };
}

function defaultIsEmpty(data: unknown): boolean {
  return data === null || (Array.isArray(data) && data.length === 0);
}
