"use client";

import type { CSSProperties } from "react";
import { usePathname } from "next/navigation";
import { Loader2, Music } from "lucide-react";
import { useMusic, type MusicStatus } from "@/contexts/MusicContext";
import { cn } from "@/lib/utils";

const RECAP_ROUTE = /^\/recap\/\d{4}\/?$/;

const LABELS: Record<MusicStatus, string> = {
  off: "Bật nhạc nền",
  loading: "Đang mở nhạc…",
  playing: "Tắt nhạc nền",
  paused: "Bật lại nhạc nền",
};

/** Three bouncing bars while playing; a note otherwise */
function MusicIcon({ status, className }: { status: MusicStatus; className?: string }) {
  if (status === "loading")
    return <Loader2 aria-hidden="true" className={cn("animate-spin", className)} />;
  if (status !== "playing") return <Music aria-hidden="true" className={className} />;
  return (
    <span aria-hidden="true" className={cn("flex items-end justify-center gap-[3px]", className)}>
      {[0, 1, 2].map((bar) => (
        <span
          key={bar}
          className="h-full w-[3px] origin-bottom scale-y-75 rounded-full bg-current motion-safe:animate-recap-eq"
          style={{ animationDelay: `${bar * -0.3}s` }}
        />
      ))}
    </span>
  );
}

/**
 * The floating control, on every page. It is always there on the recap, and
 * elsewhere only once the music has been started in this visit.
 */
export function MusicDock() {
  const { status, toggle } = useMusic();
  const pathname = usePathname();
  if (status === "off" && !RECAP_ROUTE.test(pathname)) return null;

  const playing = status === "playing";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={playing}
      aria-label={LABELS[status]}
      title={LABELS[status]}
      className={cn(
        "fixed right-4 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex size-12 cursor-pointer items-center justify-center rounded-full border-2 shadow-lg backdrop-blur-sm transition-transform hover:scale-105 active:scale-95",
        playing
          ? "border-recap-red/40 bg-recap-red text-white dark:border-recap-coral/40 dark:bg-recap-coral dark:text-neutral-950"
          : "border-red-200 bg-white/90 text-recap-red dark:border-red-900 dark:bg-neutral-900/90 dark:text-recap-coral",
      )}
    >
      <MusicIcon status={status} className="size-5" />
    </button>
  );
}

/** The call to action on the recap cover */
export function MusicButton({ className, style }: { className?: string; style?: CSSProperties }) {
  const { status, toggle } = useMusic();
  const playing = status === "playing";
  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={playing}
      style={style}
      className={cn(
        "inline-flex cursor-pointer items-center gap-2 rounded-full border-2 border-recap-red/30 bg-white/70 px-4 py-2 text-sm font-semibold text-recap-red transition-colors hover:bg-white dark:border-recap-coral/30 dark:bg-white/10 dark:text-recap-coral dark:hover:bg-white/15",
        className,
      )}
    >
      <MusicIcon status={status} className="size-4" />
      {playing ? "Đang phát nhạc · Tắt" : LABELS[status]}
    </button>
  );
}
