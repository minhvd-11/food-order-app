import { formatNumber, formatVndShort, joinVi, MONTH_CAP, monthName } from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { RecapSection } from "./RecapSection";

export function MonthlyTimeline({
  eyebrow,
  recap,
}: {
  eyebrow: string;
  recap: Pick<RecapData, "months" | "mostActiveMonths" | "highestValueMonths" | "meta">;
}) {
  const { months, mostActiveMonths, highestValueMonths, meta } = recap;
  const max = Math.max(1, ...months.map((m) => m.orderDays));
  const active = new Set(mostActiveMonths);
  const sameMonths =
    mostActiveMonths.length === highestValueMonths.length &&
    mostActiveMonths.every((m) => highestValueMonths.includes(m));

  return (
    <RecapSection
      id="timeline"
      tone="cream"
      eyebrow={eyebrow}
      title="Hành trình 12 tháng"
      doodles={["📅"]}
    >
      <p className="mb-6 text-neutral-600 dark:text-neutral-400">Số ngày ăn mỗi tháng</p>

      {/* the bars are decorative; the list below carries the same numbers */}
      <div aria-hidden="true" className="flex h-56 items-end gap-1 sm:gap-2">
        {months.map((m) => (
          <div key={m.month} className="flex h-full flex-1 flex-col items-center justify-end">
            {m.isFuture ? (
              <div className="h-6 w-full rounded-t-md border-2 border-dashed border-neutral-300 dark:border-neutral-700" />
            ) : (
              <>
                <span className="mb-1 text-xs font-semibold tabular-nums sm:text-sm">
                  {m.orderDays}
                </span>
                <div
                  className={cn(
                    "w-full rounded-t-md",
                    active.has(m.month)
                      ? "bg-red-600 dark:bg-red-500"
                      : "bg-red-200 dark:bg-red-900",
                  )}
                  style={{ height: `${Math.max(2, (m.orderDays / max) * 100)}%` }}
                />
              </>
            )}
            <span className="mt-2 text-[11px] text-neutral-500 sm:text-xs">T{m.month}</span>
          </div>
        ))}
      </div>

      <ul className="sr-only">
        {months.map((m) => (
          <li key={m.month}>
            {monthName(m.month)}:{" "}
            {m.isFuture
              ? "chưa tới"
              : `${m.orderDays} ngày ăn, ${formatVndShort(m.value)}`}
          </li>
        ))}
      </ul>

      <div className="mt-8 space-y-2 text-lg">
        {mostActiveMonths.length > 0 && (
          <p>
            Tháng sôi nổi nhất:{" "}
            <strong>{joinVi(mostActiveMonths.map(monthName), MONTH_CAP)}</strong> với{" "}
            {formatNumber(months[mostActiveMonths[0] - 1].orderDays)} ngày ăn
            {sameMonths && ", cũng là lúc bạn chịu chi nhất"}.
          </p>
        )}
        {highestValueMonths.length > 0 && !sameMonths && (
          <p>
            Tháng chịu chi nhất:{" "}
            <strong>{joinVi(highestValueMonths.map(monthName), MONTH_CAP)}</strong> với{" "}
            {formatVndShort(months[highestValueMonths[0] - 1].value)}.
          </p>
        )}
        {!meta.isYearComplete && (
          <p className="text-base text-neutral-500">
            Các cột nét đứt là những tháng chưa tới.
          </p>
        )}
      </div>
    </RecapSection>
  );
}
