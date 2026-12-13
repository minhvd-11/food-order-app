// Server only: the signed-in account's access level, from the Supabase session
// and the role stored on its profile. Every admin page, API route and server
// action checks access here; the client only uses it to hide buttons.
import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { NextResponse } from "next/server";
import type { User } from "@supabase/supabase-js";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { accessLevelFor, hasAccess, isOwnerEmail, type AccessLevel } from "@/lib/roles";

export type Access = { user: User; level: AccessLevel };

/** The signed-in account and its access level, or null when signed out */
export const getAccess = cache(async (): Promise<Access | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  // The owner needs no lookup, so it keeps access even if the profile is missing
  if (isOwnerEmail(user.email)) return { user, level: "owner" };

  // Roles live on the profile, keyed by the Supabase user id (see syncUserWithPrisma)
  const profile = await prisma.user.findUnique({
    where: { id: user.id },
    select: { role: true },
  });
  return { user, level: accessLevelFor(user.email, profile?.role) };
});

/**
 * For route handlers: the caller's access when it is at least `min`,
 * otherwise the 401/403 response to return.
 */
export async function requireApiAccess(
  min: AccessLevel,
): Promise<Access | NextResponse> {
  const access = await getAccess();
  if (!access) {
    return NextResponse.json(
      { message: "Bạn cần đăng nhập", error: "Bạn cần đăng nhập" },
      { status: 401 },
    );
  }
  if (!hasAccess(access.level, min)) {
    return NextResponse.json(
      { message: "Bạn không có quyền làm việc này", error: "Bạn không có quyền làm việc này" },
      { status: 403 },
    );
  }
  return access;
}

/**
 * For pages: signed-out visitors go to login (and come back to `path`), and
 * accounts below `min` get a 404, so the page does not reveal it exists.
 */
export async function requirePageAccess(
  min: AccessLevel,
  path: string,
): Promise<Access> {
  const access = await getAccess();
  if (!access) redirect(`/login?next=${path}`);
  if (!hasAccess(access.level, min)) notFound();
  return access;
}
