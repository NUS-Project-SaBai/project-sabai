import { ReactNode } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";
import { Button } from "@/components/interactive/Button/Button";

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
      <div className="flex flex-col items-start gap-3">
        <p role="alert" className="text-red-500">
          An error has occurred!
        </p>
        {onRetry && (
          <Button
            onClick={onRetry}
            title="Try again"
            colour="emerald"
            variant="outline"
            size="small"
          />
        )}
      </div>
    );
  }

  if (isLoading) {
    return <LoadingSpinner message={loadingMessage} className="p-12" />;
  }

  if (isEmpty) {
    return (
      <div className="p-12 text-center text-slate-500">{emptyMessage}</div>
    );
  }

  return <>{children}</>;
}
