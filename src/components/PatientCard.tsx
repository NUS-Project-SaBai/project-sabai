import { ReactNode } from "react";
import { PatientPhoto } from "@/components/PatientPhoto";

/**
 * Stacked list of patient cards, shown on small screens (e.g mobile) in place of a table.
 * Hidden from the `md` breakpoint up.
 */
export function PatientCardList({ children }: { children: ReactNode }) {
  return <ul className="divide-y divide-border/60 md:hidden">{children}</ul>;
}

/**
 * Patient card for use inside PatientCardList: photo on the left, with the patient code,
 * name and any page-specific details or actions stacked on the right.
 * @param pictureUrl - The URL of the patient's photo.
 * @param patientCode - The patient's ID or code, e.g. a PatientCode component.
 * @param name - The patient's name.
 * @param children - Page-specific details and actions shown below the name.
 */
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
