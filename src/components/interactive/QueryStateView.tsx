import { ReactNode } from "react";
import { Button } from "@/components/interactive/Button/Button";
import { Alert, AlertTitle } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";

interface QueryStateViewProps {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  emptyMessage: string;
  children: ReactNode;
  loadingMessage?: string;
  /** Optional recovery action shown alongside the error state. */
  onRetry?: () => void;
}

/**
 * Renders the shared error, loading and empty states for a query, falling
 * through to its children once data is available.
 */
export default function QueryStateView({
  isLoading,
  isError,
  isEmpty,
  emptyMessage,
  children,
  loadingMessage = "Loading patients…",
  onRetry,
}: QueryStateViewProps) {
  if (isError) {
    return (
      <Alert variant="destructive" className="flex flex-col items-start gap-3">
        <AlertTitle>An error has occurred!</AlertTitle>
        {onRetry && (
          <Button
            onClick={onRetry}
            title="Try again"
            colour="emerald"
            variant="outline"
            size="small"
          />
        )}
      </Alert>
    );
  }

  if (isLoading) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="space-y-3 p-3"
        data-testid="loading-spinner"
      >
        <span className="sr-only">{loadingMessage}</span>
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

  if (isEmpty) {
    return (
      <p
        role="status"
        className="px-3 py-10 text-center text-sm text-muted-foreground"
      >
        {emptyMessage}
      </p>
    );
  }

  return <>{children}</>;
}
