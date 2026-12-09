import { ChevronDown } from "lucide-react";
import Avatar from "@/app/account/avatar";
import { MusicButton } from "@/components/MusicControls";
import { formatDate } from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { Doodles } from "./RecapSection";

// The cover is on screen at load, so it animates with CSS (no wait for hydration)
const RISE = "motion-safe:animate-recap-rise";
const after = (ms: number) => ({ animationDelay: `${ms}ms` });

export function RecapCover({
  name,
  avatarUrl,
  meta,
  intro,
}: {
  name: string;
  avatarUrl: string | null;
  meta: RecapData["meta"];
  intro: string;
}) {
  return (
    <header className="relative flex min-h-[calc(100svh-65px)] items-center overflow-hidden bg-[#FFF4EC] px-5 py-16 text-[#2A1715] dark:bg-[#170F0E] dark:text-[#FBE9E5]">
      {/* soft glows instead of a solid red field */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-radial-[circle_at_85%_15%] from-red-300/45 via-transparent via-45% to-transparent dark:from-red-800/35"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-radial-[circle_at_10%_95%] from-amber-200/70 via-transparent via-40% to-transparent dark:from-amber-700/20"
      />
      <Doodles items={["🍚", "🥢", "🍳", "🥬"]} />

      <div className="relative mx-auto w-full max-w-3xl">
        <p className={cn(RISE, "font-hand text-2xl text-recap-red dark:text-recap-coral")}>
          Daily Lunch Wrapped
        </p>
        <h1
          style={after(80)}
          className={cn(
            RISE,
            "relative mt-2 inline-block text-[clamp(5rem,22vw,11rem)] leading-[0.85] font-black tracking-tighter text-recap-red dark:text-recap-coral",
          )}
        >
          {meta.year}
          <Squiggle />
        </h1>

        <div style={after(200)} className={cn(RISE, "mt-10 flex items-center gap-4")}>
          <Avatar avatarUrl={avatarUrl} name={name} size={64} />
          <div className="min-w-0">
            <p className="text-sm opacity-70">Một năm ăn trưa của</p>
            <p className="truncate text-2xl font-bold">{name}</p>
          </div>
        </div>

        <p style={after(300)} className={cn(RISE, "mt-6 max-w-md text-lg text-pretty opacity-80")}>
          {intro}
        </p>

        {/* Always say which days count: December is left out (RECAP_LAST_MONTH) */}
        <p
          style={after(380)}
          className={cn(
            RISE,
            "mt-4 inline-block rounded-full bg-white/70 px-3 py-1 text-sm font-medium text-red-800 ring-1 ring-red-200 dark:bg-white/10 dark:text-red-200 dark:ring-red-900",
          )}
        >
          Số liệu từ 01/01 đến {formatDate(meta.asOfDate)}
        </p>

        <div>
          <MusicButton style={after(450)} className={cn(RISE, "mt-8")} />
        </div>

        <p className="mt-10 flex items-center gap-2 font-hand text-xl text-recap-red/80 dark:text-recap-coral/80">
          Cuộn xuống để xem
          <ChevronDown aria-hidden="true" className="size-5 motion-safe:animate-bounce" />
        </p>
      </div>
    </header>
  );
}

/** A hand-drawn underline under the year */
function Squiggle() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 300 24"
      preserveAspectRatio="none"
      className="absolute -bottom-3 left-1 h-[0.14em] w-[96%] text-amber-400 dark:text-amber-500"
    >
      <path
        d="M4 16 C 40 4, 70 22, 110 12 S 180 4, 220 14 S 280 18, 296 8"
        fill="none"
        stroke="currentColor"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}
