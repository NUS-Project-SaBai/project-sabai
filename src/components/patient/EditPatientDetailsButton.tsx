import { useState } from "react";
import dynamic from "next/dynamic";
import { Button } from "@/components/interactive/Button/Button";
import Modal from "@/components/interactive/Modal";
import LoadingSpinner from "@/components/LoadingSpinner";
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

export function EditPatientDetailsButton({
  patient: givenPatient,
  patientId,
  onSaved,
}: EditPatientDetailsButtonProps) {
  const [isEditing, setIsEditing] = useState(false);
  const shouldFetch = patientId !== undefined;
  const { data: fetchedPatient, isLoading } =
    trpc.patientsRouter.getById.useQuery(
      { id: patientId ?? 0 },
      { enabled: isEditing && shouldFetch },
    );
  const patient = givenPatient ?? fetchedPatient;

  function renderForm() {
    if (shouldFetch && isLoading) {
      return <LoadingSpinner message="Loading patient..." className="p-8" />;
    }
    if (!patient) {
      return (
        <p className="p-8 text-center font-semibold text-red-500">
          Patient not found
        </p>
      );
    }
    return (
      <EditPatientForm
        patient={patient}
        onSuccess={() => {
          setIsEditing(false);
          onSaved?.();
        }}
      />
    );
  }

  return (
    <>
      <Button
        title="Edit Patient Details"
        colour="indigo"
        onClick={() => setIsEditing(true)}
        className="shrink-0 max-w-min text-center sm:max-w-none"
      />
      {isEditing && (
        <Modal
          title="Edit Patient Details"
          onClose={() => setIsEditing(false)}
          maxWidthClassName="max-w-2xl"
        >
          {renderForm()}
        </Modal>
      )}
    </>
  );
}
