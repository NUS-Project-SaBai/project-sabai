import { ReactNode } from "react";
import LoadingSpinner from "@/components/LoadingSpinner";

interface QueryStateViewProps {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  emptyMessage: string;
  children: ReactNode;
  loadingMessage?: string;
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
  loadingMessage = "Loading patients...",
}: QueryStateViewProps) {
  if (isError) {
    return <h1 className="text-red-500">An error has occurred!</h1>;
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
