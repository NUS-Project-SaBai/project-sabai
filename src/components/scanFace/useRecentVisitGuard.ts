import { useCallback, useState } from "react";
import { trpc } from "@/utils/trpc";

/** Data shown in the duplicate-visit confirmation modal. */
export interface DuplicateVisitConfirmation {
  patientId: number;
  existingVisitDate: Date | null;
}

interface PendingConfirmation extends DuplicateVisitConfirmation {
  onProceed: () => void;
}

/**
 * Checks whether a patient already has a recent visit before running an action
 * that creates one. When a recent visit exists, the action is held until the
 * user confirms; otherwise it runs immediately.
 *
 * The duplicate check is a guard, not a gate: if the lookup fails, the action
 * still runs so a network error does not block registration.
 */
export function useRecentVisitGuard() {
  const utils = trpc.useUtils();
  const [pending, setPending] = useState<PendingConfirmation | null>(null);
  const [isCheckingDuplicate, setIsCheckingDuplicate] = useState(false);

  const requestConfirmation = useCallback(
    async (patientId: number, onProceed: () => void) => {
      setIsCheckingDuplicate(true);
      try {
        const { hasRecentVisit, existingVisitDate } =
          await utils.visitsRouter.hasRecentVisit.fetch({ patientId });
        if (hasRecentVisit) {
          setPending({ patientId, existingVisitDate, onProceed });
          return;
        }
      } catch {
        // The duplicate check is a guard, not a gate. Continue when it fails
        // so a network error does not block registration.
      } finally {
        setIsCheckingDuplicate(false);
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
    isCheckingDuplicate,
    requestConfirmation,
    confirm,
    dismiss,
  };
}
