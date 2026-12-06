/**
 * Where login sends the user back to. Pure and import-free so the proxy
 * (middleware) can use it without pulling in React.
 */

export const LOGIN_PATH = "/login";
export const HOME_PATH = "/patient";

/**
 * A `redirectTo` value that is safe to navigate to after login: a path on
 * this site (not `//evil.com`, `https://…` or `/\evil.com`), never the login
 * page itself. Anything else gives `fallback`.
 */
export function safeRedirectPath(value: unknown, fallback = HOME_PATH): string {
  if (typeof value !== "string") return fallback;
  if (!value.startsWith("/") || value.startsWith("//")) return fallback;
  // Browsers treat "\" as "/" in URLs, so "/\evil.com" is protocol-relative.
  // eslint-disable-next-line no-control-regex
  if (/[\\\u0000-\u001f]/.test(value)) return fallback;
  let url: URL;
  try {
    url = new URL(value, "http://sabai.invalid");
  } catch {
    return fallback;
  }
  if (url.origin !== "http://sabai.invalid") return fallback;
  if (url.pathname === LOGIN_PATH || url.pathname.startsWith(`${LOGIN_PATH}/`))
    return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}

/** The login page, coming back to `returnTo` (when safe) after signing in. */
export function loginPath(returnTo?: string): string {
  if (returnTo === undefined) return LOGIN_PATH;
  const safe = safeRedirectPath(returnTo, "");
  return safe
    ? `${LOGIN_PATH}?redirectTo=${encodeURIComponent(safe)}`
    : LOGIN_PATH;
}
