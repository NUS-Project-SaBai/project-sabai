import { describe, expect, it } from "vitest";
import {
  REFERRAL_STATES,
  type ReferralState,
} from "@/lib/constants/referralStates";
import {
  REFERRAL_TRANSITIONS,
  canTransitionReferral,
  nextReferralStates,
  referralTransitionError,
} from "@/lib/domain/referral";

const allPairs = REFERRAL_STATES.flatMap((from) =>
  REFERRAL_STATES.map((to) => ({ from, to })),
);

describe("referral lifecycle", () => {
  it("has a row for every state", () => {
    expect(Object.keys(REFERRAL_TRANSITIONS).sort()).toEqual(
      [...REFERRAL_STATES].sort(),
    );
  });

  // Current product rule: staff may set any state, including going back.
  it.each(allPairs)("allows $from -> $to", ({ from, to }) => {
    expect(canTransitionReferral(from, to)).toBe(true);
    expect(referralTransitionError(from, to)).toBeNull();
  });

  it.each<[ReferralState, ReferralState[]]>([
    ["New", ["Seen", "Completed"]],
    ["Seen", ["New", "Completed"]],
    ["Completed", ["New", "Seen"]],
  ])("offers %s the other states in display order", (from, expected) => {
    expect(nextReferralStates(from)).toEqual(expected);
  });
});
