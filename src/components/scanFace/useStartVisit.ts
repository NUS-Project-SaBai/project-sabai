import { useState } from "react";
import toast from "react-hot-toast";
import { trpc } from "@/utils/trpc";
import { useRecentVisitGuard } from "./useRecentVisitGuard";
import { useRequiredVillageCode } from "./useRequiredVillageCode";

export interface VisitPatient {
  id: number;
  name: string;
}

/**
 * Starts a visit for a patient in the selected village, asking first when
 * they already have a recent one. Render `DuplicateVisitModal` with
 * `confirmation`, `confirm` and `dismiss`.
 */
export function useStartVisit() {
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
  const createVisit = trpc.visitsRouter.create.useMutation({
    onSuccess() {
      void utils.patientsRouter.invalidate();
      void utils.visitsRouter.invalidate();
    },
  });
  const [startedIds, setStartedIds] = useState<ReadonlySet<number>>(
    () => new Set(),
  );

  const isCreating = createVisit.isPending;
  const busy = isCheckingDuplicate || isCreating;
  const startingId =
    checkingPatientId ??
    (isCreating ? (createVisit.variables?.patientId ?? null) : null);

  function submit(patient: VisitPatient) {
    if (!ensureVillageCode() || selectedVillageCodeId === null) {
      return;
    }

    createVisit.mutate(
      { patientId: patient.id, villageCodeId: selectedVillageCodeId },
      {
        onSuccess() {
          toast.success(`Visit started for ${patient.name}.`);
          setStartedIds((ids) => new Set(ids).add(patient.id));
          dismiss();
        },
        onError(error) {
          console.error("Error creating visit:", error);
          toast.error("Failed to start the visit. Please try again.");
        },
      },
    );
  }

  function start(patient: VisitPatient) {
    if (busy || !ensureVillageCode()) {
      return;
    }

    void requestConfirmation(patient.id, () => submit(patient));
  }

  return {
    start,
    busy,
    isCreating,
    /** The patient whose visit is being checked or created, if any. */
    startingId,
    /** Patients a visit was started for on this screen. */
    startedIds,
    confirmation: duplicateVisitConfirmation,
    confirm,
    dismiss,
  };
}
