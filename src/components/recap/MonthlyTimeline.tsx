import { formatNumber, formatVndShort, joinVi, MONTH_CAP, monthName } from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { GrowBar } from "./motion";
import { RecapSection } from "./RecapSection";

export function MonthlyTimeline({
  eyebrow,
  recap,
}: {
  eyebrow: string;
  recap: Pick<RecapData, "meta" | "months" | "mostActiveMonths" | "highestValueMonths">;
}) {
  const { meta, months, mostActiveMonths, highestValueMonths } = recap;
  const max = Math.max(1, ...months.map((m) => m.orderDays));
  const active = new Set(mostActiveMonths);
  const richest = new Set(highestValueMonths);
  const sameMonths =
    mostActiveMonths.length === highestValueMonths.length &&
    mostActiveMonths.every((m) => highestValueMonths.includes(m));

  return (
    <RecapSection
      id="timeline"
      tone="cream"
      eyebrow={eyebrow}
      title={`Hành trình ${meta.year}`}
      doodles={["📅"]}
    >
      <p className="mb-6 text-neutral-600 dark:text-neutral-400">Số ngày ăn mỗi tháng</p>

      {/* the bars are decorative; the list below carries the same numbers */}
      <div aria-hidden="true" className="flex gap-1 pt-12 sm:gap-2">
        {months.map((m, index) => (
          <div key={m.month} className="flex flex-1 flex-col items-center">
            {/* the plot area has a fixed height, so bar heights stay proportional */}
            <div className="flex h-44 w-full items-end">
              {m.isFuture ? (
                <div className="h-6 w-full rounded-t-md border-2 border-dashed border-neutral-300 dark:border-neutral-700" />
              ) : (
                <div
                  className="relative w-full"
                  style={{ height: `${Math.max(2, (m.orderDays / max) * 100)}%` }}
                >
                  <span
                    className={cn(
                      "absolute bottom-full left-1/2 mb-1 flex -translate-x-1/2 flex-col items-center text-xs font-semibold whitespace-nowrap tabular-nums sm:text-sm",
                      active.has(m.month) && "text-recap-red dark:text-recap-coral",
                    )}
                  >
                    {!sameMonths && richest.has(m.month) && <span>💰</span>}
                    {m.orderDays}
                  </span>
                  <GrowBar
                    delay={index * 0.04}
                    height="100%"
                    className={cn(
                      "w-full rounded-t-md",
                      active.has(m.month)
                        ? "bg-recap-red/90 dark:bg-recap-coral"
                        : "bg-[#F6D3C9] dark:bg-[#4A2620]",
                    )}
                  />
                </div>
              )}
            </div>
            <span className="mt-2 text-[11px] text-neutral-500 sm:text-xs">T{m.month}</span>
          </div>
        ))}
      </div>

      <ul className="sr-only">
        {months.map((m) => (
          <li key={m.month}>
            {monthName(m.month)}:{" "}
            {m.isFuture ? "chưa tới" : `${m.orderDays} ngày ăn, ${formatVndShort(m.value)}`}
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
            <span aria-hidden="true">💰 </span>Tháng chịu chi nhất:{" "}
            <strong>{joinVi(highestValueMonths.map(monthName), MONTH_CAP)}</strong> với{" "}
            {formatVndShort(months[highestValueMonths[0] - 1].value)}.
          </p>
        )}
        {months.some((m) => m.isFuture) && (
          <p className="text-base text-neutral-500">Các cột nét đứt là những tháng chưa tới.</p>
        )}
      </div>
    </RecapSection>
  );
}
