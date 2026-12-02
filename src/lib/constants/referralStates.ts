// Single source of truth for referral states, shared by referralStateEnum
// (src/db/schema/referrals.ts) and the status dropdown. Order matters here:
// changing it changes the Postgres enum's declaration order and generates
// a migration.
export const REFERRAL_STATES = ["New", "Seen", "Completed"] as const;

export type ReferralState = (typeof REFERRAL_STATES)[number];

// State every newly created referral starts in, shared by both creation paths.
export const INITIAL_REFERRAL_STATE: ReferralState = REFERRAL_STATES[0];

// States of a referral that is finished, whatever the result. Finished
// referrals no longer need a bus run.
export const COMPLETED_REFERRAL_STATES = [
  "CompletedSuccess",
  "CompletedFailure",
  "Completed",
] as const satisfies readonly ReferralState[];

export function isCompletedReferralState(state: ReferralState) {
  return (COMPLETED_REFERRAL_STATES as readonly ReferralState[]).includes(
    state,
  );
}
