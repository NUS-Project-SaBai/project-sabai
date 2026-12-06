import { useCallback, useContext } from "react";
import { useRouter } from "next/router";
import { QueryClientContext } from "@tanstack/react-query";
import { clearRecentPatients } from "@/hooks/useRecentPatients";
import { paths } from "@/utils/paths";

/**
 * Signs out, then drops the query cache and the recent-patients list before
 * going to the login page: devices are shared, so the next user must not see
 * the previous user's patients.
 */
export function useSignOut() {
  const router = useRouter();
  // Unlike useQueryClient(), doesn't throw without a provider (e.g. in tests).
  const queryClient = useContext(QueryClientContext);

  return useCallback(async () => {
    // Imported on demand to keep Supabase out of the initial bundle.
    const { supabase } = await import("@/lib/supabaseClient");
    await supabase.auth.signOut();
    queryClient?.clear();
    clearRecentPatients();
    router.push(paths.login());
  }, [queryClient, router]);
}
