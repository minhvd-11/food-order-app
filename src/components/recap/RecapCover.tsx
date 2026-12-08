import { ChevronDown } from "lucide-react";
import Avatar from "@/app/account/avatar";
import { formatDate } from "@/lib/recap/format";
import type { RecapData } from "@/types/recap";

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
    <header className="relative flex min-h-[calc(100svh-65px)] items-center overflow-hidden bg-red-600 px-5 py-16 text-white dark:bg-red-950 dark:text-red-50">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
        <span className="absolute top-10 right-6 rotate-12 text-7xl opacity-20">🍚</span>
        <span className="absolute bottom-24 left-6 -rotate-12 text-6xl opacity-20">🥢</span>
        <span className="absolute top-1/3 left-1/2 text-8xl opacity-10">🍳</span>
      </div>

      <div className="relative mx-auto w-full max-w-3xl">
        <p className="font-hand text-2xl opacity-90">Daily Lunch Wrapped</p>
        <h1 className="mt-2 text-[clamp(5rem,22vw,11rem)] leading-[0.85] font-black tracking-tighter">
          {meta.year}
        </h1>

        <div className="mt-8 flex items-center gap-4">
          <Avatar avatarUrl={avatarUrl} name={name} size={64} />
          <div className="min-w-0">
            <p className="text-sm opacity-80">Một năm ăn trưa của</p>
            <p className="truncate text-2xl font-bold">{name}</p>
          </div>
        </div>

        <p className="mt-6 max-w-md text-lg text-pretty opacity-90">{intro}</p>

        {!meta.isYearComplete && (
          <p className="mt-4 inline-block rounded-full bg-white/15 px-3 py-1 text-sm font-medium ring-1 ring-white/30">
            Tính đến {formatDate(meta.asOfDate)}
          </p>
        )}

        <p className="mt-12 flex items-center gap-2 font-hand text-xl opacity-90">
          Cuộn xuống để xem
          <ChevronDown aria-hidden="true" className="size-5" />
        </p>
      </div>
    </header>
  );
}
