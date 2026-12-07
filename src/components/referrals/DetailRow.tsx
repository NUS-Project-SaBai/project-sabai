import { ReactNode } from "react";

/**
 * One label/value pair in a side-rail description list (`<dl>`), label above
 * value so it fits a narrow column and a phone alike.
 */
export function DetailRow({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-0.5 px-3 py-2">
      <dt className="text-xs font-semibold text-muted-foreground touch:text-sm">
        {label}
      </dt>
      <dd className="min-w-0 text-sm break-words text-foreground">
        {children}
      </dd>
    </div>
  );
}
