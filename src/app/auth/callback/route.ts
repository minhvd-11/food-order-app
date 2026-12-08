// app/auth/callback/route.ts
import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createClient } from "@/lib/supabase/server";
import { syncUserWithPrisma } from "@/lib/prisma/syncUser";
import { LOGIN_NEXT_COOKIE, safeNextPath } from "@/lib/safeNext";

export async function GET(request: Request) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");
  // set by loginWithGoogle when the user came from a page such as /recap/2026
  const cookieStore = await cookies();
  const next = safeNextPath(
    searchParams.get("next") ?? cookieStore.get(LOGIN_NEXT_COOKIE)?.value,
  );
  cookieStore.delete(LOGIN_NEXT_COOKIE);

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data?.user) {
      await syncUserWithPrisma(data.user);

      const forwardedHost = request.headers.get("x-forwarded-host");
      const isLocalEnv = process.env.NODE_ENV === "development";

      const redirectUrl =
        isLocalEnv && origin
          ? `${origin}${next}`
          : forwardedHost
          ? `https://${forwardedHost}${next}`
          : `${origin}${next}`;

      return NextResponse.redirect(redirectUrl);
    }
  }

  return NextResponse.redirect(`${origin}/auth/auth-code-error`);
}
