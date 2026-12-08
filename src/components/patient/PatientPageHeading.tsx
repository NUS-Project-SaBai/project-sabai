import type { ReactNode } from "react";
import { PatientPhoto } from "@/components/PatientPhoto";

type PatientPageHeadingProps = {
  pictureUrl: string | null;
  /** Patient name used for the photo alt text. */
  patientName: string;
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
  /**
   * `station` matches vitals/consults/dental/vision page titles.
   * `record` matches the patient detail overview.
   */
  size?: "station" | "record";
};

/**
 * Shared page heading with the patient's photo beside the title. Use on every
 * patient screen so staff can confirm who they are charting.
 */
export function PatientPageHeading({
  pictureUrl,
  patientName,
  title,
  subtitle,
  actions,
  size = "station",
}: PatientPageHeadingProps) {
  const isStation = size === "station";

  return (
    <div
      className={`flex flex-wrap items-center gap-4 ${isStation ? "mb-8" : "mb-6"}`}
    >
      <PatientPhoto
        pictureUrl={pictureUrl}
        alt={patientName}
        height={64}
        width={64}
        className="h-16 w-16 max-w-none shrink-0 rounded-lg border border-slate-200 object-cover"
      />
      <div className="min-w-0 flex-1">
        <h1
          className={
            isStation
              ? "text-3xl font-bold text-slate-900"
              : "text-2xl font-semibold text-slate-900"
          }
        >
          {title}
        </h1>
        {subtitle}
      </div>
      {actions}
    </div>
  );
}
