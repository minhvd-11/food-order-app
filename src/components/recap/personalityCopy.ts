import { displayFoodName } from "@/lib/recap/foodName";
import { formatNumber, formatPercent } from "@/lib/recap/format";
import type { PersonalityId, RecapData } from "@/types/recap";

export interface PersonalityCopy {
  emoji: string;
  label: string;
  tagline: string;
  detail: string;
}

const share = (part: number, whole: number) => formatPercent(whole ? part / whole : 0);

/** Text for a personality, with the numbers that earned it */
export function describePersonality(
  id: PersonalityId,
  recap: Pick<
    RecapData,
    "priceTiers" | "totals" | "consistency" | "openingDays" | "topFoods" | "favoriteFoodShare"
  >,
): PersonalityCopy {
  const { priceTiers, totals } = recap;

  switch (id) {
    case "ngap-mom":
      return {
        emoji: "🍛",
        label: "Ngập mồm",
        tagline: "Đã ăn là phải no căng",
        detail: `${share(priceTiers["40k"], totals.orders)} đơn của bạn là suất Ngập mồm 40k.`,
      };
    case "deu-nhu-vat-tranh":
      return {
        emoji: "📆",
        label: "Đều như vắt tranh",
        tagline: "Bếp mở là có mặt",
        detail: `Bạn ăn ${formatPercent(recap.consistency ?? 0)} số ngày bếp mở, tính từ đơn đầu tiên trong năm.`,
      };
    case "nguoi-mo-hang":
      return {
        emoji: "🔔",
        label: "Người mở hàng",
        tagline: "Luôn là người chốt món đầu tiên",
        detail: `${formatNumber(recap.openingDays)} lần bạn là người đặt đơn đầu tiên trong ngày.`,
      };
    case "hoi-an-no":
      return {
        emoji: "💪",
        label: "Hội ăn no",
        tagline: "Suất thường là chưa đủ",
        detail: `${share(priceTiers["35k"] + priceTiers["40k"], totals.orders)} đơn của bạn là suất 35k trở lên.`,
      };
    case "chung-thuy":
      return {
        emoji: "💘",
        label: "Chung thủy",
        tagline: "Đã thương món nào là thương lâu",
        detail: `${displayFoodName(recap.topFoods[0]?.name ?? "")} chiếm ${formatPercent(recap.favoriteFoodShare ?? 0)} số món bạn chọn.`,
      };
    case "nha-tham-hiem":
      return {
        emoji: "🧭",
        label: "Nhà thám hiểm",
        tagline: "Món mới nào cũng phải thử",
        detail: `${formatNumber(totals.uniqueFoods)} món khác nhau trong ${formatNumber(totals.foodSelections)} lượt chọn.`,
      };
    case "can-bang":
      return {
        emoji: "⚖️",
        label: "Thực khách cân bằng",
        tagline: "Không thiên vị món nào",
        detail: "Bạn giữ nhịp ăn vừa phải và chưa bị món nào bỏ bùa.",
      };
  }
}
