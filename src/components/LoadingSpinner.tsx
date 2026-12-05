import clsx from "clsx";
import { Spinner } from "@/components/ui/spinner";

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
