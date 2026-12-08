import { formatNumber, formatVndShort } from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { RecapSection, sketchy } from "./RecapSection";

export function RecapNumbers({
  eyebrow,
  totals,
}: {
  eyebrow: string;
  totals: RecapData["totals"];
}) {
  const tiles = [
    { label: "Số ngày ăn", value: formatNumber(totals.orderDays) },
    { label: "Số món đã chọn", value: formatNumber(totals.foodSelections) },
    { label: "Số món khác nhau", value: formatNumber(totals.uniqueFoods) },
    ...(totals.orders !== totals.orderDays
      ? [{ label: "Số đơn", value: formatNumber(totals.orders) }]
      : []),
  ];

  return (
    <RecapSection
      id="numbers"
      tone="cream"
      eyebrow={eyebrow}
      title="Một năm qua những con số"
      doodles={["🧾", "🍱"]}
    >
      <div className={cn(sketchy, "bg-red-600 p-6 text-white sm:p-8 dark:bg-red-900")}>
        <p className="text-sm font-medium tracking-wide uppercase opacity-80">
          Tổng giá trị đơn
        </p>
        <p className="mt-2 text-[clamp(2.5rem,11vw,5rem)] leading-none font-black tracking-tight">
          {formatVndShort(totals.orderValue)}
        </p>
        {totals.averageOrderValue !== null && (
          <p className="mt-3 opacity-90">
            Trung bình {formatVndShort(Math.round(totals.averageOrderValue))} mỗi đơn
          </p>
        )}
      </div>

      <dl className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {tiles.map((tile, index) => (
          <div
            key={tile.label}
            className={cn(
              sketchy,
              "border-neutral-900 bg-white p-4 dark:border-neutral-300 dark:bg-neutral-900",
              index % 2 ? "rotate-1" : "-rotate-1",
            )}
          >
            <dt className="text-sm text-neutral-600 dark:text-neutral-400">{tile.label}</dt>
            <dd className="mt-1 text-4xl font-black tracking-tight">{tile.value}</dd>
          </div>
        ))}
      </dl>
    </RecapSection>
  );
}
