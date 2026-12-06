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

interface SessionContextType {
  session: Session | null;
  loading: boolean;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

/**
 * SessionProvider — global auth session provider for the React tree.
 *
 * This component initializes the Supabase session on mount and subscribes to
 * authentication state changes so descendants always receive the latest
 * `session` and `loading` values through {@link useSession}.
 *
 * @remarks
 * - Calls `supabase.auth.getSession()` once to resolve the initial state.
 * - Registers `supabase.auth.onAuthStateChange` and unsubscribes on unmount.
 * - Exposes `{ session, loading }` via React context.
 *
 * @param props.children React subtree that consumes session state.
 * @returns A context provider wrapping the app subtree.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  // Same client as useQueryClient(), but optional: avoids throwing when this
  // provider is rendered in isolation (e.g. component tests) without one.
  const queryClient = useContext(QueryClientContext);

  useEffect(() => {
    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setLoading(false);
    });

    // Listen for changes
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      // Covers forced/remote sign-outs that never go through the sidebar
      // button: the next user must not see the previous user's cached PHI.
      if (event === "SIGNED_OUT") {
        queryClient?.clear();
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

  const value = useMemo(() => ({ session, loading }), [session, loading]);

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
