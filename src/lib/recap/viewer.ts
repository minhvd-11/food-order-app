// Server only: who is looking at the recap, from the Supabase session alone.
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { resolveRecapProfile } from "./resolveProfile";

const profileFields = { id: true, name: true, avatarUrl: true } as const;

/** The signed-in user and their ordering profile (null when they have none), or null */
export async function getRecapViewer() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const profile = await resolveRecapProfile(user, {
    byId: (id) => prisma.user.findUnique({ where: { id }, select: profileFields }),
    byEmail: (email) => prisma.user.findUnique({ where: { email }, select: profileFields }),
  });
  return { user, profile };
}
