import { useRef } from "react";
import { useRouter } from "next/router";
import toast from "react-hot-toast";
import {
  ConsultForm,
  type ConsultFormHandle,
} from "@/components/consults/ConsultForm";
import { PreviousConsults } from "@/components/consults/PreviousConsults";
import { VisitSummaryPanel } from "@/components/consults/VisitSummaryPanel";
import PatientDocuments from "@/components/patient-documents/PatientDocuments";
import type { ConsultWithDiagnoses } from "@/types/consults";
import { paths } from "@/utils/paths";
import { defineMachine, useMachine } from "@/lib/machines/machine";
import {
  consultEditorTransition,
  editingConsultFor,
  leaveDecision,
  type ConsultEditorEvent,
  type ConsultEditorState,
} from "@/lib/machines/consultEditor";
import {
  VisitPlaceholder,
  VisitScopedPatientPage,
  type VisitScopedPatient,
  type VisitScopedVisit,
} from "@/components/visits/VisitScopedPatientPage";

const consultEditor = defineMachine<
  ConsultEditorState<ConsultWithDiagnoses>,
  ConsultEditorEvent<ConsultWithDiagnoses>
>({
  initial: { mode: "new" },
  transition: consultEditorTransition,
});

/**
 * Whether the consult form may be left (another consult, another visit):
 * at once when clean, after a confirm when it holds unsaved work, and not
 * while it is saving (the save's toasts and order warnings must be seen).
 */
function confirmLeavingForm(form: ConsultFormHandle | null): boolean {
  switch (leaveDecision(form?.draftStatus() ?? "clean")) {
    case "leave":
      return true;
    case "block":
      toast.error("Wait for the consult to finish saving.");
      return false;
    case "confirm":
      return window.confirm(
        "Discard the unsaved consult? What you typed and any staged orders will be lost.",
      );
  }
}

function ConsultsPage() {
  const router = useRouter();
  const { patientId } = router.query;
  const formRef = useRef<ConsultFormHandle>(null);

  return (
    <VisitScopedPatientPage
      patientId={Number(patientId)}
      station={{ name: "Consults", href: paths.consults() }}
      autoSelect="single"
      emptyVisitsMessage="No visits found for this patient. Please create a visit first to record a consult."
      actions={(patient) => <PatientDocuments patientId={patient.id} />}
      confirmVisitChange={() => confirmLeavingForm(formRef.current)}
    >
      {(patient, selectedVisit) =>
        selectedVisit ? (
          <ConsultContent
            patient={patient}
            selectedVisit={selectedVisit}
            formRef={formRef}
          />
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
  formRef,
}: {
  patient: VisitScopedPatient;
  selectedVisit: VisitScopedVisit;
  formRef: React.RefObject<ConsultFormHandle | null>;
}) {
  const selectedVisitId = selectedVisit.id;
  const [editor, send] = useMachine(consultEditor);
  // Derived, so switching visits drops the edit without an effect.
  const editingConsult = editingConsultFor(editor, selectedVisitId);

  const edit = (consult: ConsultWithDiagnoses) => {
    if (editingConsult?.id === consult.id) return;
    if (!confirmLeavingForm(formRef.current)) return;
    send({ type: "edit", visitId: selectedVisitId, consult });
  };

  return (
    // The form leads on phones; on laptops the visit summary and history sit
    // beside it, scrolling on their own.
    <div className="grid grid-cols-1 gap-3 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:items-start">
      <aside className="order-2 flex min-w-0 flex-col gap-3 lg:order-1 lg:sticky lg:top-[calc(var(--app-header-h)+0.75rem)] lg:max-h-[calc(100dvh-var(--app-header-h)-1.5rem)] lg:overflow-y-auto">
        <VisitSummaryPanel visitId={selectedVisitId} patientId={patient.id} />
        <PreviousConsults
          visitId={selectedVisitId}
          editingId={editingConsult?.id ?? null}
          onEdit={edit}
        />
      </aside>
      <div className="order-1 min-w-0 lg:order-2">
        <ConsultForm
          // A fresh form per visit and per consult being edited.
          key={`${selectedVisitId}-${editingConsult?.id ?? "new"}`}
          ref={formRef}
          visitId={selectedVisitId}
          drugAllergy={patient.drugAllergy}
          mode={
            editingConsult
              ? {
                  kind: "edit",
                  consult: editingConsult,
                  onDone: () => send({ type: "done" }),
                }
              : { kind: "new" }
          }
        />
      </div>
    </div>
  );
}

export default ConsultsPage;
