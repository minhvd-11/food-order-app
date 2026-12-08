import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RecapNoProfile } from "@/components/recap/RecapNoProfile";
import { RecapStory } from "@/components/recap/RecapStory";
import { prisma } from "@/lib/prisma";
import { getAnnualRecap } from "@/lib/recap/getAnnualRecap";
import { resolveRecapProfile } from "@/lib/recap/resolveProfile";
import { vietnamDateKey } from "@/lib/recap/time";
import { parseRecapYear } from "@/lib/recap/year";
import { createClient } from "@/lib/supabase/server";

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const year = parseRecapYear((await params).year, vietnamDateKey());
  return {
    title: year ? `Daily Lunch Wrapped ${year}` : "Daily Lunch",
    // A personal page: keep it out of search results
    robots: { index: false, follow: false },
  };
}

const profileFields = { id: true, name: true, avatarUrl: true } as const;

export default async function RecapPage({ params }: Props) {
  const now = new Date();
  const year = parseRecapYear((await params).year, vietnamDateKey(now));
  if (year === null) notFound();

  // Identity comes only from the Supabase session, never from the URL
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect(`/login?next=/recap/${year}`);

  const profile = await resolveRecapProfile(user, {
    byId: (id) => prisma.user.findUnique({ where: { id }, select: profileFields }),
    byEmail: (email) => prisma.user.findUnique({ where: { email }, select: profileFields }),
  });
  if (!profile) return <RecapNoProfile year={year} />;

  const recap = await getAnnualRecap(profile.id, year, now);

  return <RecapStory name={profile.name} avatarUrl={profile.avatarUrl} recap={recap} />;
}
