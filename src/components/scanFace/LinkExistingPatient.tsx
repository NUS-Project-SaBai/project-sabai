import { useMemo, useState } from "react";
import toast from "react-hot-toast";
import { ScanFace } from "lucide-react";
import { AppPanel } from "@/components/app/AppPanel";
import { Button } from "@/components/ui/button";
import { trpc } from "@/utils/trpc";
import useDebounce from "@/hooks/useDebounce";
import { createPatientSearch } from "@/lib/utils/patient-search";
import type { ScanFaceEvent } from "@/lib/machines/scanFaceFlow";
import { useGuardedVisit } from "./useRecentVisitGuard";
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
 *
 * Reports to the page's flow (`src/lib/machines/scanFaceFlow.ts`): the flow is
 * busy from "Update Face" until the request settles or the duplicate-visit
 * prompt is cancelled, so the photo cannot be retaken and the mode cannot be
 * left while the face is being linked.
 */
export default function LinkExistingPatient({
  photo,
  busy,
  send,
}: {
  photo: string;
  /** The flow's request is in flight (from the page's flow state). */
  busy: boolean;
  send: (event: ScanFaceEvent) => void;
}) {
  const [searchText, setSearchText] = useState("");
  const debouncedSearchText = useDebounce(searchText, 300);

  const { selectedVillageCodeId, ensureVillageCode } = useRequiredVillageCode();
  const utils = trpc.useUtils();
  const {
    data: patients,
    isLoading,
    isError,
  } = trpc.patientsRouter.listWithLatestVisit.useQuery();

  const guard = useGuardedVisit({
    perform: (patientId) => {
      if (!ensureVillageCode() || selectedVillageCodeId === null) return false;
      updateFaceMutation.mutate({
        id: patientId,
        patientImage: photo,
        villageCodeId: selectedVillageCodeId,
      });
      return true;
    },
    onStopped: () => send({ type: "requestEnded" }),
  });

  // Outcome handlers on the hook, not the call: they must run even if this
  // panel is gone by the time the server answers.
  const updateFaceMutation = trpc.patientsRouter.updateFace.useMutation({
    onSuccess() {
      toast.success("Face updated and visit created successfully!");
      void utils.patientsRouter.invalidate();
      void utils.visitsRouter.invalidate();
      guard.succeeded();
      send({ type: "linked" });
    },
    onError(error) {
      console.error("Error updating patient face:", error);
      // A missing face needs a retake, not a retry, so surface it directly.
      toast.error(
        error.data?.code === "UNPROCESSABLE_CONTENT"
          ? error.message
          : "Failed to update face. Please try again.",
      );
      guard.failed();
      send({ type: "requestEnded" });
    },
  });

  const isUpdating = updateFaceMutation.isPending || guard.isCreating;
  const isBusy = busy || guard.busy || updateFaceMutation.isPending;
  const busyPatientId =
    guard.activePatientId ??
    (updateFaceMutation.isPending
      ? (updateFaceMutation.variables?.id ?? null)
      : null);

  const searchPatients = useMemo(
    () => createPatientSearch(patients ?? []),
    [patients],
  );
  const filteredPatients = useMemo(
    () => searchPatients(debouncedSearchText).slice(0, MAX_RESULTS),
    [searchPatients, debouncedSearchText],
  );

  function handleUpdateFace(patientId: number) {
    if (isBusy || !ensureVillageCode()) return;
    if (guard.start(patientId)) send({ type: "requestStarted" });
  }

  function renderResults() {
    const query = debouncedSearchText.trim();
    if (!query) {
      return null;
    }

    if (isLoading) {
      return <ResultMessage>Loading patients…</ResultMessage>;
    }

    if (isError && !patients) {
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
    (patient) => patient.id === guard.confirmation?.patientId,
  )?.name;

  return (
    <AppPanel
      title="Link existing patient"
      description="Replaces their photo and starts a visit"
      actions={
        <Button
          variant="outline"
          disabled={isBusy}
          onClick={() => send({ type: "matchInstead" })}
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
        confirmation={guard.confirmation}
        patientName={confirmationName}
        prompt="Updating their face will also start another visit. Continue?"
        onCancel={guard.cancel}
        onConfirm={guard.confirm}
        confirmLabel={isUpdating ? "Updating…" : "Update Face"}
        confirmDisabled={isUpdating}
        cancelDisabled={!guard.canCancel}
      />
    </AppPanel>
  );
}
