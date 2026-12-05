// Also the values of referralStateEnum. Order matters: changing it reorders
// the Postgres enum and needs a migration.
export const REFERRAL_STATES = ["New", "Seen", "Completed"] as const;

export type ReferralState = (typeof REFERRAL_STATES)[number];

export const INITIAL_REFERRAL_STATE: ReferralState = REFERRAL_STATES[0];
