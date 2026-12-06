import { useMemo } from "react";
import Link from "next/link";
import { createColumnHelper } from "@tanstack/react-table";
import { ChevronRight } from "lucide-react";
import { cn } from "cn";
import { PatientCode } from "@/components/PatientCode";
import { PatientPhoto } from "@/components/PatientPhoto";
import { AllergyFlag } from "@/components/patient/AllergyFlag";
import { patientCards } from "@/components/patient/PatientBanner";
import DataTable from "@/components/data-table/DataTable";
import {
  calculateAge,
  formatPatientCode,
  genderInitial,
} from "@/lib/utils/patient";
import {
  formatElapsed,
  formatShortVisitDate,
  isRecentVisit,
} from "@/lib/utils/visit";
import type { PatientsRouterListWithLatestVisitItem } from "@/utils/trpc-types";

type Patient = PatientsRouterListWithLatestVisitItem;

const columnHelper = createColumnHelper<Patient>();

function LastVisit({ date }: { date: Date | string | null }) {
  if (!date) return <span className="text-muted-foreground">No visit</span>;
  return (
    <span className="whitespace-nowrap tabular-nums">
      {formatShortVisitDate(date)}
      {isRecentVisit(date) ? (
        <span
          className="text-muted-foreground"
          title={`Arrived ${formatElapsed(date)} ago`}
        >
          {" "}
          · {formatElapsed(date)}
        </span>
      ) : null}
    </span>
  );
}

function Cards({ patient }: { patient: Patient }) {
  const cards = patientCards(patient);
  if (cards.length === 0)
    return <span className="text-muted-foreground">–</span>;
  return <span className="whitespace-nowrap">{cards.join(", ")}</span>;
}

const columns = [
  columnHelper.accessor((patient) => patient.name, {
    id: "patient",
    header: "Patient",
    cell: ({ row }) => (
      <span className="flex min-w-0 items-center gap-2.5">
        <PatientPhoto pictureUrl={row.original.patientImageUrl} size={32} />
        <span className="min-w-0 truncate font-semibold">
          {row.original.name}
        </span>{" "}
        <AllergyFlag
          allergy={row.original.drugAllergy}
          className="max-w-[45%] shrink-0 lg:hidden"
        />
      </span>
    ),
  }),
  columnHelper.accessor(
    (patient) => formatPatientCode(patient.villageCode, patient.id),
    {
      id: "id",
      header: "ID",
      cell: ({ row }) => (
        <PatientCode
          villageCode={row.original.villageCode}
          villageColorHex={row.original.villageColorHex}
          id={row.original.id}
          className="text-xs"
        />
      ),
    },
  ),
  columnHelper.accessor((patient) => new Date(patient.dateOfBirth).getTime(), {
    id: "age",
    header: "Age / sex",
    // Older first when ascending would read backwards; youngest first.
    sortDescFirst: false,
    cell: ({ row }) => (
      <span className="whitespace-nowrap">
        {calculateAge(row.original.dateOfBirth)} y{" "}
        <span className="text-muted-foreground">
          {genderInitial(row.original.gender)}
        </span>
      </span>
    ),
  }),
  columnHelper.accessor("drugAllergy", {
    id: "allergy",
    header: "Allergies",
    enableSorting: false,
    meta: { className: "max-lg:hidden" },
    cell: ({ getValue }) => <AllergyFlag allergy={getValue()} />,
  }),
  columnHelper.display({
    id: "cards",
    header: "Cards",
    meta: { className: "max-xl:hidden" },
    cell: ({ row }) => <Cards patient={row.original} />,
  }),
  columnHelper.accessor(
    (patient) =>
      patient.lastVisitDate ? new Date(patient.lastVisitDate).getTime() : 0,
    {
      id: "lastVisit",
      header: "Last visit",
      cell: ({ row }) => <LastVisit date={row.original.lastVisitDate} />,
    },
  ),
];

export interface PatientRosterListProps {
  patients: Patient[];
  emptyMessage: string;
  /** Where a row opens: the record, or a station's form. */
  getRowHref: (patient: Patient) => string;
  /** Screen-reader prefix for each row link, e.g. "Open vitals:". */
  rowLinkLabel: string;
}

/**
 * Patients as a dense table (laptops) or one-line cards (phones). Each row is
 * one link, with the drug allergy flagged in red.
 */
export default function PatientRosterList({
  patients,
  emptyMessage,
  getRowHref,
  rowLinkLabel,
}: PatientRosterListProps) {
  const mobileCard = useMemo(
    () =>
      function PatientRow(patient: Patient) {
        return (
          <li className="relative flex items-center gap-3 px-3 py-2 hover:bg-accent/60 has-[a:focus-visible]:bg-accent">
            <PatientPhoto pictureUrl={patient.patientImageUrl} size={40} />
            <div className="min-w-0 flex-1">
              <p className="flex min-w-0 items-center gap-1.5">
                <Link
                  href={getRowHref(patient)}
                  className={cn(
                    "min-w-0 shrink truncate text-base font-semibold",
                    "after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring",
                  )}
                >
                  <span className="sr-only">{rowLinkLabel}</span> {patient.name}
                </Link>{" "}
                <AllergyFlag
                  allergy={patient.drugAllergy}
                  className="max-w-[50%] shrink-0"
                />
              </p>
              <p className="flex flex-wrap items-center gap-x-2 text-[0.8125rem] text-muted-foreground">
                <PatientCode
                  villageCode={patient.villageCode}
                  villageColorHex={patient.villageColorHex}
                  id={patient.id}
                />
                <span>
                  {calculateAge(patient.dateOfBirth)} y{" "}
                  {genderInitial(patient.gender)}
                </span>
                {patient.lastVisitDate ? (
                  <LastVisit date={patient.lastVisitDate} />
                ) : null}
              </p>
            </div>
            <ChevronRight
              aria-hidden
              className="size-4 shrink-0 text-muted-foreground"
            />
          </li>
        );
      },
    [getRowHref, rowLinkLabel],
  );

  return (
    <DataTable
      columns={columns}
      data={patients}
      getRowId={(patient) => String(patient.id)}
      emptyMessage={emptyMessage}
      mobileCard={mobileCard}
      mobileListLabel="Patients"
      getRowHref={getRowHref}
      rowLinkLabel={rowLinkLabel}
    />
  );
}
