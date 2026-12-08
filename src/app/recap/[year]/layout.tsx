import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import { vietnamDateKey } from "@/lib/recap/time";
import { parseRecapYear } from "@/lib/recap/year";

// Checked outside the loading boundary, so an unknown year gets a real 404
// status instead of a streamed not-found page
export default async function RecapYearLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ year: string }>;
}) {
  if (parseRecapYear((await params).year, vietnamDateKey()) === null) notFound();
  return children;
}
