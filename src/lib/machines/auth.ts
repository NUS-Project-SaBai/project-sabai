import type { Session } from "@supabase/supabase-js";
import { defineMachine } from "@/lib/machines/machine";

/**
 * The signed-in user's session, as one explicit lifecycle for the whole app.
 *
 * - `unknown`: Supabase has not reported yet (it loads after hydration).
 * - `signedIn`: a live session.
 * - `signingOut`: the user asked to sign out and the request is running.
 *   Asking again is ignored, so a double click signs out once.
 * - `signedOut`: no session. `reason` says how it ended: `none` (there never
 *   was one in this tab), `user` (the sign-out button) or `remote` (another
 *   tab, a revoked token, or the SDK dropping the session).
 * - `expired`: the server rejected the session (tRPC `UNAUTHORIZED`) while
 *   the app still thought it was signed in.
 *
 * Entering `signedOut` (`user`/`remote`) or `expired` is when the provider
 * clears cached patient data and goes to the login page.
 */
export type AuthState =
  | { kind: "unknown" }
  | { kind: "signedIn"; session: Session }
  | { kind: "signingOut"; session: Session | null }
  | { kind: "signedOut"; reason: "none" | "user" | "remote" }
  | { kind: "expired" };

export type AuthEvent =
  /** The first answer about the stored session (getSession / INITIAL_SESSION). */
  | { type: "sessionLoaded"; session: Session | null }
  /** Signed in, or the token was refreshed. */
  | { type: "sessionChanged"; session: Session }
  /** The SDK dropped the session, or our sign-out finished. */
  | { type: "signedOut" }
  | { type: "signOutRequested" }
  | { type: "signOutFailed" }
  /** A request came back `UNAUTHORIZED`. */
  | { type: "unauthorized" };

export const authMachine = defineMachine<AuthState, AuthEvent>({
  initial: { kind: "unknown" },
  transition(state, event) {
    switch (state.kind) {
      case "unknown":
        switch (event.type) {
          case "sessionLoaded":
            return event.session
              ? { kind: "signedIn", session: event.session }
              : { kind: "signedOut", reason: "none" };
          case "sessionChanged":
            return { kind: "signedIn", session: event.session };
          case "signedOut":
            return { kind: "signedOut", reason: "remote" };
          case "signOutRequested":
            return { kind: "signingOut", session: null };
          case "unauthorized":
            return { kind: "expired" };
          default:
            return state;
        }
      case "signedIn":
        switch (event.type) {
          // A late getSession() must not overwrite what onAuthStateChange said.
          case "sessionLoaded":
            return state;
          case "sessionChanged":
            return event.session === state.session
              ? state
              : { kind: "signedIn", session: event.session };
          case "signedOut":
            return { kind: "signedOut", reason: "remote" };
          case "signOutRequested":
            return { kind: "signingOut", session: state.session };
          case "unauthorized":
            return { kind: "expired" };
          default:
            return state;
        }
      case "signingOut":
        switch (event.type) {
          case "signedOut":
            return { kind: "signedOut", reason: "user" };
          case "signOutFailed":
            return state.session
              ? { kind: "signedIn", session: state.session }
              : { kind: "unknown" };
          // Token refreshes, repeat clicks and failing requests wait for the
          // sign-out to settle.
          default:
            return state;
        }
      case "signedOut":
        switch (event.type) {
          case "sessionChanged":
            return { kind: "signedIn", session: event.session };
          // The SDK dropped a session this tab never saw: still clear.
          case "signedOut":
            return state.reason === "none"
              ? { kind: "signedOut", reason: "remote" }
              : state;
          default:
            return state;
        }
      case "expired":
        switch (event.type) {
          case "sessionChanged":
            return { kind: "signedIn", session: event.session };
          default:
            return state;
        }
    }
  },
});

/** Maps a Supabase `onAuthStateChange` callback to an event (or none). */
export function authEventFromSupabase(
  event: string,
  session: Session | null,
): AuthEvent | null {
  if (event === "INITIAL_SESSION") return { type: "sessionLoaded", session };
  if (event === "SIGNED_OUT") return { type: "signedOut" };
  return session ? { type: "sessionChanged", session } : null;
}

/** The session to use for requests, or null when there is none. */
export function currentSession(state: AuthState): Session | null {
  return state.kind === "signedIn" ? state.session : null;
}

/** Whether entering this state should clear cached data and leave the page. */
export function endsSession(state: AuthState): boolean {
  return (
    state.kind === "expired" ||
    (state.kind === "signedOut" && state.reason !== "none")
  );
}

export {
  HOME_PATH,
  LOGIN_PATH,
  loginPath,
  safeRedirectPath,
} from "@/lib/machines/authRedirect";
