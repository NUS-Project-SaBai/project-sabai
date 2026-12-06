import { defineMachine } from "./machine";

/** The "already has a visit" question, while it is asked or being answered. */
export interface VisitConfirmation {
  patientId: number;
  existingVisitDate: Date | null;
}

/**
 * Starting a visit (or another action that starts one, like linking a face)
 * with a guard against a second visit:
 *
 *   idle ─start─▶ checking ─no recent visit─▶ creating ─succeeded─▶ idle (+ started)
 *                    │                          ▲        └failed──▶ idle
 *                    └recent visit─▶ confirming ┘confirm
 *                                        └cancel─▶ idle
 *
 * Only `confirming` can be cancelled: once the request is sent it cannot be
 * taken back, so the dialog stays open (and Cancel disabled) until it settles.
 * One patient at a time: `start` is ignored unless idle.
 */
export type VisitStartPhase =
  | { kind: "idle" }
  | { kind: "checking"; patientId: number }
  | { kind: "confirming"; patientId: number; existingVisitDate: Date | null }
  | {
      kind: "creating";
      patientId: number;
      /** Set when the user confirmed a second visit; the dialog stays open. */
      confirmation: VisitConfirmation | null;
    };

export interface VisitStartState {
  phase: VisitStartPhase;
  /** Patients a visit was started for on this screen. */
  startedIds: readonly number[];
}

export type VisitStartEvent =
  | { type: "start"; patientId: number }
  /** The recent-visit lookup answered (a failed lookup counts as "none"). */
  | { type: "checked"; hasRecentVisit: boolean; existingVisitDate: Date | null }
  | { type: "confirm" }
  | { type: "cancel" }
  | { type: "succeeded" }
  | { type: "failed" };

export const visitStartMachine = defineMachine<
  VisitStartState,
  VisitStartEvent
>({
  initial: { phase: { kind: "idle" }, startedIds: [] },
  transition(state, event) {
    const { phase } = state;
    switch (phase.kind) {
      case "idle":
        return event.type === "start"
          ? {
              ...state,
              phase: { kind: "checking", patientId: event.patientId },
            }
          : state;
      case "checking":
        if (event.type !== "checked") return state;
        return {
          ...state,
          phase: event.hasRecentVisit
            ? {
                kind: "confirming",
                patientId: phase.patientId,
                existingVisitDate: event.existingVisitDate,
              }
            : {
                kind: "creating",
                patientId: phase.patientId,
                confirmation: null,
              },
        };
      case "confirming":
        if (event.type === "confirm") {
          return {
            ...state,
            phase: {
              kind: "creating",
              patientId: phase.patientId,
              confirmation: {
                patientId: phase.patientId,
                existingVisitDate: phase.existingVisitDate,
              },
            },
          };
        }
        if (event.type === "cancel")
          return { ...state, phase: { kind: "idle" } };
        return state;
      case "creating":
        if (event.type === "succeeded") {
          return {
            phase: { kind: "idle" },
            startedIds: state.startedIds.includes(phase.patientId)
              ? state.startedIds
              : [...state.startedIds, phase.patientId],
          };
        }
        if (event.type === "failed")
          return { ...state, phase: { kind: "idle" } };
        return state;
    }
  },
});

/** Whether a check or request is in flight (or a confirmation is open). */
export const isVisitStartBusy = (state: VisitStartState): boolean =>
  state.phase.kind !== "idle";

/** The patient being checked, confirmed or created, if any. */
export const activeVisitPatientId = (state: VisitStartState): number | null =>
  state.phase.kind === "idle" ? null : state.phase.patientId;

/** The duplicate-visit dialog's content, while it is open. */
export function visitConfirmation(
  state: VisitStartState,
): VisitConfirmation | null {
  const { phase } = state;
  if (phase.kind === "confirming") {
    return {
      patientId: phase.patientId,
      existingVisitDate: phase.existingVisitDate,
    };
  }
  return phase.kind === "creating" ? phase.confirmation : null;
}

/** Only an unanswered confirmation can be cancelled. */
export const canCancelVisitStart = (state: VisitStartState): boolean =>
  state.phase.kind === "confirming";

export const isCreatingVisit = (state: VisitStartState): boolean =>
  state.phase.kind === "creating";
