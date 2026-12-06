import dynamic from "next/dynamic";
import { Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import Modal from "@/components/interactive/Modal";
import LoadingSpinner from "@/components/LoadingSpinner";
import QueryStateView from "@/components/interactive/QueryStateView";
import { useMachine } from "@/lib/machines/machine";
import { canCloseDialog, saveDialogMachine } from "@/lib/machines/saveDialog";
import { trpc, type RouterOutput } from "@/utils/trpc";

// Loaded on open so read-only pages don't ship the form and webcam code.
const EditPatientForm = dynamic(
  () => import("@/components/patient/EditPatientForm"),
  {
    ssr: false,
    loading: () => <LoadingSpinner message="Loading form..." className="p-8" />,
  },
);

type Patient = NonNullable<RouterOutput["patientsRouter"]["getById"]>;

// Pass `patient` if the page has already loaded it; a `patientId` is fetched
// when the modal opens.
type EditPatientDetailsButtonProps = {
  onSaved?: () => void;
} & (
  | { patient: Patient; patientId?: never }
  | { patientId: number; patient?: never }
);

/**
 * "Edit Patient Details" and its dialog (`saveDialog` machine): the dialog
 * cannot be closed while the save runs, so its toast and `onSaved` land.
 * A fetched patient shows loading, a load error (with retry) and "not
 * found" as separate states.
 */
export function EditPatientDetailsButton({
  patient: givenPatient,
  patientId,
  onSaved,
}: EditPatientDetailsButtonProps) {
  const [dialog, send] = useMachine(saveDialogMachine);
  const isOpen = dialog.kind !== "closed";
  const canClose = canCloseDialog(dialog);
  const patientQuery = trpc.patientsRouter.getById.useQuery(
    { id: patientId ?? 0 },
    { enabled: isOpen && patientId !== undefined },
  );

  function renderForm(patient: Patient) {
    return (
      <EditPatientForm
        patient={patient}
        onSaving={() => send({ type: "submit" })}
        onFailed={() => send({ type: "failed" })}
        onSuccess={() => {
          send({ type: "succeeded" });
          onSaved?.();
        }}
      />
    );
  }

  return (
    <>
      <Button variant="outline" onClick={() => send({ type: "open" })}>
        <Pencil aria-hidden />
        Edit Patient Details
      </Button>
      {isOpen && (
        <Modal
          title="Edit Patient Details"
          onClose={() => send({ type: "close" })}
          canClose={canClose}
          maxWidthClassName="max-w-3xl"
        >
          {givenPatient ? (
            renderForm(givenPatient)
          ) : (
            <QueryStateView
              query={patientQuery}
              loadingMessage="Loading patient..."
              errorMessage="Couldn't load this patient. Check the connection and try again."
              emptyMessage="Patient not found"
              onRetry={() => void patientQuery.refetch()}
            >
              {(patient) => (patient ? renderForm(patient) : null)}
            </QueryStateView>
          )}
        </Modal>
      )}
    </>
  );
}
