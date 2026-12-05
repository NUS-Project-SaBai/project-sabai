import clsx from "clsx";
import { Spinner } from "@/components/ui/spinner";

/**
 * A loading spinner component with animated SVG and customizable message.
 *
 * @param {string} message - The text message to display below the spinner
 * @param {string} className - The className of the LoadingSpinner
 *
 * @example
 * ```tsx
 * <LoadingSpinner message="Loading patient data..." className="p-12"/>
 * ```
 */
export default function LoadingSpinner({
  message,
  className,
}: {
  message: string;
  className?: string;
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className={clsx("text-center text-slate-500", className)}
      data-testid="loading-spinner"
    >
      <Spinner
        aria-hidden="true"
        className="mx-auto mb-4 size-8 text-slate-400 motion-reduce:animate-none"
      />
      {message}
    </div>
  );
}
