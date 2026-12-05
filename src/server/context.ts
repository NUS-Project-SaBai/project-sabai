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
 * tRPC request context, authenticated from the Supabase session cookies.
 * Takes only req and res so plain API routes (e.g. /api/referrals/[id]/pdf)
 * can build one too.
 */
export const createContext = async ({
  req,
  res,
}: Pick<CreateNextContextOptions, "req" | "res">) => {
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

  // getClaims() verifies the JWT locally for asymmetric signing keys and falls
  // back to the Auth server for legacy symmetric keys.
  const { data: claimsData } = await traceExternalCall(
    "Supabase/Auth/verify",
    () => supabase.auth.getClaims(),
  );
  const userId = claimsData?.claims?.sub;

  return {
    req,
    res,
    // isAuthed resolves the matching public.users row.
    user: userId ? { id: userId } : null,
  };
};

export type Context = Awaited<ReturnType<typeof createContext>>;
