import { useState } from "react";
import { useRouter } from "next/router";
import { ConsultForm } from "@/components/consults/ConsultForm";
import { PreviousConsults } from "@/components/consults/PreviousConsults";
import { VisitSummaryPanel } from "@/components/consults/VisitSummaryPanel";
import { BLANK_CONSULT } from "@/types/consults";
import { toConsultFormValues } from "@/lib/mappers/consult.mapper";
import PatientDocuments from "@/components/patient-documents/PatientDocuments";
import type { ConsultWithDiagnoses } from "@/types/consults";
import { paths } from "@/utils/paths";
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
      station={{ name: "Consults", href: paths.consults() }}
      autoSelect="single"
      emptyVisitsMessage="No visits found for this patient. Please create a visit first to record a consult."
      actions={(patient) => <PatientDocuments patientId={patient.id} />}
    >
      {(patient, selectedVisit) =>
        selectedVisit ? (
          <ConsultContent patient={patient} selectedVisit={selectedVisit} />
        ) : (
          <VisitPlaceholder message="Choose a visit to record a consult." />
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

  // Derived, so switching visits drops the edit without an effect.
  const editingConsult =
    editingState?.visitId === selectedVisitId ? editingState.consult : null;

  return (
    // The form leads on phones; on laptops the visit summary and history sit
    // beside it, scrolling on their own.
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
      <aside className="order-2 flex min-w-0 flex-col gap-3 lg:order-1 lg:sticky lg:top-[calc(var(--app-header-h)+0.75rem)] lg:max-h-[calc(100dvh-var(--app-header-h)-1.5rem)] lg:overflow-y-auto">
        <VisitSummaryPanel visitId={selectedVisitId} patientId={patient.id} />
        <PreviousConsults
          visitId={selectedVisitId}
          editingId={editingConsult?.id ?? null}
          onEdit={(consult) =>
            setEditingState({ visitId: selectedVisitId, consult })
          }
        />
      </aside>
      <div className="order-1 min-w-0 lg:order-2">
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

export default ConsultsPage;
