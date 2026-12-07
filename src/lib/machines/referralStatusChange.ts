import type { ReferralState } from "@/lib/constants/referralStates";
import { canTransitionReferral } from "@/lib/domain/referral";
import { defineMachine } from "./machine";

/**
 * One referral's status dropdown.
 *
 *   idle ─pick(target ≠ current, allowed)─▶ saving(target) ─settled─▶ idle
 *
 * While `saving`, the dropdown shows the picked status (not the old one) and
 * is disabled; it stays `saving` until the refreshed referral is back, so
 * the value never snaps back to the old status and then forward again. A
 * failure returns to `idle`, showing the saved status again. Which moves are
 * allowed is the referral lifecycle's (`src/lib/domain/referral.ts`; today,
 * any status to any other).
 */
export type ReferralStatusChangeState =
  | { kind: "idle" }
  | { kind: "saving"; target: ReferralState };

export type ReferralStatusChangeEvent =
  | { type: "pick"; current: ReferralState; target: ReferralState }
  | { type: "settled" };

const IDLE: ReferralStatusChangeState = { kind: "idle" };

export const referralStatusChangeMachine = defineMachine<
  ReferralStatusChangeState,
  ReferralStatusChangeEvent
>({
  initial: IDLE,
  transition(state, event) {
    switch (state.kind) {
      case "idle":
        return event.type === "pick" &&
          event.target !== event.current &&
          canTransitionReferral(event.current, event.target)
          ? { kind: "saving", target: event.target }
          : state;
      case "saving":
        return event.type === "settled" ? IDLE : state;
    }
  },
});

/** The status to show: the one being saved, else the saved one. */
export const displayedReferralState = (
  state: ReferralStatusChangeState,
  saved: ReferralState,
): ReferralState => (state.kind === "saving" ? state.target : saved);
