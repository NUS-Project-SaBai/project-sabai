import { ReactNode } from "react";
import { PatientPhoto } from "@/components/PatientPhoto";

/** Stacked patient cards shown in place of a table below `md`. */
export function PatientCardList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-border/60 md:hidden">{children}</ul>;
}

/** A PatientCardList item: photo, name and code, then `children` (details, actions). */
export function PatientCard({
  pictureUrl,
  patientCode,
  name,
  children,
}: {
  pictureUrl: string | null;
  patientCode: ReactNode;
  name: string;
  children?: ReactNode;
}) {
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <PatientPhoto pictureUrl={pictureUrl} size={48} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1">
        <div className="flex w-full items-baseline justify-between gap-2">
          <span className="min-w-0 truncate text-sm font-medium text-foreground">
            {name}
          </span>
          <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
            {patientCode}
          </span>
        </div>
        {children}
      </div>
    </li>
  );
}
