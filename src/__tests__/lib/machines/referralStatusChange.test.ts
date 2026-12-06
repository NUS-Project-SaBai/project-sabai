import { runMachine } from "@/lib/machines/machine";
import {
  displayedReferralState,
  referralStatusChangeMachine,
  type ReferralStatusChangeEvent,
  type ReferralStatusChangeState,
} from "@/lib/machines/referralStatusChange";

const idle: ReferralStatusChangeState = { kind: "idle" };
const savingSeen: ReferralStatusChangeState = {
  kind: "saving",
  target: "Seen",
};

describe("referralStatusChangeMachine", () => {
  it.each<
    [
      string,
      ReferralStatusChangeState,
      ReferralStatusChangeEvent[],
      ReferralStatusChangeState,
    ]
  >([
    [
      "pick",
      idle,
      [{ type: "pick", current: "New", target: "Seen" }],
      savingSeen,
    ],
    [
      "going back is allowed",
      idle,
      [{ type: "pick", current: "Completed", target: "New" }],
      { kind: "saving", target: "New" },
    ],
    ["settled", savingSeen, [{ type: "settled" }], idle],
  ])("%s", (_name, from, events, to) => {
    expect(runMachine(referralStatusChangeMachine, events, from)).toEqual(to);
  });

  it.each<[string, ReferralStatusChangeState, ReferralStatusChangeEvent]>([
    [
      "the current status",
      idle,
      { type: "pick", current: "New", target: "New" },
    ],
    [
      "a second pick while saving",
      savingSeen,
      { type: "pick", current: "New", target: "Completed" },
    ],
    ["settled while idle", idle, { type: "settled" }],
  ])("ignores: %s", (_name, from, event) => {
    expect(referralStatusChangeMachine.transition(from, event)).toBe(from);
  });

  it("shows the picked status while saving", () => {
    expect(displayedReferralState(savingSeen, "New")).toBe("Seen");
    expect(displayedReferralState(idle, "New")).toBe("New");
  });
});
