import { defineMachine } from "@/lib/machines/machine";

/**
 * The live notifications channel.
 *
 * - `disabled`: nobody is signed in, so no channel.
 * - `connecting`: setting auth and joining.
 * - `live`: subscribed; broadcasts arrive.
 * - `error`: `phase: "prepare"` means setting auth or clearing a leftover
 *   channel failed, and we retry after a delay (`retry`); `phase: "channel"`
 *   means the channel errored or timed out, and supabase-js rejoins itself.
 * - `closed`: the channel was closed.
 *
 * `attempt` counts prepare attempts; the hook joins once per attempt, so a
 * retry is a new join while other changes keep the same channel.
 */
export type RealtimeChannelState =
  | { status: "disabled" }
  | { status: "connecting"; attempt: number }
  | { status: "live"; attempt: number }
  | { status: "error"; attempt: number; phase: "prepare" | "channel" }
  | { status: "closed"; attempt: number };

export type RealtimeChannelEvent =
  | { type: "enabled" }
  | { type: "disabled" }
  | { type: "prepareFailed" }
  | { type: "retry" }
  | { type: "subscribed" }
  | { type: "channelFailed" }
  | { type: "closed" };

export const realtimeChannelMachine = defineMachine<
  RealtimeChannelState,
  RealtimeChannelEvent
>({
  initial: { status: "disabled" },
  transition(state, event) {
    if (event.type === "disabled") {
      return state.status === "disabled" ? state : { status: "disabled" };
    }
    switch (state.status) {
      case "disabled":
        return event.type === "enabled"
          ? { status: "connecting", attempt: 0 }
          : state;
      case "connecting":
        switch (event.type) {
          case "prepareFailed":
            return {
              status: "error",
              attempt: state.attempt,
              phase: "prepare",
            };
          case "subscribed":
            return { status: "live", attempt: state.attempt };
          case "channelFailed":
            return {
              status: "error",
              attempt: state.attempt,
              phase: "channel",
            };
          case "closed":
            return { status: "closed", attempt: state.attempt };
          default:
            return state;
        }
      case "live":
        switch (event.type) {
          case "channelFailed":
            return {
              status: "error",
              attempt: state.attempt,
              phase: "channel",
            };
          case "closed":
            return { status: "closed", attempt: state.attempt };
          default:
            return state;
        }
      case "error":
        switch (event.type) {
          case "retry":
            return state.phase === "prepare"
              ? { status: "connecting", attempt: state.attempt + 1 }
              : state;
          case "subscribed":
            return { status: "live", attempt: state.attempt };
          case "closed":
            return { status: "closed", attempt: state.attempt };
          default:
            return state;
        }
      case "closed":
        return event.type === "subscribed"
          ? { status: "live", attempt: state.attempt }
          : state;
    }
  },
});

/** Delay before retrying a failed prepare: 5 s, 10 s, 20 s, then every 60 s. */
export function retryDelayMs(attempt: number): number {
  return Math.min(5_000 * 2 ** attempt, 60_000);
}

/** Whether live updates are currently not arriving (for a quiet indicator). */
export function isPaused(state: RealtimeChannelState): boolean {
  return state.status === "error" || state.status === "closed";
}
