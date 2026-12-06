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
      className={clsx("text-center text-sm text-muted-foreground", className)}
      data-testid="loading-spinner"
    >
      <Spinner
        aria-hidden="true"
        className="mx-auto mb-2 size-6 text-muted-foreground motion-reduce:animate-none"
      />
      {message}
    </div>
  );
}
