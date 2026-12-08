import type { LucideIcon } from "lucide-react";
import {
  CalendarCheck,
  CalendarHeart,
  Flame,
  Shuffle,
  Store,
  Sunrise,
  Utensils,
} from "lucide-react";
import { displayFoodName } from "@/lib/recap/foodName";
import {
  formatDayMonth,
  formatNumber,
  formatTime,
  joinVi,
  MONTH_CAP,
  monthName,
  WEEKDAY_CAP,
  weekdayName,
} from "@/lib/recap/format";
import { cn } from "@/lib/utils";
import type { RecapAward, RecapData } from "@/types/recap";
import { Stagger, StaggerItem } from "./motion";
import { RecapSection } from "./RecapSection";
import { sketchy } from "./sketchy";

const TILTS = ["-rotate-2", "rotate-1", "rotate-2", "-rotate-1"];

function describeAward(award: RecapAward): { icon: LucideIcon; title: string; value: string } {
  switch (award.kind) {
    case "topFood":
      return {
        icon: Utensils,
        title: "Món tủ",
        value: `${displayFoodName(award.name)} · ${formatNumber(award.count)} lần`,
      };
    case "activeMonth":
      return {
        icon: CalendarHeart,
        title: "Tháng chăm chỉ",
        value: `${joinVi(award.months.map(monthName), MONTH_CAP)} · ${award.orderDays} ngày`,
      };
    case "weekday":
      return {
        icon: CalendarCheck,
        title: "Ngày ruột",
        value: `${joinVi(award.weekdays.map(weekdayName), WEEKDAY_CAP)} · ${award.orderDays} ngày`,
      };
    case "streak":
      return {
        icon: Flame,
        title: "Chuỗi dài nhất",
        value: `${award.streak.length} ngày bếp mở liền · ${formatDayMonth(award.streak.start)} – ${formatDayMonth(award.streak.end)}`,
      };
    case "diverseMonth":
      return {
        icon: Shuffle,
        title: "Tháng đổi món",
        value: `${joinVi(award.months.map(monthName), MONTH_CAP)} · ${award.uniqueFoods} món khác nhau`,
      };
    case "earliestOrder":
      return {
        icon: Sunrise,
        title: "Đơn sớm nhất",
        value: `${formatTime(award.minutes)} ngày ${formatDayMonth(award.date)}`,
      };
    case "opening":
      return {
        icon: Store,
        title: "Mở hàng",
        value: `${formatNumber(award.days)} lần đặt đầu tiên trong ngày`,
      };
  }
}

/** The line comparing the user with the team (plan 5.7) */
function percentileLine(recap: RecapData) {
  const { percentile } = recap.team;
  if (percentile === null) return null;
  if (percentile >= 100) return "Bạn là người ăn đều nhất team!";
  if (percentile >= 50) return `Bạn ăn đều hơn ${percentile}% đồng nghiệp.`;
  return `Bạn góp mặt ${recap.totals.orderDays}/${recap.serviceDays.length} ngày bếp mở.`;
}

export function SpecialAwards({ eyebrow, recap }: { eyebrow: string; recap: RecapData }) {
  const line = percentileLine(recap);
  const teamFavorite = recap.team.favoriteFoods[0];

  return (
    <RecapSection
      id="awards"
      tone="cream"
      eyebrow={eyebrow}
      title="Giải thưởng của bạn"
      doodles={["🏆", "🎖️"]}
    >
      <Stagger as="ul" className="grid gap-4 sm:grid-cols-2">
        {recap.awards.map((award, index) => {
          const { icon: Icon, title, value } = describeAward(award);
          return (
            <StaggerItem
              as="li"
              key={award.kind}
              className={cn(
                sketchy,
                "flex items-start gap-3 border-neutral-800/70 bg-white p-4 dark:border-neutral-600 dark:bg-neutral-900",
                TILTS[index % TILTS.length],
              )}
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-red-100 text-recap-red dark:bg-red-950 dark:text-recap-coral">
                <Icon aria-hidden="true" className="size-5" />
              </span>
              <span>
                <span className="block font-hand text-xl leading-tight">{title}</span>
                <span className="block font-semibold">{value}</span>
              </span>
            </StaggerItem>
          );
        })}
      </Stagger>

      {(line || teamFavorite) && (
        <div className="mt-10 space-y-4 border-t-2 border-dashed border-neutral-300 pt-8 dark:border-neutral-700">
          <p className="font-hand text-xl text-recap-red dark:text-recap-coral">So với cả team</p>
          {line && <p className="text-2xl font-bold text-balance">{line}</p>}
          {teamFavorite && (
            <p className="text-lg">
              Món cả team mê nhất: <strong>{displayFoodName(teamFavorite.name)}</strong> (
              {formatNumber(teamFavorite.count)} lượt chọn)
              {recap.team.favoriteInUserTop3 && (
                <span className="ml-2 inline-block -rotate-3 rounded-md bg-amber-200 px-2 py-0.5 font-hand text-base text-amber-950">
                  giống bạn!
                </span>
              )}
            </p>
          )}
        </div>
      )}
    </RecapSection>
  );
}
