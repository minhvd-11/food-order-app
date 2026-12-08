import Link from "next/link";
import { displayFoodName } from "@/lib/recap/foodName";
import { formatNumber, formatVndShort } from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { describePersonality } from "./personalityCopy";
import { RecapSection, sketchy } from "./RecapSection";

export function RecapClosing({
  eyebrow,
  name,
  recap,
}: {
  eyebrow: string;
  name: string;
  recap: RecapData;
}) {
  const { year } = recap.meta;
  const top = recap.topFoods[0];
  const personality = recap.personality
    ? describePersonality(recap.personality, recap)
    : null;

  const summary =
    `Năm ${year}, bạn đã ăn trưa cùng Daily Lunch ${formatNumber(recap.totals.orderDays)} ngày` +
    (recap.totals.uniqueFoods
      ? `, thử ${formatNumber(recap.totals.uniqueFoods)} món khác nhau`
      : "") +
    (top ? ` và vẫn thương nhất ${displayFoodName(top.name)}.` : ".");

  const facts = [
    { label: "Ngày ăn", value: formatNumber(recap.totals.orderDays) },
    { label: "Tổng giá trị đơn", value: formatVndShort(recap.totals.orderValue) },
    ...(top ? [{ label: "Món ruột", value: displayFoodName(top.name) }] : []),
  ];

  return (
    <RecapSection
      id="closing"
      tone="amber"
      eyebrow={eyebrow}
      title={`Hẹn gặp lại ${year + 1}`}
      doodles={["👋", "🍚"]}
    >
      <p className="max-w-xl text-xl text-pretty">{summary}</p>

      <article
        aria-label="Thẻ tóm tắt"
        className={cn(
          sketchy,
          "mt-10 max-w-md rotate-1 border-amber-950 bg-white p-6 text-neutral-900 shadow-xl dark:border-amber-200 dark:bg-neutral-900 dark:text-neutral-100",
        )}
      >
        <p className="font-hand text-lg text-red-600 dark:text-red-400">
          Daily Lunch Wrapped {year}
        </p>
        <p className="mt-1 truncate text-2xl font-black">{name}</p>
        {personality && (
          <p className="mt-1 text-neutral-600 dark:text-neutral-400">
            {personality.emoji} {personality.label}
          </p>
        )}
        <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-3">
          {facts.map((fact, index) => (
            <div key={fact.label} className={cn(index === 2 && "col-span-2")}>
              <dt className="text-xs tracking-wide text-neutral-500 uppercase">{fact.label}</dt>
              <dd className="text-xl font-bold break-words">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </article>

      <Link
        href="/"
        className="mt-10 inline-block font-semibold underline decoration-2 underline-offset-4"
      >
        Về trang đặt cơm hôm nay
      </Link>
    </RecapSection>
  );
}
