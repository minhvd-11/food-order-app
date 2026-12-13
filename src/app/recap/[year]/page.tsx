import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RecapNoProfile } from "@/components/recap/RecapNoProfile";
import { RecapStory } from "@/components/recap/RecapStory";
import { getAccess } from "@/lib/auth/access";
import { hasAccess } from "@/lib/roles";
import { loadWishesSafely } from "@/lib/prisma/recapWish";
import { getAnnualRecap } from "@/lib/recap/getAnnualRecap";
import { vietnamDateKey } from "@/lib/recap/time";
import { getRecapViewer } from "@/lib/recap/viewer";
import { parseRecapYear } from "@/lib/recap/year";

type Props = { params: Promise<{ year: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const year = parseRecapYear((await params).year, vietnamDateKey());
  return {
    title: year ? `Daily Lunch Wrapped ${year}` : "Daily Lunch",
    // A personal page: keep it out of search results
    robots: { index: false, follow: false },
  };
}

export default async function RecapPage({ params }: Props) {
  const now = new Date();
  const year = parseRecapYear((await params).year, vietnamDateKey(now));
  if (year === null) notFound();

  // Identity comes only from the Supabase session, never from the URL
  const viewer = await getRecapViewer();
  if (!viewer) redirect(`/login?next=/recap/${year}`);
  const { profile } = viewer;
  if (!profile) return <RecapNoProfile year={year} />;

  const [recap, wishes, access] = await Promise.all([
    getAnnualRecap(profile.id, year, now),
    loadWishesSafely(year, profile.id),
    getAccess(),
  ]);

  return (
    <RecapStory
      name={profile.name}
      avatarUrl={profile.avatarUrl}
      recap={recap}
      wishes={wishes}
      canModerate={hasAccess(access?.level, "admin")}
    />
  );
}
