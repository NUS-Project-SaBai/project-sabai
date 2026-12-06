import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import env from "./lib/envVariables";
import { traceExternalCall } from "./server/newRelicTracing";
import { safeRedirectPath } from "./lib/machines/authRedirect";

const SUPABASE_URL = env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_PUBLISHABLE_KEY = env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

/**
 * Refreshes the Supabase session on page requests, redirects signed-out users
 * to /login (keeping the return path) and signed-in users away from /login.
 *
 * API routes and `/_next/data` are excluded by the matcher: tRPC authenticates
 * every procedure itself, and page data is only ever fetched through tRPC, so
 * checking them here would just add an auth round-trip.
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

  // getClaims() verifies the JWT locally for asymmetric signing keys (falling
  // back to the Auth server for legacy symmetric keys) and refreshes an
  // expiring session, updating the response cookies.
  const { data: claimsData } = await traceExternalCall(
    "Supabase/Auth/refresh",
    () => supabase.auth.getClaims(),
  );
  const isSignedIn = Boolean(claimsData?.claims?.sub);

  // Use request.nextUrl (NextURL object) throughout — never request.url (plain string)
  const { pathname } = request.nextUrl;
  const isLoginRoute = pathname === "/login";

  if (!isSignedIn && !isLoginRoute) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.search = "";
    loginUrl.searchParams.set("redirectTo", pathname + request.nextUrl.search);
    return NextResponse.redirect(loginUrl);
  }

  if (isSignedIn && isLoginRoute) {
    // Already signed in: go where the login would have gone (same-site paths
    // only), or home.
    const target = safeRedirectPath(
      request.nextUrl.searchParams.get("redirectTo"),
    );
    return NextResponse.redirect(new URL(target, request.nextUrl.origin));
  }

  return supabaseResponse;
}

export const config = {
  matcher: [
    // Page requests only: skips _next/static, _next/image, _next/data, api/,
    // favicon.ico and public image assets.
    "/((?!_next/static|_next/image|_next/data|api/|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
