import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PageHeader from "@/components/PageHeader";
import PageTitle from "@/components/PageTitle";
import PatientRosterList, {
  type PatientRosterColumn,
} from "@/components/patient/PatientRosterList";
import { PatientPhoto } from "@/components/PatientPhoto";
import { calculateAge, formatPatientId } from "@/lib/utils/patient";
import { paths } from "@/utils/paths";
import { IoEyeOutline } from "react-icons/io5";
import Link from "next/link";
import type { ReactNode } from "react";
import type {
  PatientsRouterListWithLatestVisitItem,
  PatientsRouterListWithLatestVisitOutput,
} from "@/utils/trpc-types";

function sortPatientsById(patients: PatientsRouterListWithLatestVisitOutput) {
  return [...patients].sort((a, b) => a.id - b.id);
}

function ViewPatientLink({ patientId }: { patientId: number }) {
  return (
    <Link
      href={paths.patientDetail(patientId)}
      className="inline-flex items-center justify-center gap-2 whitespace-normal rounded-lg bg-gray-600 px-2 py-2 text-center text-xs text-white transition hover:bg-gray-800 sm:px-3 sm:text-sm"
    >
      <IoEyeOutline />
      View
    </Link>
  );
}

const BADGE_STYLES = {
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  green: "bg-emerald-50 text-emerald-700 border-emerald-200",
  orange: "bg-amber-50 text-amber-700 border-amber-200",
};

function PatientBadges({
  patient,
}: {
  patient: Pick<
    PatientsRouterListWithLatestVisitItem,
    "hasPoorCard" | "hasBS2Card" | "hasSabaiCard"
  >;
}) {
  const badges = [
    { label: "Poor", active: patient.hasPoorCard, color: "orange" },
    { label: "BS2", active: patient.hasBS2Card, color: "blue" },
    { label: "Sabai", active: patient.hasSabaiCard, color: "green" },
  ] as const;

  return (
    <div className="flex gap-2">
      {badges
        .filter((badge) => badge.active)
        .map((badge) => (
          <span
            key={badge.label}
            className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${BADGE_STYLES[badge.color]}`}
          >
            {badge.label}
          </span>
        ))}
    </div>
  );
}

const identityColumn: PatientRosterColumn = {
  header: "ID / Photo",
  renderCell: (patient) => (
    <div className="flex flex-col items-center gap-2">
      <span className="text-sm font-medium text-slate-900 tabular-nums">
        {formatPatientId(patient.id) || "No ID"}
      </span>
      <PatientPhoto pictureUrl={patient.patientImageUrl} />
    </div>
  ),
};

function PatientAge({
  patient,
}: {
  patient: PatientsRouterListWithLatestVisitItem;
}) {
  return (
    <span className="text-sm text-slate-700 capitalize tabular-nums">
      {patient.gender} • {calculateAge(new Date(patient.dateOfBirth))} yrs
    </span>
  );
}

const extraColumns: PatientRosterColumn[] = [
  {
    header: "Basic Info",
    renderCell: (patient) => (
      <div className="flex flex-col gap-1">
        <PatientAge patient={patient} />
        <span className="text-xs text-slate-500">
          {patient.contactNo || "-"}
        </span>
      </div>
    ),
  },
  {
    header: "Status Flags",
    renderCell: (patient) => <PatientBadges patient={patient} />,
  },
  {
    header: "Allergies",
    renderCell: (patient) => (
      <div className="text-sm text-slate-700 max-w-xs truncate">
        {patient.drugAllergy}
      </div>
    ),
  },
];

function renderCardExtras(patient: PatientsRouterListWithLatestVisitItem) {
  return (
    <>
      <PatientAge patient={patient} />
      <span className="text-xs text-slate-500">{patient.contactNo || "-"}</span>
      <PatientBadges patient={patient} />
      {patient.drugAllergy && (
        <span className="text-sm text-slate-700">
          Allergies: {patient.drugAllergy}
        </span>
      )}
    </>
  );
}

function PatientsBasePage() {
  return (
    <div className="min-h-dvh flex-1 p-4 sm:p-6 lg:p-8">
      <PageTitle title="Patients" />
      <PageHeader
        breadcrumbs={[
          { label: "Home", href: paths.home() },
          { label: "Patients" },
        ]}
        title="Patients"
        description="Manage patient records and medical information."
      />
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <PatientRosterList
          emptyMessage="No patients found. Seed the database or add a new record."
          transform={sortPatientsById}
          action={(patient) => <ViewPatientLink patientId={patient.id} />}
          identityColumn={identityColumn}
          extraColumns={extraColumns}
          renderCardExtras={renderCardExtras}
        />
      </div>
    </div>
  );
}

PatientsBasePage.getLayout = (page: ReactNode) =>
  withDefaultLayout(<PatientTopMenuLayout>{page}</PatientTopMenuLayout>);

export default PatientsBasePage;
