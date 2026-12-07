import { ReactNode } from "react";
import { RefreshCw, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import { queryView, type QueryLike } from "@/lib/machines/queryView";

interface CommonProps {
  emptyMessage: string;
  loadingMessage?: string;
  /** Recovery action for the error states (initial load and refresh). */
  onRetry?: () => void;
}

/** Preferred: pass the query; the view is derived with `queryView`. */
interface QueryProps<T> extends CommonProps {
  query: QueryLike<T>;
  /** When loaded data counts as empty. Default: `[]` and `null`. */
  isEmpty?: (data: T) => boolean;
  /** What failed, for the error state, e.g. "Patients could not be loaded." */
  errorMessage?: string;
  children: (data: T) => ReactNode;
}

/** Legacy: three booleans. Prefer `query`, which keeps stale data on refresh errors. */
export interface FlagProps extends CommonProps {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  children: ReactNode;
}

type QueryStateViewProps<T> = QueryProps<T> | FlagProps;

function LoadingState({ message }: { message: string }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-3 p-3"
      data-testid="loading-spinner"
    >
      <span className="sr-only">{message}</span>
      {Array.from({ length: 5 }).map((_, index) => (
        <div key={index} className="flex items-center gap-3">
          <Skeleton className="size-10 shrink-0 rounded-full" />
          <div className="flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5" />
            <Skeleton className="h-3 w-2/5" />
          </div>
        </div>
      ))}
    </div>
  );
}

function ErrorState({
  title,
  onRetry,
}: {
  title: string;
  onRetry?: () => void;
}) {
  return (
    <Alert variant="destructive" className="flex flex-col items-start gap-3">
      <AlertTitle>{title}</AlertTitle>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          <RefreshCw aria-hidden />
          Try again
        </Button>
      )}
    </Alert>
  );
}

function EmptyState({ message }: { message: string }) {
  return (
    <p
      role="status"
      className="px-3 py-10 text-center text-sm text-muted-foreground"
    >
      {message}
    </p>
  );
}

/** Shown above data whose last background refresh failed. */
export function StaleDataNotice({ onRetry }: { onRetry?: () => void }) {
  return (
    <p
      role="status"
      className="flex flex-wrap items-center gap-x-2 gap-y-1 border-b border-warning-border bg-warning-subtle px-3 py-1.5 text-xs text-warning touch:text-sm"
    >
      <TriangleAlert aria-hidden className="size-3.5 shrink-0" />
      Couldn&apos;t refresh. Showing the last loaded data.
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="font-semibold underline hover:no-underline"
        >
          Retry
        </button>
      ) : null}
    </p>
  );
}

/**
 * The shared pending, error, empty and loaded states for a query.
 *
 * With `query`, the states come from `queryView`: a failed background
 * refresh keeps the loaded data on screen with a notice instead of replacing
 * it with an error.
 */
export default function QueryStateView<T>(props: QueryStateViewProps<T>) {
  if ("query" in props) {
    const {
      query,
      isEmpty,
      emptyMessage,
      loadingMessage = "Loading…",
      errorMessage = "Couldn't load this. Check the connection and try again.",
      onRetry,
      children,
    } = props;
    const view = queryView(query, isEmpty);
    switch (view.status) {
      case "pending":
        return <LoadingState message={loadingMessage} />;
      case "error":
        return <ErrorState title={errorMessage} onRetry={onRetry} />;
      case "empty":
        return (
          <>
            {view.refreshError !== undefined ? (
              <StaleDataNotice onRetry={onRetry} />
            ) : null}
            <EmptyState message={emptyMessage} />
          </>
        );
      case "ready":
        return (
          <>
            {view.refreshError !== undefined ? (
              <StaleDataNotice onRetry={onRetry} />
            ) : null}
            {children(view.data)}
          </>
        );
    }
  }

  const {
    isLoading,
    isError,
    isEmpty,
    emptyMessage,
    // Legacy default, kept until every caller passes `query`.
    loadingMessage = "Loading patients…",
    onRetry,
    children,
  } = props;
  if (isError) {
    return <ErrorState title="An error has occurred!" onRetry={onRetry} />;
  }
  if (isLoading) return <LoadingState message={loadingMessage} />;
  if (isEmpty) return <EmptyState message={emptyMessage} />;
  return <>{children}</>;
}
