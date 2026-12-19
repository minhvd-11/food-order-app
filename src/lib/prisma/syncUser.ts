// Server only: the profile of a signed-in account, made on its first sign-in.
import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma";
import type { User } from "@supabase/supabase-js";
import { emailLocalPart, pickShortName } from "@/lib/guestLink";

// Two sign-ins racing for the same free shortName: try again a few times
const CREATE_ATTEMPTS = 3;

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

/**
 * Makes or refreshes the profile of a signed-in account. Called from the
 * OAuth callback and, for an account left without one, from /account.
 *
 * A new profile always gets made: its shortName is the email's local part, or
 * "<local part>-2" (and so on) when a guest or another account already holds
 * it. The guest is never taken over here, since anyone can sign in with any
 * Google account: an admin links it on /admin, and the account then takes the
 * plain shortName back.
 */
export async function syncUserWithPrisma(user: User): Promise<void> {
  if (!user.email) return;
  const { id, email, user_metadata } = user;
  const avatarUrl: string | null = user_metadata?.avatar_url || null;

  try {
    const existing = await prisma.user.findUnique({
      where: { id },
      select: { id: true },
    });
    if (existing) {
      // The name is taken from Google only once: after that it is the one the
      // person set on /account, which a sign-in must not overwrite
      await prisma.user.update({ where: { id }, data: { email, avatarUrl } });
      return;
    }

    // Another profile with this email: the Supabase account was made again
    // with a new id. Linking them needs a person, so say so loudly.
    const sameEmail = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (sameEmail) {
      console.error(
        "[syncUser] email already belongs to another profile; not creating one",
        { userId: id, profileId: sameEmail.id },
      );
      return;
    }

    const name: string =
      user_metadata?.full_name || email.split("@")[0] || "Người dùng";
    const base = emailLocalPart(email);

    for (let attempt = 1; attempt <= CREATE_ATTEMPTS; attempt++) {
      const taken = await prisma.user.findMany({
        where: { shortName: { startsWith: base, mode: "insensitive" } },
        select: { shortName: true },
      });
      const shortName = pickShortName(base, taken.map((u) => u.shortName));
      try {
        await prisma.user.create({
          data: { id, email, name, avatarUrl, shortName },
        });
        if (shortName !== base) {
          console.info("[syncUser] shortName taken, used a suffix", {
            userId: id,
            wanted: base,
            got: shortName,
          });
        }
        return;
      } catch (err) {
        if (!isUniqueViolation(err)) throw err;
        // A second sign-in of the same account made the profile meanwhile
        if (await prisma.user.findUnique({ where: { id }, select: { id: true } })) return;
        // Otherwise someone took this shortName meanwhile: pick again
        if (attempt === CREATE_ATTEMPTS) throw err;
      }
    }
  } catch (err) {
    console.error("[syncUser] failed to sync the profile", { userId: id }, err);
  }
}
