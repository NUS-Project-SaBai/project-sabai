import BroadcastListener from "@/components/BroadcastListener";
import { SessionProvider } from "@/lib/context/SessionContext";

/** Session tracking and the broadcast listener, loaded after hydration. */
export default function RealtimeNotifications() {
  return (
    <SessionProvider>
      <BroadcastListener />
    </SessionProvider>
  );
}
