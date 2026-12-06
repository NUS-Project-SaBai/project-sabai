import { ReactNode } from "react";
import { PatientPhoto } from "@/components/PatientPhoto";

/** Stacked patient cards shown in place of a table below `md`. */
export function PatientCardList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-border/60 md:hidden">{children}</ul>;
}

/** A PatientCardList item; `children` (details, actions) go below the name. */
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
    <li className="flex items-center gap-3 p-3">
      <PatientPhoto pictureUrl={pictureUrl} />
      <div className="flex min-w-0 flex-1 flex-col items-start gap-1.5">
        <div className="text-xs font-medium text-muted-foreground">
          {patientCode}
        </div>
        <div className="break-words text-sm font-medium text-foreground">
          {name}
        </div>
        {children}
      </div>
    </li>
  );
}
