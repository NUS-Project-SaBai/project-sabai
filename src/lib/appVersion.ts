/**
 * Build-time git identity injected by next.config.ts.
 * Falls back to "dev" when the values were not available at build.
 */
export function getAppVersionLabel(): string {
  return process.env.NEXT_PUBLIC_APP_VERSION?.trim() || "dev";
}

export function getAppVersionTitle(): string {
  const sha = process.env.NEXT_PUBLIC_APP_GIT_SHA?.trim();
  const ref = process.env.NEXT_PUBLIC_APP_GIT_REF?.trim();
  const parts = [ref, sha].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : getAppVersionLabel();
}
