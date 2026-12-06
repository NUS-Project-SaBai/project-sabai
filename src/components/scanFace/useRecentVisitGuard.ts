import { useLayoutEffect, useRef } from "react";
import { trpc } from "@/utils/trpc";
import { useMachine } from "@/lib/machines/machine";
import {
  activeVisitPatientId,
  canCancelVisitStart,
  isCreatingVisit,
  isVisitStartBusy,
  visitConfirmation,
  visitStartMachine,
  type VisitConfirmation,
} from "@/lib/machines/visitStart";

export type DuplicateVisitConfirmation = VisitConfirmation;

/**
 * Runs a visit-creating action, holding it for confirmation when the patient
 * already has a recent visit. States: `src/lib/machines/visitStart.ts`.
 *
 * `perform(patientId)` sends the request with the values of the latest
 * render (village, photo), not those from when the check started; it returns
 * false when it could not send (e.g. no village), which ends the attempt.
 * The caller reports the request's outcome with `succeeded` / `failed` from
 * its `useMutation({ onSuccess, onError })`, so it lands even after an
 * unmount. `onStopped` runs when an attempt ends without a request (the user
 * cancelled, or `perform` returned false).
 */
export function useGuardedVisit({
  perform,
  onStopped,
}: {
  perform: (patientId: number) => boolean;
  onStopped?: () => void;
}) {
  const utils = trpc.useUtils();
  const [state, send] = useMachine(visitStartMachine);
  const latest = useRef({ perform, onStopped });
  useLayoutEffect(() => {
    latest.current = { perform, onStopped };
  });

  function run(patientId: number) {
    if (latest.current.perform(patientId)) return;
    send({ type: "failed" });
    latest.current.onStopped?.();
  }

  async function check(patientId: number) {
    let result: { hasRecentVisit: boolean; existingVisitDate: Date | null } = {
      hasRecentVisit: false,
      existingVisitDate: null,
    };
    try {
      result = await utils.visitsRouter.hasRecentVisit.fetch({ patientId });
    } catch {
      // A guard, not a gate: a failed lookup must not block the visit.
    }
    send({ type: "checked", ...result });
    if (!result.hasRecentVisit) run(patientId);
  }

  /** Starts an attempt; false (and nothing happens) unless idle. */
  function start(patientId: number): boolean {
    if (isVisitStartBusy(state)) return false;
    send({ type: "start", patientId });
    void check(patientId);
    return true;
  }

  function confirm() {
    if (state.phase.kind !== "confirming") return;
    send({ type: "confirm" });
    run(state.phase.patientId);
  }

  function cancel() {
    if (!canCancelVisitStart(state)) return;
    send({ type: "cancel" });
    latest.current.onStopped?.();
  }

  return {
    state,
    busy: isVisitStartBusy(state),
    isCreating: isCreatingVisit(state),
    /** The patient being checked, confirmed or created, if any. */
    activePatientId: activeVisitPatientId(state),
    confirmation: visitConfirmation(state),
    canCancel: canCancelVisitStart(state),
    start,
    confirm,
    cancel,
    succeeded: () => send({ type: "succeeded" }),
    failed: () => send({ type: "failed" }),
  };
}
