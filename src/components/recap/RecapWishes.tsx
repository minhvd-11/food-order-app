import type { WishView } from "@/types/recap";
import { RecapSection } from "./RecapSection";
import { WishWall } from "./WishWall";

/** The last block of the recap: a small wall of wishes from everyone */
export function RecapWishes({
  eyebrow,
  year,
  wishes,
  canModerate,
}: {
  eyebrow: string;
  year: number;
  wishes: WishView[] | null;
  canModerate: boolean;
}) {
  return (
    <RecapSection
      id="wishes"
      tone="blush"
      eyebrow={eyebrow}
      title="Đôi lời gửi Daily Lunch"
      doodles={["🎈", "💌"]}
      // A short block, not a full screen like the other sections
      className="min-h-0"
    >
      <p className="max-w-xl text-lg text-pretty">
        Lời chúc của mọi người đang bay lơ lửng ở đây. Thêm một câu của bạn nhé: lời cảm ơn, lời
        chúc hay cảm nhận về một năm ăn trưa.
      </p>
      <WishWall year={year} initialWishes={wishes} canModerate={canModerate} />
    </RecapSection>
  );
}
