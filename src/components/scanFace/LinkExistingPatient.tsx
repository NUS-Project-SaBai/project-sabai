import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ScanFace } from "lucide-react";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import { Mode } from "@/types/scan";
import useDebounce from "@/hooks/useDebounce";
import { createPatientSearch } from "@/lib/utils/patient-search";
import { useRecentVisitGuard } from "./useRecentVisitGuard";
import DuplicateVisitModal from "./DuplicateVisitModal";
import { useRequiredVillageCode } from "./useRequiredVillageCode";
import {
  PatientResultRow,
  PatientSearchBox,
  ResultMessage,
} from "./PatientResultList";

const MAX_RESULTS = 20;

/**
 * Attach the captured photo to a patient the face search missed: replaces
 * their photo and faceprint, and starts a visit.
 */
export default function LinkExistingPatient({
  imgDetails,
  setImgDetails,
  setMode,
}: {
  imgDetails: string;
  setImgDetails: React.Dispatch<React.SetStateAction<string | null>>;
  setMode: React.Dispatch<React.SetStateAction<Mode>>;
}) {
  const [searchText, setSearchText] = useState("");
  const debouncedSearchText = useDebounce(searchText, 300);

  const { selectedVillageCodeId, ensureVillageCode } = useRequiredVillageCode();
  const {
    duplicateVisitConfirmation,
    isCheckingDuplicate,
    checkingPatientId,
    requestConfirmation,
    confirm,
    dismiss,
  } = useRecentVisitGuard();
  const utils = trpc.useUtils();
  const {
    data: patients,
    isLoading,
    isError,
  } = trpc.patientsRouter.listWithLatestVisit.useQuery();
  const updateFaceMutation = trpc.patientsRouter.updateFace.useMutation();

  const isUpdating = updateFaceMutation.isPending;
  const isBusy = isCheckingDuplicate || isUpdating;
  const busyPatientId =
    checkingPatientId ??
    (isUpdating ? (updateFaceMutation.variables?.id ?? null) : null);

  const searchPatients = useMemo(
    () => createPatientSearch(patients ?? []),
    [patients],
  );
  const filteredPatients = useMemo(
    () => searchPatients(debouncedSearchText).slice(0, MAX_RESULTS),
    [searchPatients, debouncedSearchText],
  );

  function handleUpdateFace(patientId: number) {
    if (isBusy) {
      return;
    }

    if (!ensureVillageCode()) {
      return;
    }

    void requestConfirmation(patientId, () => submitUpdateFace(patientId));
  }

  function submitUpdateFace(patientId: number) {
    if (updateFaceMutation.isPending) {
      return;
    }

    if (!ensureVillageCode() || selectedVillageCodeId === null) {
      return;
    }

    updateFaceMutation.mutate(
      {
        id: patientId,
        patientImage: imgDetails,
        villageCodeId: selectedVillageCodeId,
      },
      {
        onSuccess() {
          toast.success("Face updated and visit created successfully!");
          void utils.patientsRouter.invalidate();
          void utils.visitsRouter.invalidate();
          dismiss();
          setImgDetails(null);
          setMode(Mode.MATCHING);
        },
        onError(error) {
          console.error("Error updating patient face:", error);
          // A missing face needs a retake, not a retry, so surface it directly.
          toast.error(
            error.data?.code === "UNPROCESSABLE_CONTENT"
              ? error.message
              : "Failed to update face. Please try again.",
          );
        },
      },
    );
  }

  function renderResults() {
    const query = debouncedSearchText.trim();
    if (!query) {
      return null;
    }

    if (isLoading) {
      return <ResultMessage>Loading patients…</ResultMessage>;
    }

    if (isError) {
      return (
        <ResultMessage tone="error">
          Could not load patients. Please try again.
        </ResultMessage>
      );
    }

    if (filteredPatients.length === 0) {
      return <ResultMessage>No matching patients found.</ResultMessage>;
    }

    return (
      <ul aria-label="Patients" className="divide-y divide-border">
        {filteredPatients.map((patient) => (
          <PatientResultRow
            key={patient.id}
            patient={patient}
            action={
              <Button
                disabled={isBusy}
                onClick={() => handleUpdateFace(patient.id)}
              >
                <ScanFace aria-hidden />
                {busyPatientId === patient.id && isUpdating
                  ? "Updating…"
                  : "Update Face"}{" "}
                <span className="sr-only">for {patient.name}</span>
              </Button>
            }
          />
        ))}
      </ul>
    );
  }

  const results = renderResults();
  const confirmationName = patients?.find(
    (patient) => patient.id === duplicateVisitConfirmation?.patientId,
  )?.name;

  return (
    <AppPanel
      title="Link existing patient"
      description="Replaces their photo and starts a visit"
      actions={
        <Button
          variant="outline"
          disabled={isBusy}
          onClick={() => setMode(Mode.MATCHING)}
        >
          Match Instead
        </Button>
      }
      flush
    >
      <div className="p-3">
        <PatientSearchBox
          value={searchText}
          onChange={setSearchText}
          placeholder="Search by name or ID"
          label="Search patients to link this photo to"
        />
      </div>
      {results ? <div className="border-t border-border">{results}</div> : null}
      <DuplicateVisitModal
        confirmation={duplicateVisitConfirmation}
        patientName={confirmationName}
        prompt="Updating their face will also start another visit. Continue?"
        onCancel={() => {
          if (!updateFaceMutation.isPending) {
            dismiss();
          }
        }}
        onConfirm={confirm}
        confirmLabel={isUpdating ? "Updating…" : "Update Face"}
        confirmDisabled={isUpdating}
        cancelDisabled={isUpdating}
      />
    </AppPanel>
  );
}
