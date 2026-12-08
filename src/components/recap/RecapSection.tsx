import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

// Each section gets its own background so the page reads as a sequence of
// "pages" rather than a stack of cards; every tone has a dark counterpart.
const TONES = {
  cream: "bg-[#FFFBF0] text-neutral-900 dark:bg-neutral-950 dark:text-neutral-100",
  red: "bg-red-600 text-white dark:bg-red-950 dark:text-red-50",
  amber: "bg-amber-100 text-amber-950 dark:bg-amber-950/60 dark:text-amber-50",
  ink: "bg-neutral-900 text-[#FFFBF0] dark:bg-black dark:text-neutral-100",
} as const;

export type RecapTone = keyof typeof TONES;

/** A hand-drawn looking outline, used for cards and stickers */
export const sketchy =
  "rounded-[255px_15px_225px_15px/15px_225px_15px_255px] border-2 border-current";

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
        TONES[tone],
        className,
      )}
    >
      {doodles && <Doodles items={doodles} />}
      <div className="relative mx-auto w-full max-w-3xl">
        <p className="font-hand text-xl opacity-80">{eyebrow}</p>
        <h2
          id={`${id}-title`}
          className="mt-1 text-3xl leading-tight font-black tracking-tight text-balance sm:text-5xl"
        >
          {title}
        </h2>
        <div className="mt-8 sm:mt-10">{children}</div>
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

function Doodles({ items }: { items: string[] }) {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 select-none">
      {items.slice(0, DOODLE_SPOTS.length).map((item, index) => (
        <span key={index} className={cn("absolute opacity-15", DOODLE_SPOTS[index])}>
          {item}
        </span>
      ))}
    </div>
  );
}
