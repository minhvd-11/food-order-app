// Where to send someone after they log in. Only paths on this site are
// allowed: "//host", "/\host" or "/<tab>/host" (browsers drop tabs and
// newlines from URLs) would let a crafted link bounce users elsewhere.
const BASE = "http://local.invalid";

export function safeNextPath(value: unknown): string {
  if (typeof value !== "string" || !value.startsWith("/")) return "/";

  // Resolve it the way a browser would, and keep it only if it stays on this site
  let url: URL;
  try {
    url = new URL(value, BASE);
  } catch {
    return "/";
  }
  if (url.origin !== BASE) return "/";
  // Dot segments can still resolve to a "//host" path ("/.//evil.com"), which
  // a redirect would send to another site
  if (url.pathname.startsWith("//")) return "/";
  return `${url.pathname}${url.search}${url.hash}`;
}

/**
 * Carries the post-login path through Google sign-in, so the OAuth redirect
 * URL registered in Supabase stays unchanged.
 */
export const LOGIN_NEXT_COOKIE = "login_next";
