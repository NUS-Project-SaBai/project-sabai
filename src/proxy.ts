import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import env from "./lib/envVariables";
import { traceExternalCall } from "./server/newRelicTracing";

const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Proxy to refresh Supabase auth session and enforce route protection.
 *
 * Ensures on every matched page request:
 * 1. Expired access tokens are refreshed via the refresh token
 * 2. Updated cookies are set on both request and response
 * 3. Unauthenticated users are redirected to /login (with return path)
 * 4. Authenticated users are bounced away from /login to the main app
 *
 * API routes and `/_next/data` are excluded by the matcher below:
 * - tRPC authenticates every procedure itself via `createContext`/`isAuthed`,
 *   so running `getUser()` again in the proxy would double the auth latency of
 *   every data request.
 * - `/_next/data` only carries the static page shell (all page data is fetched
 *   client-side through tRPC), so validating it adds a round-trip to every
 *   client-side navigation without protecting any data.
 */
export async function proxy(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        // Set on request so downstream server components see fresh cookies
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        // Re-create response so the browser also receives the updated cookies
        supabaseResponse = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          supabaseResponse.cookies.set(name, value, options),
        );
      },
    },
  });

  // getClaims() verifies the JWT locally for projects using asymmetric
  // signing keys, falling back to the Auth server for legacy symmetric keys.
  // It also refreshes an expiring session and updates the response cookies.
  const { data: claimsData } = await traceExternalCall(
    "Supabase/Auth/refresh",
    () => supabase.auth.getClaims(),
  );
  const user = claimsData?.claims?.sub
    ? { id: claimsData.claims.sub }
    : null;

  // Use request.nextUrl (NextURL object) throughout — never request.url (plain string)
  const { pathname } = request.nextUrl;
  const isLoginRoute = pathname === "/login";

  // Unauthenticated: redirect to /login, preserving the intended destination
  if (!user && !isLoginRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = ""; // clear current route's params before setting redirectTo
    loginUrl.searchParams.set("redirectTo", pathname + request.nextUrl.search); // preserve full intended destination (including query)
    return NextResponse.redirect(loginUrl);
  }

  // Authenticated: bounce away from /login straight to the first data page.
  if (user && isLoginRoute) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/patient";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match page requests only, skipping:
     * - _next/static (JS/CSS bundles)
     * - _next/image (image optimisation)
     * - _next/data (client-side page shell)
     * - api (tRPC and API routes authenticate themselves)
     * - favicon.ico
     * - Public assets (images, SVGs, etc.)
     *
     * This prevents the proxy from adding a Supabase auth round-trip to data
     * requests and client-side navigation, which would otherwise slow down
     * every page load twice over.
     */
    "/((?!_next/static|_next/image|_next/data|api/|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
