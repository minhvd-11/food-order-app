import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Reveal } from "./motion";

// Each section gets its own background so the page reads as a sequence of
// "pages" rather than a stack of cards. The tones are soft paper colours, with
// red kept for ink and accents; every tone has a dark counterpart.
const TONES = {
  cream: {
    surface: "bg-[#FFFBF0] text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100",
    accent: "text-recap-red dark:text-recap-coral",
  },
  blush: {
    surface: "bg-[#FCEDE8] text-[#3B1512] dark:bg-[#1E1413] dark:text-[#FBE9E5]",
    accent: "text-recap-red dark:text-recap-coral",
  },
  amber: {
    surface: "bg-[#FBF1DC] text-[#3A2A0F] dark:bg-[#1C1710] dark:text-[#FBF1DC]",
    accent: "text-recap-red dark:text-recap-coral",
  },
  ink: {
    surface: "bg-[#2B2523] text-[#FFF8EE] dark:bg-[#141110] dark:text-neutral-100",
    accent: "text-recap-coral",
  },
} as const;

export type RecapTone = keyof typeof TONES;

export function RecapSection({
  id,
  tone,
  eyebrow,
  title,
  children,
  doodles,
  className,
}: {
  id: string;
  tone: RecapTone;
  eyebrow: string;
  title: ReactNode;
  children: ReactNode;
  /** Decorative emoji scattered in the background */
  doodles?: string[];
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-title`}
      className={cn(
        "relative flex min-h-[85svh] items-center overflow-hidden px-5 py-20 sm:py-24",
        TONES[tone].surface,
        className,
      )}
    >
      {doodles && <Doodles items={doodles} />}
      <div className="relative mx-auto w-full max-w-3xl">
        <Reveal>
          <p className={cn("font-hand text-xl", TONES[tone].accent)}>{eyebrow}</p>
          <h2
            id={`${id}-title`}
            className="mt-1 text-3xl leading-tight font-black tracking-tight text-balance sm:text-5xl"
          >
            {title}
          </h2>
        </Reveal>
        <Reveal className="mt-8 sm:mt-10" delay={0.12} y={16}>
          {children}
        </Reveal>
      </div>
    </section>
  );
}

const DOODLE_SPOTS = [
  "top-8 right-6 rotate-12 text-6xl",
  "bottom-10 left-4 -rotate-12 text-5xl",
  "top-1/3 -left-3 rotate-6 text-4xl",
  "bottom-1/4 right-2 -rotate-6 text-5xl",
];

export function Doodles({ items }: { items: string[] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
      {items.slice(0, DOODLE_SPOTS.length).map((item, index) => (
        <span
          key={index}
          className={cn(
            "absolute opacity-20 motion-safe:animate-recap-float dark:opacity-15",
            DOODLE_SPOTS[index],
          )}
          style={{ animationDelay: `${index * -2.5}s` }}
        >
          {item}
        </span>
      ))}
    </div>
  );
}
