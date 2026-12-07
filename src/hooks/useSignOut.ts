import { useSession } from "@/lib/context/SessionContext";

/**
 * Signs out. The session provider (see `authMachine`) runs the request once,
 * even on a double click, then drops the query cache, the recent patients and
 * the selected village before going to the login page: devices are shared, so
 * the next user must not see the previous user's patients.
 */
export function useSignOut(): () => void {
  return useSession().signOut;
}

/** Whether a sign-out is running (to disable the button meanwhile). */
export function useSigningOut(): boolean {
  return useSession().state.kind === "signingOut";
}
