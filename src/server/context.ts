import { type CreateNextContextOptions } from "@trpc/server/adapters/next";
import {
  createServerClient,
  parseCookieHeader,
  serializeCookieHeader,
} from "@supabase/ssr";
import env from "@/lib/envVariables";
import { traceExternalCall } from "@/server/newRelicTracing";

const supabaseUrl = env.NEXT_PUBLIC_SUPABASE_URL;
const supabasePublishableKey = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Creates the request context for the tRPC server.
 * Uses HttpOnly cookies for authentication (more secure than Bearer tokens).
 *
 * Takes only req and res, so plain API routes can build a context too
 * (see /api/referrals/[id]/pdf).
 */
export const createContext = async ({
  req,
  res,
}: Pick<CreateNextContextOptions, "req" | "res">) => {
  // Create a Supabase client that reads/writes cookies from the request/response
  const supabase = createServerClient(supabaseUrl, supabasePublishableKey, {
    cookies: {
      getAll() {
        return parseCookieHeader(req.headers.cookie ?? "").filter(
          (cookie): cookie is { name: string; value: string } =>
            cookie.value !== undefined,
        );
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value, options }) => {
          res.appendHeader(
            "Set-Cookie",
            serializeCookieHeader(name, value, options),
          );
        });
      },
    },
  });

  // getClaims() verifies the JWT locally when the project uses asymmetric
  // signing keys (no Auth round-trip) and refreshes an expiring session first.
  // It falls back to the same server validation as getUser() for legacy
  // symmetric keys, so this is safe for both configurations.
  const { data: claimsData } = await traceExternalCall(
    "Supabase/Auth/verify",
    () => supabase.auth.getClaims(),
  );
  const userId = claimsData?.claims?.sub;

  return {
    req,
    res,
    // Only the auth user id is needed downstream; the public.users row is
    // resolved by the isAuthed middleware.
    user: userId ? { id: userId } : null,
  };
};

export type Context = Awaited<ReturnType<typeof createContext>>;
