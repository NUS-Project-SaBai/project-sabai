import { useRef, useState } from "react";
import toast from "react-hot-toast";
import { trpc } from "@/utils/trpc";
import { useGuardedVisit } from "./useRecentVisitGuard";
import { useRequiredVillageCode } from "./useRequiredVillageCode";

export interface VisitPatient {
  id: number;
  name: string;
}

/**
 * Starts a visit for a patient in the selected village, asking first when
 * they already have a recent one. One instance per screen (Scan Face shares
 * it between the face matches and Find patient), so only one visit starts at
 * a time; render one `DuplicateVisitModal` with `confirmation`, `confirm` and
 * `cancel`.
 *
 * The toast and "Visit started" mark live on the mutation hook, so they land
 * even if the row that started the visit has gone (a retake, a mode switch).
 */
export function useStartVisit() {
  const { selectedVillageCodeId, ensureVillageCode } = useRequiredVillageCode();
  const utils = trpc.useUtils();
  // Names for the toast (read by the mutation's handlers) and the dialog
  // (rendered); the request only carries the id.
  const names = useRef(new Map<number, string>());
  const [shownNames, setShownNames] = useState<ReadonlyMap<number, string>>(
    () => new Map(),
  );

  const guard = useGuardedVisit({
    perform: (patientId) => {
      if (!ensureVillageCode() || selectedVillageCodeId === null) return false;
      createVisit.mutate({ patientId, villageCodeId: selectedVillageCodeId });
      return true;
    },
  });

  const createVisit = trpc.visitsRouter.create.useMutation({
    onSuccess(_visit, { patientId }) {
      void utils.patientsRouter.invalidate();
      void utils.visitsRouter.invalidate();
      const name = names.current.get(patientId);
      toast.success(name ? `Visit started for ${name}.` : "Visit started.");
      guard.succeeded();
    },
    onError(error) {
      console.error("Error creating visit:", error);
      toast.error("Failed to start the visit. Please try again.");
      guard.failed();
    },
  });

  function start(patient: VisitPatient) {
    if (guard.busy || !ensureVillageCode()) return;
    names.current.set(patient.id, patient.name);
    setShownNames((current) => new Map(current).set(patient.id, patient.name));
    guard.start(patient.id);
  }

  const confirmationId = guard.confirmation?.patientId;

  return {
    start,
    busy: guard.busy,
    isCreating: guard.isCreating,
    /** The patient whose visit is being checked or created, if any. */
    startingId: guard.activePatientId,
    /** Whether a visit was started for this patient on this screen. */
    isStarted: (patientId: number) =>
      guard.state.startedIds.includes(patientId),
    confirmation: guard.confirmation,
    confirmationName:
      confirmationId === undefined ? undefined : shownNames.get(confirmationId),
    canCancel: guard.canCancel,
    confirm: guard.confirm,
    cancel: guard.cancel,
  };
}

export type StartVisit = ReturnType<typeof useStartVisit>;
