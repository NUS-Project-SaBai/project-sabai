import {
  REFERRAL_STATES,
  type ReferralState,
} from "@/lib/constants/referralStates";

/**
 * Referral lifecycle: which state may follow which.
 *
 *   New ⇄ Seen ⇄ Completed (and New ⇄ Completed)
 *
 * Every move is allowed on purpose: staff set the state from a dropdown and
 * correct mistakes by picking another state, including going back. Setting
 * the current state again is a no-op. `referralRouter.updateState` enforces
 * this table; the UI can read `nextReferralStates` to build its options.
 */
export const REFERRAL_TRANSITIONS = {
  New: ["Seen", "Completed"],
  Seen: ["New", "Completed"],
  Completed: ["New", "Seen"],
} as const satisfies Record<ReferralState, readonly ReferralState[]>;

/** Whether a referral in `from` may be set to `to` (same state: always). */
export function canTransitionReferral(
  from: ReferralState,
  to: ReferralState,
): boolean {
  return (
    from === to ||
    (REFERRAL_TRANSITIONS[from] as readonly ReferralState[]).includes(to)
  );
}

/** The states a referral in `from` can be moved to, in display order. */
export function nextReferralStates(from: ReferralState): ReferralState[] {
  return REFERRAL_STATES.filter(
    (state) => state !== from && canTransitionReferral(from, state),
  );
}

/** Why `from` -> `to` is refused, or null when it is allowed. */
export function referralTransitionError(
  from: ReferralState,
  to: ReferralState,
): string | null {
  return canTransitionReferral(from, to)
    ? null
    : `A referral that is ${from} cannot be marked ${to}.`;
}
