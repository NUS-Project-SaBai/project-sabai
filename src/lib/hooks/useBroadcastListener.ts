import { useEffect, useEffectEvent } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import {
  BROADCAST_NEW_EVENT,
  BROADCAST_TOPIC,
} from "@/lib/constants/broadcasts";
import { supabase } from "@/lib/supabaseClient";
import { useMachine } from "@/lib/machines/machine";
import {
  realtimeChannelMachine,
  retryDelayMs,
  type RealtimeChannelState,
} from "@/lib/machines/realtimeChannel";
import {
  parseBroadcastNotification,
  type BroadcastNotification,
} from "@/lib/validation/broadcastNotification";

interface UseBroadcastListenerOptions {
  /** Token of the signed-in user. No channel is opened while this is null. */
  accessToken: string | null;
  /** Called for every valid `new` broadcast. */
  onBroadcast: (broadcast: BroadcastNotification) => void;
  /**
   * Called each time the channel is (re)subscribed. Broadcasts sent while it
   * was down never arrive, so this is the moment to backfill.
   */
  onSubscribed?: () => void;
}

/**
 * Subscribes to the private `notifications` Realtime channel while a user is
 * signed in, and removes the channel on sign-out or unmount. Returns the
 * channel's state (see `realtimeChannelMachine`); a failed setup is retried
 * with a growing delay.
 */
export function useBroadcastListener({
  accessToken,
  onBroadcast,
  onSubscribed,
}: UseBroadcastListenerOptions): RealtimeChannelState {
  const [state, send] = useMachine(realtimeChannelMachine);
  // Realtime payloads are network input: validate before passing them on.
  const handleBroadcast = useEffectEvent((rawPayload: unknown) => {
    const parsed = parseBroadcastNotification(rawPayload);
    if (!parsed) {
      console.error("Ignoring invalid broadcast payload:", rawPayload);
      return;
    }
    onBroadcast(parsed);
  });
  const handleSubscribed = useEffectEvent(() => onSubscribed?.());
  const getAccessToken = useEffectEvent(() => accessToken);

  const enabled = accessToken !== null;
  const attempt = "attempt" in state ? state.attempt : 0;

  // Signing in and out starts and ends the channel's lifecycle.
  useEffect(() => {
    send(enabled ? { type: "enabled" } : { type: "disabled" });
  }, [enabled, send]);

  // A failed setup (e.g. setAuth offline) is retried after a delay.
  const retryAfter =
    state.status === "error" && state.phase === "prepare"
      ? retryDelayMs(state.attempt)
      : null;
  useEffect(() => {
    if (retryAfter === null) return;
    const id = window.setTimeout(() => send({ type: "retry" }), retryAfter);
    return () => window.clearTimeout(id);
  }, [retryAfter, send]);

  // Keyed on `enabled` and the retry attempt only, so a refreshed token or
  // new callback doesn't remove and re-add the channel.
  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let channel: RealtimeChannel | null = null;

    async function join() {
      try {
        // supabase-js calls realtime.setAuth itself on TOKEN_REFRESHED, so the
        // token only needs setting once here.
        await supabase.realtime.setAuth(getAccessToken());
        // channel() hands back an existing channel with the same topic, and a
        // removed channel lingers until its leave finishes (slow on bad wifi).
        // Subscribing to that leftover silently does nothing, so remove it.
        await Promise.all(
          supabase
            .getChannels()
            .filter(
              (leftover) => leftover.topic === `realtime:${BROADCAST_TOPIC}`,
            )
            .map((leftover) => supabase.removeChannel(leftover)),
        );
      } catch (error) {
        console.error("Failed to prepare the notifications channel:", error);
        if (!cancelled) send({ type: "prepareFailed" });
        return;
      }
      if (cancelled) return;

      channel = supabase
        .channel(BROADCAST_TOPIC, { config: { private: true } })
        .on("broadcast", { event: BROADCAST_NEW_EVENT }, ({ payload }) =>
          handleBroadcast(payload),
        )
        .subscribe((status, error) => {
          if (cancelled) return;
          if (status === "SUBSCRIBED") {
            send({ type: "subscribed" });
            handleSubscribed();
          } else if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
            // supabase-js rejoins on its own; log why broadcasts stopped.
            console.error(`Notifications channel ${status}:`, error);
            send({ type: "channelFailed" });
          } else if (status === "CLOSED") {
            send({ type: "closed" });
          }
        });
    }

    void join();

    return () => {
      cancelled = true;
      if (channel) {
        void supabase.removeChannel(channel);
        channel = null;
      }
    };
  }, [enabled, attempt, send]);

  return state;
}
