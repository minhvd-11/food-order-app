"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { isRecapPromoActive, RECAP_PATH, RECAP_PROMO } from "@/lib/recap/promo";
import { sketchy } from "./RecapSection";

const noSubscribe = () => () => {};

/**
 * Whether to advertise the recap. The home page and the navbar can be
 * prerendered at build time, so the server snapshot is always false and the
 * browser's clock decides after hydration; this avoids a hydration mismatch.
 */
export function useRecapPromo() {
  return useSyncExternalStore(noSubscribe, () => isRecapPromoActive(), () => false);
}

/** The home page banner (plan 8.4) */
export function RecapBanner() {
  const show = useRecapPromo();
  if (!show) return null;

  return (
    <Link
      href={RECAP_PATH}
      className={cn(
        "group mx-auto mt-2 flex max-w-xl items-center gap-4 bg-red-600 px-5 py-4 text-left text-white shadow-md transition-transform hover:-rotate-1 focus-visible:-rotate-1 dark:bg-red-950 dark:text-red-50",
        sketchy,
      )}
    >
      <span aria-hidden="true" className="text-4xl">
        🎁
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-hand text-lg opacity-90">Daily Lunch Wrapped</span>
        <span className="block text-lg leading-snug font-bold">
          Recap {RECAP_PROMO.year} của bạn đã sẵn sàng
        </span>
      </span>
      <ArrowRight
        aria-hidden="true"
        className="size-6 shrink-0 transition-transform group-hover:translate-x-1"
      />
    </Link>
  );
}
