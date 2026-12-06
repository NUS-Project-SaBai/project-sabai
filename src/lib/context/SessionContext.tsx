import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  type ReactNode,
} from "react";
import { useRouter } from "next/router";
import type { Session } from "@supabase/supabase-js";
import { QueryClientContext } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { setNewRelicUserId } from "@/lib/newRelicBrowser";
import { clearRecentPatients } from "@/hooks/useRecentPatients";
import { forgetSelectedVillage } from "@/lib/context/VillageCodeContext";
import { onUnauthorized } from "@/lib/context/authEvents";
import { useMachine } from "@/lib/machines/machine";
import {
  authEventFromSupabase,
  authMachine,
  currentSession,
  endsSession,
  LOGIN_PATH,
  loginPath,
  type AuthState,
} from "@/lib/machines/auth";

interface SessionContextType {
  /** The live session, or null (signed out, unknown yet, or signing out). */
  session: Session | null;
  state: AuthState;
  /** Signs out once (repeat calls while signing out are ignored). */
  signOut: () => void;
}

const SessionContext = createContext<SessionContextType | undefined>(undefined);

// Imported on demand so Supabase stays out of the first-load bundle.
const loadSupabase = () =>
  import("@/lib/supabaseClient").then((module) => module.supabase);

/**
 * The auth session for the whole app (see `authMachine`). Mounted once in
 * `_app`, so every page, including ones with their own layout, clears cached
 * patient data and goes to the login page when the session ends: the user
 * signs out, another tab signs out, or the server rejects the session.
 */
export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, send] = useMachine(authMachine);
  const router = useRouter();
  // Unlike useQueryClient(), doesn't throw without a provider (e.g. in tests).
  const queryClient = useContext(QueryClientContext);

  // Follow Supabase. Events are applied in order by the machine, so a late
  // getSession() answer can no longer overwrite a SIGNED_OUT.
  useEffect(() => {
    let cancelled = false;
    let unsubscribe = () => {};
    void loadSupabase()
      .then((supabase) => {
        if (cancelled) return;
        const {
          data: { subscription },
        } = supabase.auth.onAuthStateChange((event, session) => {
          const authEvent = authEventFromSupabase(event, session);
          if (authEvent) send(authEvent);
        });
        unsubscribe = () => subscription.unsubscribe();
        return supabase.auth.getSession().then(({ data }) => {
          if (!cancelled)
            send({ type: "sessionLoaded", session: data.session });
        });
      })
      .catch((error: unknown) => {
        console.error("Could not load the auth session:", error);
      });
    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [send]);

  useEffect(() => onUnauthorized(() => send({ type: "unauthorized" })), [send]);

  // The sign-out request runs once per entry into `signingOut`.
  const signingOut = state.kind === "signingOut";
  useEffect(() => {
    if (!signingOut) return;
    void (async () => {
      try {
        const supabase = await loadSupabase();
        // Offline, the global sign-out fails and keeps the session. The
        // device is shared, so drop it locally anyway: the next user must
        // not inherit it.
        let { error } = await supabase.auth.signOut();
        if (error)
          ({ error } = await supabase.auth.signOut({ scope: "local" }));
        if (error) throw error;
        send({ type: "signedOut" });
      } catch (error) {
        console.error("Sign-out failed:", error);
        toast.error("Couldn't sign out. Check the connection and try again.");
        send({ type: "signOutFailed" });
        // From `unknown`, ask again where the session stands.
        void loadSupabase()
          .then((supabase) => supabase.auth.getSession())
          .then(({ data }) =>
            send({ type: "sessionLoaded", session: data.session }),
          )
          .catch(() => {});
      }
    })();
  }, [signingOut, send]);

  // Leaving a session: clear cached patient data first, then go to login.
  useEffect(() => {
    if (!endsSession(state)) return;
    queryClient?.clear();
    clearRecentPatients();
    forgetSelectedVillage();
    if (state.kind === "expired") {
      // Clear the dead session's cookies too, so the proxy lets /login load.
      void loadSupabase()
        .then((supabase) => supabase.auth.signOut({ scope: "local" }))
        .catch(() => {});
    }
    if (router.pathname === LOGIN_PATH) return;
    void router.push(
      state.kind === "expired" ? loginPath(router.asPath) : LOGIN_PATH,
    );
    // Runs on entering the state only; the router changes on every navigation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const userId = currentSession(state)?.user.id ?? null;
  const known = state.kind !== "unknown";
  useEffect(() => {
    if (known) setNewRelicUserId(userId);
  }, [known, userId]);

  const signOut = useCallback(() => send({ type: "signOutRequested" }), [send]);
  const value = useMemo(
    () => ({ session: currentSession(state), state, signOut }),
    [state, signOut],
  );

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
