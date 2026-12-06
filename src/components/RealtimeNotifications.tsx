import BroadcastListener from "@/components/BroadcastListener";

/**
 * The broadcast listener, loaded after hydration. The session comes from the
 * app-level `SessionProvider` in `_app`.
 */
export default function RealtimeNotifications() {
  return <BroadcastListener />;
}
