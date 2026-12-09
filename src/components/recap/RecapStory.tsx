import type { ReactNode } from "react";
import Link from "next/link";
import type { RecapData, WishView } from "@/types/recap";
import { FoodPersonality } from "./FoodPersonality";
import { FoodPodium } from "./FoodPodium";
import { HabitHeatmap } from "./HabitHeatmap";
import { MonthlyTimeline } from "./MonthlyTimeline";
import { RecapMotion } from "./motion";
import { RecapClosing } from "./RecapClosing";
import { RecapCover } from "./RecapCover";
import { RecapNumbers } from "./RecapNumbers";
import { RecapSection } from "./RecapSection";
import { RecapWishes } from "./RecapWishes";
import { SpecialAwards } from "./SpecialAwards";

/** The whole recap: the cover, then one section per part of the story */
export function RecapStory({
  name,
  avatarUrl,
  recap,
  wishes,
  canModerate,
}: {
  name: string;
  avatarUrl: string | null;
  recap: RecapData;
  /** null when the wall could not be loaded */
  wishes: WishView[] | null;
  /** The viewer may remove anyone's wish */
  canModerate: boolean;
}) {
  const hasOrders = recap.totals.orders > 0;

  // Sparse users skip the awards (plan 5.8); numbering follows what is shown
  const parts: { label: string; render: (eyebrow: string) => ReactNode }[] = hasOrders
    ? [
        {
          label: "Con số",
          render: (e) => <RecapNumbers eyebrow={e} totals={recap.totals} />,
        },
        {
          label: "Món ruột",
          render: (e) => <FoodPodium eyebrow={e} recap={recap} />,
        },
        {
          label: "Hành trình",
          render: (e) => <MonthlyTimeline eyebrow={e} recap={recap} />,
        },
        {
          label: "Thói quen",
          render: (e) => <HabitHeatmap eyebrow={e} recap={recap} />,
        },
        {
          label: "Tính cách",
          render: (e) => <FoodPersonality eyebrow={e} recap={recap} />,
        },
        ...(recap.meta.isSparse
          ? []
          : [
              {
                label: "Giải thưởng",
                render: (e: string) => <SpecialAwards eyebrow={e} recap={recap} />,
              },
            ]),
        {
          label: "Hẹn gặp lại",
          render: (e) => <RecapClosing eyebrow={e} name={name} recap={recap} />,
        },
      ]
    : [
        {
          label: "Chưa có đơn",
          render: (e) => <NoOrders eyebrow={e} year={recap.meta.year} />,
        },
      ];

  // Everyone can leave a wish, with or without orders this year
  parts.push({
    label: "Lời chúc",
    render: (e) => (
      <RecapWishes eyebrow={e} year={recap.meta.year} wishes={wishes} canModerate={canModerate} />
    ),
  });

  return (
    <RecapMotion>
      <main>
        <RecapCover
          name={name}
          avatarUrl={avatarUrl}
          meta={recap.meta}
          intro={
            hasOrders
              ? "Một năm ăn trưa của bạn, gói gọn trong vài phút cuộn."
              : "Năm nay tài khoản này chưa có đơn nào."
          }
        />
        {parts.map((part, index) => (
          <div key={part.label}>
            {part.render(`${String(index + 2).padStart(2, "0")} · ${part.label}`)}
          </div>
        ))}
      </main>
    </RecapMotion>
  );
}

function NoOrders({ eyebrow, year }: { eyebrow: string; year: number }) {
  return (
    <RecapSection
      id="empty"
      tone="cream"
      eyebrow={eyebrow}
      title={`Chưa có bữa trưa nào trong năm ${year}`}
      doodles={["🍽️"]}
    >
      <div className="max-w-lg space-y-4 text-lg">
        <p>
          Bạn từng đặt cơm bằng tên khác (chọn tên trong danh sách mà không đăng nhập)? Nhắn admin
          Daily Lunch để nối lịch sử đó vào tài khoản này, recap sẽ hiện đầy đủ.
        </p>
        <p>
          <Link href="/" className="font-semibold underline decoration-2 underline-offset-4">
            Đặt bữa trưa đầu tiên
          </Link>
        </p>
      </div>
    </RecapSection>
  );
}
