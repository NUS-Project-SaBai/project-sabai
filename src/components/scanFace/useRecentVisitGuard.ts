import { useCallback, useState } from "react";
import { trpc } from "@/utils/trpc";

export interface DuplicateVisitConfirmation {
  patientId: number;
  existingVisitDate: Date | null;
}

interface PendingConfirmation extends DuplicateVisitConfirmation {
  onProceed: () => void;
}

/**
 * Runs a visit-creating action, holding it for confirmation when the patient
 * already has a recent visit.
 */
export function useRecentVisitGuard() {
  const utils = trpc.useUtils();
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const [checkingPatientId, setCheckingPatientId] = useState<number | null>(
    null,
  );

  const requestConfirmation = useCallback(
    async (patientId: number, onProceed: () => void) => {
      setCheckingPatientId(patientId);
      try {
        const { hasRecentVisit, existingVisitDate } =
          await utils.visitsRouter.hasRecentVisit.fetch({ patientId });
        if (hasRecentVisit) {
          setPending({ patientId, existingVisitDate, onProceed });
          return;
        }
      } catch {
        // A guard, not a gate: a failed lookup must not block registration.
      } finally {
        setCheckingPatientId(null);
      }

      onProceed();
    },
    [utils],
  );

  const confirm = useCallback(() => {
    pending?.onProceed();
  }, [pending]);

  const dismiss = useCallback(() => setPending(null), []);

  return {
    duplicateVisitConfirmation: pending
      ? {
          patientId: pending.patientId,
          existingVisitDate: pending.existingVisitDate,
        }
      : null,
    isCheckingDuplicate: checkingPatientId !== null,
    /** The patient whose recent visits are being looked up, if any. */
    checkingPatientId,
    requestConfirmation,
    confirm,
    dismiss,
  };
}
