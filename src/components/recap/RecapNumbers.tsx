import { formatVndShort } from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { CountUp, Stagger, StaggerItem } from "./motion";
import { RecapSection } from "./RecapSection";
import { sketchy } from "./sketchy";

export function RecapNumbers({
  eyebrow,
  totals,
}: {
  eyebrow: string;
  totals: RecapData["totals"];
}) {
  const tiles = [
    { label: "Số ngày ăn", value: totals.orderDays },
    { label: "Số món đã chọn", value: totals.foodSelections },
    { label: "Số món khác nhau", value: totals.uniqueFoods },
    ...(totals.orders !== totals.orderDays ? [{ label: "Số đơn", value: totals.orders }] : []),
  ];

  return (
    <RecapSection
      id="numbers"
      tone="cream"
      eyebrow={eyebrow}
      title="Một năm qua những con số"
      doodles={["🧾", "🍱"]}
    >
      <div
        className={cn(
          sketchy,
          "relative border-red-300 bg-white p-6 shadow-[6px_6px_0_0_#fecaca] sm:p-8 dark:border-red-900 dark:bg-neutral-900 dark:shadow-[6px_6px_0_0_#450a0a]",
        )}
      >
        <span
          aria-hidden="true"
          className="absolute -top-4 right-6 rotate-6 rounded-md bg-amber-200 px-2 py-0.5 font-hand text-lg text-amber-950"
        >
          tổng kết
        </span>
        <p className="text-sm font-semibold tracking-wide text-recap-red uppercase dark:text-recap-coral">
          Tổng giá trị đơn
        </p>
        <p className="mt-2 text-[clamp(2.5rem,11vw,5rem)] leading-none font-black tracking-tight text-recap-red dark:text-recap-coral">
          <CountUp value={totals.orderValue} kind="vnd" />
        </p>
        {totals.averageOrderValue !== null && (
          <p className="mt-3 text-neutral-600 dark:text-neutral-400">
            Trung bình {formatVndShort(Math.round(totals.averageOrderValue))} mỗi đơn
          </p>
        )}
      </div>

      <Stagger as="dl" className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3">
        {tiles.map((tile, index) => (
          <StaggerItem
            key={tile.label}
            className={cn(
              sketchy,
              "border-neutral-800/70 bg-white p-4 dark:border-neutral-600 dark:bg-neutral-900",
              index % 2 ? "rotate-1" : "-rotate-1",
            )}
          >
            <dt className="text-sm text-neutral-600 dark:text-neutral-400">{tile.label}</dt>
            <dd className="mt-1 text-4xl font-black tracking-tight">
              <CountUp value={tile.value} />
            </dd>
          </StaggerItem>
        ))}
      </Stagger>
    </RecapSection>
  );
}
