import { isoWeekday } from "@/lib/recap/time";
import {
  formatDayMonth,
  formatTime,
  formatVndShort,
  joinVi,
  monthName,
  WEEKDAY_CAP,
  weekdayName,
} from "@/lib/recap/format";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { CountUp, Stagger, StaggerItem } from "./motion";
import { RecapSection } from "./RecapSection";

const WEEKDAY_HEADERS = ["T2", "T3", "T4", "T5", "T6", "T7", "CN"];

const CELL_STYLES = {
  ordered: "bg-recap-coral",
  streak: "bg-amber-300",
  open: "ring-1 ring-stone-500 ring-inset",
  closed: "bg-white/[0.07]",
  future: "",
};

type Cell = {
  key: string;
  state: "ordered" | "open" | "closed" | "future";
  label: string;
  /** Part of the longest streak */
  streak?: boolean;
};

export function HabitHeatmap({
  eyebrow,
  recap,
}: {
  eyebrow: string;
  recap: Pick<
    RecapData,
    | "meta"
    | "totals"
    | "serviceDays"
    | "dailyActivity"
    | "longestStreak"
    | "mostCommonWeekdays"
    | "weekdays"
    | "orderTime"
  >;
}) {
  const { meta, totals, longestStreak, mostCommonWeekdays, weekdays, orderTime } = recap;
  const open = new Set(recap.serviceDays);
  const year = meta.year;
  const inStreak = (key: string) =>
    !!longestStreak && key >= longestStreak.start && key <= longestStreak.end;

  const months = Array.from({ length: meta.lastMonth }, (_, index) => {
    const month = index + 1;
    const prefix = `${year}-${String(month).padStart(2, "0")}`;
    const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
    const cells: Cell[] = Array.from({ length: daysInMonth }, (_, d) => {
      const key = `${prefix}-${String(d + 1).padStart(2, "0")}`;
      const activity = recap.dailyActivity[key];
      if (activity) {
        return {
          key,
          state: "ordered",
          label: `${formatDayMonth(key)}: bạn đặt cơm (${formatVndShort(activity.value)})`,
          streak: inStreak(key),
        };
      }
      if (key > meta.asOfDate) return { key, state: "future", label: "" };
      return open.has(key)
        ? { key, state: "open", label: `${formatDayMonth(key)}: bếp mở, bạn không đặt` }
        : { key, state: "closed", label: `${formatDayMonth(key)}: bếp nghỉ` };
    });
    return {
      month,
      offset: isoWeekday(`${prefix}-01`) - 1,
      cells,
      ordered: cells.filter((c) => c.state === "ordered").length,
      open: cells.filter((c) => c.state !== "closed" && c.state !== "future").length,
      isFuture: `${prefix}-01` > meta.asOfDate,
    };
  });

  const stats = [
    { label: "Ngày ăn", value: <CountUp value={totals.orderDays} /> },
    longestStreak && {
      label: "Chuỗi đặt cơm dài nhất",
      value: (
        <>
          <CountUp value={longestStreak.length} /> ngày
        </>
      ),
      hint: `${formatDayMonth(longestStreak.start)} – ${formatDayMonth(longestStreak.end)}`,
    },
    mostCommonWeekdays.length > 0 && {
      label: "Ngày hay ăn nhất",
      value: joinVi(mostCommonWeekdays.map(weekdayName), WEEKDAY_CAP),
      hint: `${weekdays[mostCommonWeekdays[0] - 1].orderDays} ngày`,
    },
    orderTime.medianMinutes !== null && {
      label: "Thường chốt món lúc",
      value: formatTime(orderTime.medianMinutes),
    },
  ].filter(Boolean) as { label: string; value: ReactNode; hint?: string }[];

  return (
    <RecapSection
      id="habit"
      tone="ink"
      eyebrow={eyebrow}
      title="Thói quen ăn trưa"
      doodles={["🔥", "⏰"]}
    >
      <dl className="grid grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4">
        {stats.map((stat) => (
          <div key={stat.label}>
            <dt className="text-sm text-stone-400">{stat.label}</dt>
            <dd className="mt-1 text-2xl font-black tracking-tight sm:text-3xl">{stat.value}</dd>
            {stat.hint && <dd className="text-sm text-stone-400">{stat.hint}</dd>}
          </div>
        ))}
      </dl>

      {/* months come in one by one; the ~365 cells themselves stay plain DOM */}
      <Stagger
        stagger={0.05}
        className="mt-10 grid grid-cols-3 gap-x-4 gap-y-6 sm:grid-cols-4 lg:grid-cols-6"
      >
        {months.map((m) => (
          <StaggerItem as="figure" key={m.month} className={cn(m.isFuture && "[&>*]:opacity-40")}>
            <figcaption className="mb-1.5 text-xs font-semibold">
              {monthName(m.month)}
              <span className="sr-only">
                {m.isFuture ? ": chưa tới" : `: ${m.ordered} ngày đặt trên ${m.open} ngày bếp mở`}
              </span>
            </figcaption>
            <div aria-hidden="true" className="grid grid-cols-7 gap-[3px]">
              {Array.from({ length: m.offset }, (_, i) => (
                <span key={`pad-${i}`} />
              ))}
              {m.cells.map((cell) => (
                <span
                  key={cell.key}
                  title={
                    cell.label
                      ? `${cell.label}${cell.streak ? " · chuỗi dài nhất" : ""}`
                      : undefined
                  }
                  className={cn(
                    "aspect-square rounded-[3px]",
                    CELL_STYLES[cell.streak ? "streak" : cell.state],
                  )}
                />
              ))}
            </div>
          </StaggerItem>
        ))}
      </Stagger>

      <div className="mt-8 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-stone-300">
        <Legend className={CELL_STYLES.ordered} label="Bạn đặt cơm" />
        {longestStreak && <Legend className={CELL_STYLES.streak} label="Chuỗi dài nhất" />}
        <Legend className={CELL_STYLES.open} label="Bếp mở, bạn không đặt" />
        <Legend className={CELL_STYLES.closed} label="Bếp nghỉ" />
        <span className="text-stone-400">
          Mỗi cột là một thứ, từ {WEEKDAY_HEADERS[0]} đến {WEEKDAY_HEADERS[6]}
        </span>
      </div>
    </RecapSection>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <span className="flex items-center gap-2">
      <span aria-hidden="true" className={cn("size-3 rounded-[3px]", className)} />
      {label}
    </span>
  );
}
