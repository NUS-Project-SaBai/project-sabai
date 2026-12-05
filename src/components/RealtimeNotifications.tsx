import BroadcastListener from "@/components/BroadcastListener";
import { SessionProvider } from "@/lib/context/SessionContext";

/**
 * Auth-session tracking plus the Realtime broadcast listener.
 *
 * Nothing on the critical render path consumes the session (pages fetch data
 * through cookie-authenticated tRPC), so this layer is loaded dynamically from
 * `withDefaultLayout`. That keeps the Supabase browser client and Realtime
 * client out of the app-wide first-load bundle; they arrive after hydration.
 */
export default function RealtimeNotifications() {
  return (
    <SessionProvider>
      <BroadcastListener />
    </SessionProvider>
  );
}
