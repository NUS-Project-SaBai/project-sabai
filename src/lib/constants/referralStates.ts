// Also the values of referralStateEnum. Order matters: changing it reorders
// the Postgres enum and needs a migration.
export const REFERRAL_STATES = ["New", "Seen", "Completed"] as const;

export type ReferralState = (typeof REFERRAL_STATES)[number];

export const INITIAL_REFERRAL_STATE: ReferralState = REFERRAL_STATES[0];

// States of a referral that is finished, whatever the result. Finished
// referrals no longer need a bus run.
export const COMPLETED_REFERRAL_STATES = [
  "Completed",
] as const satisfies readonly ReferralState[];

export function isCompletedReferralState(state: ReferralState) {
  return (COMPLETED_REFERRAL_STATES as readonly ReferralState[]).includes(
    state,
  );
}
