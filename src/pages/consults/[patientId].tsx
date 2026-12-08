import { useState } from "react";
import { useRouter } from "next/router";
import withDefaultLayout from "@/components/layouts/withDefaultLayout";
import PatientTopMenuLayout from "@/components/layouts/PatientTopMenuLayout";
import Breadcrumbs from "@/components/Breadcrumbs";
import { calculateAge, formatPatientNameWithId } from "@/lib/utils/patient";
import { ConsultForm } from "@/components/consults/ConsultForm";
import { PreviousConsults } from "@/components/consults/PreviousConsults";
import { VisitSummaryPanel } from "@/components/consults/VisitSummaryPanel";
import { BLANK_CONSULT } from "@/types/consults";
import { toConsultFormValues } from "@/lib/mappers/consult.mapper";
import PatientDocuments from "@/components/patient-documents/PatientDocuments";
import { PatientPageHeading } from "@/components/patient/PatientPageHeading";
import type { ConsultWithDiagnoses } from "@/types/consults";
import { genderDropdown } from "@/types/patient";
import {
  VisitPlaceholder,
  VisitScopedPatientPage,
  type VisitScopedPatient,
  type VisitScopedVisit,
} from "@/components/visits/VisitScopedPatientPage";

function ConsultsPage() {
  const router = useRouter();
  const { patientId } = router.query;

  return (
    <VisitScopedPatientPage
      patientId={Number(patientId)}
      autoSelect="single"
      containerClassName="w-full max-w-7xl"
      emptyVisitsMessage="No visits found for this patient. Please create a visit first to record a consult."
      header={(patient) => {
        const genderLabel =
          genderDropdown.find((g) => g.value === patient.gender)?.label ??
          patient.gender;
        const ageYears = calculateAge(patient.dateOfBirth);
        const patientLabel = formatPatientNameWithId(patient.id, patient.name);

        return (
          <>
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Consults", href: "/consults" },
                { label: `Consult — ${patientLabel}` },
              ]}
            />

            <PatientPageHeading
              pictureUrl={patient.patientImageUrl}
              patientName={patient.name}
              title={`Consult — ${patientLabel}`}
              subtitle={
                <p className="mt-2 text-slate-600">
                  {`${ageYears} yrs • ${genderLabel}`}
                </p>
              }
              actions={<PatientDocuments patientId={patient.id} />}
            />
          </>
        );
      }}
    >
      {(patient, selectedVisit) =>
        selectedVisit ? (
          <ConsultContent patient={patient} selectedVisit={selectedVisit} />
        ) : (
          <div className="p-6">
            <VisitPlaceholder message="Please choose a visit to record a consult." />
          </div>
        )
      }
    </VisitScopedPatientPage>
  );
}

function ConsultContent({
  patient,
  selectedVisit,
}: {
  patient: VisitScopedPatient;
  selectedVisit: VisitScopedVisit;
}) {
  const selectedVisitId = selectedVisit.id;
  const [editingState, setEditingState] = useState<{
    visitId: number;
    consult: ConsultWithDiagnoses;
  } | null>(null);

  // Derived: automatically null when the visit changes, no effect needed.
  const editingConsult =
    editingState?.visitId === selectedVisitId ? editingState.consult : null;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 lg:h-[calc(100vh-280px)]">
      <aside className="min-w-0 overflow-y-auto p-6 lg:border-r lg:border-slate-100">
        <VisitSummaryPanel
          visitId={selectedVisitId}
          visitDate={selectedVisit.date}
          registrationRemarks={selectedVisit.registrationRemarks}
          patient={{
            dateOfBirth: patient.dateOfBirth,
            gender: patient.gender,
          }}
        />
        <PreviousConsults
          visitId={selectedVisitId}
          editingId={editingConsult?.id ?? null}
          onEdit={(consult) =>
            setEditingState({ visitId: selectedVisitId, consult })
          }
        />
      </aside>
      <div className="overflow-y-auto p-6">
        <ConsultForm
          key={`${selectedVisitId}-${editingConsult?.id ?? "new"}`}
          visitId={selectedVisitId}
          drugAllergy={patient.drugAllergy}
          defaultValues={
            editingConsult ? toConsultFormValues(editingConsult) : BLANK_CONSULT
          }
          editingConsult={editingConsult}
          onCancelEdit={() => setEditingState(null)}
        />
      </div>
    </div>
  );
}

ConsultsPage.getLayout = (page: React.ReactNode) =>
  withDefaultLayout(
    <PatientTopMenuLayout getPatientLink={(id) => `/consults/${id}`}>
      {page}
    </PatientTopMenuLayout>,
  );

export default ConsultsPage;
