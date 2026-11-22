import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import { trpc } from "@/utils/trpc";
import { PatientPhoto } from "@/components/PatientPhoto";
import { PatientCard, PatientCardList } from "@/components/PatientCard";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import Breadcrumbs from "@/components/Breadcrumbs";
import LoadingSpinner from "@/components/LoadingSpinner";
import { ReactNode } from "react";
import TableHeader from "@/components/TableHeader";
import TableRow from "@/components/TableRow";
import TableCell from "@/components/TableCell";
import { formatPatientId } from "@/lib/utils/patient";
import { paths } from "@/utils/paths";
import { IoEyeOutline } from "react-icons/io5";
import Link from "next/link";
import type { PatientsRouterListWithLatestVisitOutput } from "@/utils/trpc-types";

function selectPatientsForTable(
  patients: PatientsRouterListWithLatestVisitOutput,
) {
  return [...patients].sort((a, b) => a.id - b.id);
}

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen flex-1 p-8">
      <div className="w-full mx-auto">
        <Breadcrumbs
          items={[{ label: "Home", href: "/" }, { label: "Patients" }]}
        />

        {/* Header */}
        <div className="flex justify-between items-center mb-8">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Patients</h1>
            <p className="mt-2 text-slate-600">
              Manage patient records and medical information.
            </p>
          </div>
          {/* Placeholder for future "Add Patient" button */}
        </div>
        <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
          {children}
        </div>
      </div>
    </div>
  );
}

function PatientsBasePage() {
  const {
    data: patients,
    isLoading,
    isError,
  } = trpc.patientsRouter.listWithLatestVisit.useQuery(undefined, {
    select: selectPatientsForTable,
  });

  function renderContent() {
    if (isError) {
      return <h1 className="text-red-500">An error has occurred!</h1>;
    }

    if (isLoading) {
      return <LoadingSpinner message="Loading patients..." className="p-12" />;
    }

    if (!patients || patients.length === 0) {
      return (
        <div className="p-12 text-center text-slate-500">
          No patients found. Seed the database or add a new record.
        </div>
      );
    }

    return (
      <>
        {/* Mobile screens: stacked cards */}
        <PatientCardList>
          {patients.map((patient) => (
            <PatientCard
              key={patient.id}
              pictureUrl={patient.patientImageUrl}
              patientCode={formatPatientId(patient.id) || "No ID"}
              name={patient.name}
            >
              <span className="text-sm text-slate-700 capitalize">
                {patient.gender} • {calculateAge(new Date(patient.dateOfBirth))}{" "}
                yrs
              </span>
              <span className="text-xs text-slate-500">
                {patient.contactNo || "-"}
              </span>
              <PatientBadges patient={patient} />
              {patient.drugAllergy && (
                <span className="text-sm text-slate-700">
                  Allergies: {patient.drugAllergy}
                </span>
              )}
              <ViewPatientLink patientId={patient.id} />
            </PatientCard>
          ))}
        </PatientCardList>

        {/* Tablet and desktop screens: full table */}
        <div className="hidden overflow-x-auto md:block">
          <table className="min-w-full divide-y divide-slate-200">
            <TableHeader
              headers={[
                "ID / Photo",
                "Name",
                "Basic Info",
                "Status Flags",
                "Allergies",
                "Actions",
              ]}
            />
            <tbody className="bg-white divide-y divide-slate-200">
              {patients.map((patient) => (
                <TableRow key={patient.id}>
                  <TableCell>
                    <div className="flex flex-col items-center gap-2">
                      <span className="text-sm font-medium text-slate-900">
                        {formatPatientId(patient.id) || "No ID"}
                      </span>
                      <PatientPhoto
                        pictureUrl={patient.patientImageUrl}
                        className="rounded-lg border border-slate-200"
                      />
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium text-slate-900">
                        {patient.name}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-col gap-1">
                      <span className="text-sm text-slate-700 capitalize">
                        {patient.gender} •{" "}
                        {calculateAge(new Date(patient.dateOfBirth))} yrs
                      </span>
                      <span className="text-xs text-slate-500">
                        {patient.contactNo || "-"}
                      </span>
                    </div>
                  </TableCell>
                  <TableCell>
                    <PatientBadges patient={patient} />
                  </TableCell>
                  <TableCell>
                    <div className="text-sm text-slate-700 max-w-xs truncate">
                      {patient.drugAllergy}
                    </div>
                  </TableCell>
                  <TableCell>
                    <ViewPatientLink patientId={patient.id} />
                  </TableCell>
                </TableRow>
              ))}
            </tbody>
          </table>
        </div>
      </>
    );
  }

  return <Wrapper>{renderContent()}</Wrapper>;
}

// Helper components & functions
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

function PatientBadges({
  patient,
}: {
  patient: { hasPoorCard: boolean; hasBS2Card: boolean; hasSabaiCard: boolean };
}) {
  return (
    <div className="flex gap-2">
      <Badge label="Poor" active={patient.hasPoorCard} color="orange" />
      <Badge label="BS2" active={patient.hasBS2Card} color="blue" />
      <Badge label="Sabai" active={patient.hasSabaiCard} color="green" />
    </div>
  );
}

function Badge({
  label,
  active,
  color,
}: {
  label: string;
  active: boolean;
  color: "blue" | "green" | "orange";
}) {
  if (!active) return null;

  const styles = {
    blue: "bg-blue-50 text-blue-700 border-blue-200",
    green: "bg-emerald-50 text-emerald-700 border-emerald-200",
    orange: "bg-amber-50 text-amber-700 border-amber-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${styles[color]}`}
    >
      {label}
    </span>
  );
}

function calculateAge(birthDate: Date) {
  const diff = Date.now() - birthDate.getTime();
  const ageDate = new Date(diff);
  return Math.abs(ageDate.getUTCFullYear() - 1970);
}

PatientsBasePage.getLayout = (page: ReactNode) =>
  withDefaultLayout(<PatientTopMenuLayout>{page}</PatientTopMenuLayout>);

export default PatientsBasePage;
