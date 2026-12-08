// Where to send someone after they log in. Only paths on this site are
// allowed: "//host" or "/\host" would let a crafted link bounce users elsewhere.
export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return "/";
  if (!value.startsWith("/") || value.startsWith("//") || value.startsWith("/\\")) {
    return "/";
  }
  return value;
}

/**
 * Carries the post-login path through Google sign-in, so the OAuth redirect
 * URL registered in Supabase stays unchanged.
 */
export const LOGIN_NEXT_COOKIE = "login_next";
