import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from "react";
import { Session } from "@supabase/supabase-js";
import { QueryClientContext } from "@tanstack/react-query";
import { supabase } from "@/lib/supabaseClient";
import { setNewRelicUserId } from "@/lib/newRelicBrowser";
import { clearRecentPatients } from "@/hooks/useRecentPatients";

interface SessionContextType {
  session: Session | null;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

/** Tracks the Supabase auth session for {@link useSession}. */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  // Unlike useQueryClient(), doesn't throw without a provider (e.g. in tests).
  const queryClient = useContext(QueryClientContext);

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Clear cached PHI on every sign-out, including forced/remote ones that
      // bypass the sidebar button.
      if (event === "SIGNED_OUT") {
        queryClient?.clear();
        clearRecentPatients();
      }
      setSession(session);
      setLoading(false);
    });
    return () => subscription.unsubscribe();
  }, [queryClient]);

  useEffect(() => {
    if (loading) return;
    setNewRelicUserId(session?.user.id ?? null);
  }, [loading, session?.user.id]);

  const value = useMemo(() => ({ session }), [session]);

  return (
    <SessionContext.Provider value={value}>{children}</SessionContext.Provider>
  );
}

export function useSession() {
  const context = useContext(SessionContext);
  if (context === undefined) {
    throw new Error("useSession must be used within SessionProvider");
  }
  return context;
}
