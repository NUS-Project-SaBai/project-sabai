import { runMachine } from "@/lib/machines/machine";
import {
  isPaused,
  realtimeChannelMachine,
  retryDelayMs,
  type RealtimeChannelEvent,
  type RealtimeChannelState,
} from "@/lib/machines/realtimeChannel";

type S = RealtimeChannelState;
const disabled: S = { status: "disabled" };
const connecting: S = { status: "connecting", attempt: 0 };
const live: S = { status: "live", attempt: 0 };
const prepareError: S = { status: "error", attempt: 0, phase: "prepare" };
const channelError: S = { status: "error", attempt: 0, phase: "channel" };
const closed: S = { status: "closed", attempt: 0 };

describe("realtimeChannelMachine", () => {
  it.each<[string, S, RealtimeChannelEvent, S]>([
    ["signing in connects", disabled, { type: "enabled" }, connecting],
    ["joining goes live", connecting, { type: "subscribed" }, live],
    [
      "setAuth failing is an error",
      connecting,
      { type: "prepareFailed" },
      prepareError,
    ],
    [
      "a prepare error retries",
      prepareError,
      { type: "retry" },
      { status: "connecting", attempt: 1 },
    ],
    [
      "a timed-out join is an error",
      connecting,
      { type: "channelFailed" },
      channelError,
    ],
    ["a live channel can fail", live, { type: "channelFailed" }, channelError],
    [
      "the SDK rejoins after a channel error",
      channelError,
      { type: "subscribed" },
      live,
    ],
    ["a live channel can close", live, { type: "closed" }, closed],
    ["a closed channel can come back", closed, { type: "subscribed" }, live],
    ["signing out from live", live, { type: "disabled" }, disabled],
    ["signing out mid-retry", prepareError, { type: "disabled" }, disabled],
  ])("%s", (_name, from, event, to) => {
    expect(realtimeChannelMachine.transition(from, event)).toEqual(to);
  });

  it.each<[string, S, RealtimeChannelEvent]>([
    ["disabled + subscribed", disabled, { type: "subscribed" }],
    ["disabled + disabled", disabled, { type: "disabled" }],
    ["connecting + enabled", connecting, { type: "enabled" }],
    ["live + subscribed", live, { type: "subscribed" }],
    ["live + retry", live, { type: "retry" }],
    [
      "channel error + retry (the SDK retries)",
      channelError,
      { type: "retry" },
    ],
    ["closed + channelFailed", closed, { type: "channelFailed" }],
  ])("ignores %s", (_name, from, event) => {
    expect(realtimeChannelMachine.transition(from, event)).toBe(from);
  });

  it("counts retries across failures", () => {
    expect(
      runMachine(realtimeChannelMachine, [
        { type: "enabled" },
        { type: "prepareFailed" },
        { type: "retry" },
        { type: "prepareFailed" },
        { type: "retry" },
        { type: "subscribed" },
      ]),
    ).toEqual({ status: "live", attempt: 2 });
  });

  it("backs off, capped at a minute", () => {
    expect([0, 1, 2, 3, 10].map(retryDelayMs)).toEqual([
      5_000, 10_000, 20_000, 40_000, 60_000,
    ]);
  });

  it("says when live updates are paused", () => {
    expect(
      [disabled, connecting, live, prepareError, closed].map(isPaused),
    ).toEqual([false, false, false, true, true]);
  });
});
