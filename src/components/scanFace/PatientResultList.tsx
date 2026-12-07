import type { ReactNode } from "react";
import Link from "next/link";
import { Check, Plus, Search } from "lucide-react";
import { cn } from "cn";
import { PatientCode } from "@/components/PatientCode";
import { PatientPhoto } from "@/components/PatientPhoto";
import { AllergyFlag } from "@/components/patient/AllergyFlag";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { calculateAge, genderInitial } from "@/lib/utils/patient";
import { formatShortVisitDate, isRecentVisit } from "@/lib/utils/visit";
import { paths } from "@/utils/paths";

/** What a result row shows; fields a source lacks are left out. */
export interface ResultPatient {
  id: number;
  name: string;
  patientImageUrl: string | null;
  dateOfBirth?: Date | string | null;
  gender?: string | null;
  drugAllergy?: string | null;
  identificationNumber?: string | null;
  villageCode?: string | null;
  villageColorHex?: string | null;
  lastVisitDate?: Date | string | null;
}

/** A search field with a magnifier, sized for thumbs on phones. */
export function PatientSearchBox({
  value,
  onChange,
  placeholder,
  label,
}: {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  label: string;
}) {
  return (
    <div className="relative">
      <Search
        aria-hidden
        className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
      />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape") onChange("");
        }}
        placeholder={placeholder}
        aria-label={label}
        autoComplete="off"
        className="pl-8"
      />
    </div>
  );
}

/** A quiet one-line state (empty, loading, error) inside a flush panel. */
export function ResultMessage({
  children,
  tone = "muted",
}: {
  children: ReactNode;
  tone?: "muted" | "error";
}) {
  return (
    <p
      className={cn(
        "px-3 py-6 text-center text-xs touch:text-sm",
        tone === "error" ? "text-destructive" : "text-muted-foreground",
      )}
    >
      {children}
    </p>
  );
}

function LastVisit({ date }: { date: Date | string }) {
  if (isRecentVisit(date)) {
    return (
      <span className="font-semibold text-warning">
        Visit started {formatShortVisitDate(date)}
      </span>
    );
  }
  return <span>Last visit {formatShortVisitDate(date)}</span>;
}

/**
 * One patient on a line: photo, name (a link to their record), allergy tag,
 * then ID, age and sex, ID number and last visit, with one action on the right.
 */
export function PatientResultRow({
  patient,
  action,
}: {
  patient: ResultPatient;
  action: ReactNode;
}) {
  const details: ReactNode[] = [
    <PatientCode
      key="id"
      id={patient.id}
      villageCode={patient.villageCode ?? null}
      villageColorHex={patient.villageColorHex ?? null}
      className="text-foreground"
    />,
  ];
  if (patient.dateOfBirth) {
    details.push(
      <span key="age" className="whitespace-nowrap">
        {calculateAge(new Date(patient.dateOfBirth))} y
        {patient.gender ? ` ${genderInitial(patient.gender)}` : null}
      </span>,
    );
  }
  if (patient.identificationNumber) {
    details.push(
      <span key="nric" className="truncate">
        {patient.identificationNumber}
      </span>,
    );
  }
  if (patient.lastVisitDate) {
    details.push(<LastVisit key="visit" date={patient.lastVisitDate} />);
  }

  return (
    <li className="flex items-center gap-3 px-3 py-2">
      <PatientPhoto
        pictureUrl={patient.patientImageUrl}
        size={48}
        zoomable
        name={patient.name}
      />
      <div className="min-w-0 flex-1">
        <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5">
          <Link
            href={paths.patientDetail(patient.id)}
            className="min-w-0 truncate text-sm font-semibold hover:text-primary hover:underline touch:text-base"
          >
            {patient.name}
          </Link>
          <AllergyFlag allergy={patient.drugAllergy} className="max-w-full" />
        </p>
        <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-xs text-muted-foreground tabular-nums touch:text-sm">
          {details.map((detail, index) => (
            <span key={index} className="contents">
              {index > 0 ? <span aria-hidden>·</span> : null}
              {detail}
            </span>
          ))}
        </p>
      </div>
      <div className="shrink-0">{action}</div>
    </li>
  );
}

/** The single "Start Visit" action for a result row. */
export function StartVisitButton({
  patient,
  onStart,
  disabled,
  starting,
  started,
}: {
  patient: { name: string };
  onStart: () => void;
  disabled: boolean;
  starting: boolean;
  started: boolean;
}) {
  if (started) {
    return (
      <span className="inline-flex items-center gap-1 px-2 text-xs font-semibold text-success touch:text-sm">
        <Check aria-hidden className="size-4" />
        Visit started
      </span>
    );
  }
  return (
    <Button disabled={disabled} onClick={onStart}>
      <Plus aria-hidden />
      {starting ? "Starting…" : "Start Visit"}{" "}
      <span className="sr-only">for {patient.name}</span>
    </Button>
  );
}
