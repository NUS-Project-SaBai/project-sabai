import { NextResponse, type NextRequest } from "next/server";

const CANONICAL_ORIGIN = "https://projectsabai.app";

/**
 * Permanently redirect every matched request to the canonical homepage.
 * Paths differ on the new host, so the request path is not preserved.
 */
export function proxy(_request: NextRequest) {
  return NextResponse.redirect(CANONICAL_ORIGIN, 308);
}

export const config = {
  matcher: [
    /*
     * Match page requests only, skipping:
     * - _next/static (JS/CSS bundles)
     * - _next/image (image optimisation)
     * - _next/data (client-side page shell)
     * - favicon.ico
     * - Public assets (images, SVGs, etc.)
     *
     * next.config redirects cover API and remaining paths.
     */
    "/((?!_next/static|_next/image|_next/data|favicon\\.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
