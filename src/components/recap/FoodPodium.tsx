import { displayFoodName } from "@/lib/recap/foodName";
import { formatNumber, formatPercent } from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { RecapSection, sketchy } from "./RecapSection";

// Listed 1st, 2nd, 3rd (reading order); shown 2nd, 1st, 3rd like a podium
const PLACES = [
  { rank: 1, column: "col-start-2", height: "min-h-48", medal: "🥇", tilt: "rotate-1" },
  { rank: 2, column: "col-start-1", height: "min-h-36", medal: "🥈", tilt: "-rotate-2" },
  { rank: 3, column: "col-start-3", height: "min-h-28", medal: "🥉", tilt: "rotate-2" },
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
            {PLACES.map(({ rank, column, height, medal, tilt }) => {
              const food = podium[rank - 1];
              if (!food) return null;
              return (
                <li key={rank} className={cn("row-start-1", column)}>
                  <div
                    className={cn(
                      sketchy,
                      "flex flex-col justify-end border-amber-950 bg-white p-3 sm:p-5 dark:border-amber-200 dark:bg-amber-900/40",
                      height,
                      tilt,
                      rank === 1 && "bg-red-600 text-white dark:bg-red-800",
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
                    <span className="mt-1 text-sm opacity-80">
                      {formatNumber(food.count)} lần
                    </span>
                  </div>
                </li>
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
