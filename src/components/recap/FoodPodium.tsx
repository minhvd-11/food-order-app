import { displayFoodName } from "@/lib/recap/foodName";
import { formatNumber, formatPercent } from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { Reveal } from "./motion";
import { RecapSection } from "./RecapSection";
import { sketchy } from "./sketchy";

// Listed 1st, 2nd, 3rd (reading order); shown 2nd, 1st, 3rd like a podium.
// They rise in from 3rd to 1st, so the favourite lands last.
const PLACES = [
  {
    rank: 1,
    column: "col-start-2",
    height: "min-h-48",
    medal: "🥇",
    tilt: "rotate-1",
    delay: 0.45,
  },
  {
    rank: 2,
    column: "col-start-1",
    height: "min-h-36",
    medal: "🥈",
    tilt: "-rotate-2",
    delay: 0.25,
  },
  { rank: 3, column: "col-start-3", height: "min-h-28", medal: "🥉", tilt: "rotate-2", delay: 0.1 },
];

export function FoodPodium({
  eyebrow,
  recap,
}: {
  eyebrow: string;
  recap: Pick<RecapData, "topFoods" | "favoriteFoodShare" | "priceTiers">;
}) {
  const { topFoods, favoriteFoodShare, priceTiers } = recap;
  const podium = topFoods.slice(0, 3);
  const third = podium[2];
  const moreTied = third
    ? topFoods.slice(3).filter((food) => food.count === third.count).length
    : 0;

  return (
    <RecapSection
      id="foods"
      tone="amber"
      eyebrow={eyebrow}
      title="Món ruột của bạn"
      doodles={["🍳", "🥬"]}
    >
      {podium.length === 0 ? (
        <p className="max-w-lg text-xl">
          {priceTiers["10k"] > 0
            ? "Năm nay bạn toàn chọn suất Thuần Cơm, nên chưa có món ruột nào. Cơm trắng cũng là một tình yêu!"
            : "Chưa có món nào được chọn, nên món ruột vẫn còn là bí ẩn."}
        </p>
      ) : (
        <>
          <ol className="grid grid-cols-3 items-end gap-2 sm:gap-4">
            {PLACES.map(({ rank, column, height, medal, tilt, delay }) => {
              const food = podium[rank - 1];
              if (!food) return null;
              return (
                <Reveal
                  as="li"
                  key={rank}
                  className={cn("row-start-1", column)}
                  delay={delay}
                  y={48}
                >
                  <div
                    className={cn(
                      sketchy,
                      "flex flex-col justify-end border-[#3A2A0F]/70 bg-white p-3 sm:p-5 dark:border-amber-200/60 dark:bg-white/5",
                      height,
                      tilt,
                      rank === 1 &&
                        "border-red-400 bg-red-50 text-red-950 shadow-[4px_4px_0_0_#fecaca] dark:border-red-400/70 dark:bg-red-950/50 dark:text-red-50 dark:shadow-[4px_4px_0_0_#450a0a]",
                    )}
                  >
                    <span aria-hidden="true" className="text-3xl sm:text-4xl">
                      {medal}
                    </span>
                    <span className="sr-only">Hạng {rank}: </span>
                    <span
                      className={cn(
                        "mt-2 font-bold text-pretty break-words",
                        rank === 1 ? "text-lg sm:text-2xl" : "text-sm sm:text-lg",
                      )}
                    >
                      {displayFoodName(food.name)}
                    </span>
                    <span className="mt-1 text-sm opacity-80">{formatNumber(food.count)} lần</span>
                  </div>
                </Reveal>
              );
            })}
          </ol>

          {favoriteFoodShare !== null && (
            <p className="mt-8 text-lg">
              <strong>{displayFoodName(podium[0].name)}</strong> chiếm{" "}
              <strong>{formatPercent(favoriteFoodShare)}</strong> số món bạn chọn cả năm.
            </p>
          )}
          {moreTied > 0 && (
            <p className="mt-2 opacity-80">
              Và {moreTied} món khác cũng được chọn {formatNumber(third.count)} lần.
            </p>
          )}
        </>
      )}
    </RecapSection>
  );
}
