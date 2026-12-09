import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { FlipReveal, Stamp } from "./motion";
import { describePersonality } from "./personalityCopy";
import { RecapSection } from "./RecapSection";
import { sketchy } from "./sketchy";

export function FoodPersonality({ eyebrow, recap }: { eyebrow: string; recap: RecapData }) {
  if (!recap.personality) {
    return (
      <RecapSection
        id="personality"
        tone="blush"
        eyebrow={eyebrow}
        title="Tính cách ăn trưa"
        doodles={["🤔"]}
      >
        <p className="max-w-lg text-xl">
          Đang làm quen với khẩu vị của bạn. Đặt thêm vài bữa nữa, tính cách ăn trưa của bạn sẽ lộ
          diện!
        </p>
      </RecapSection>
    );
  }

  const copy = describePersonality(recap.personality, recap);

  return (
    <RecapSection
      id="personality"
      tone="blush"
      eyebrow={eyebrow}
      title="Tính cách ăn trưa của bạn là"
      doodles={["✨", "🍽️"]}
    >
      {/* Face down at first: the reader flips the card to find out */}
      <Stamp className="-rotate-1">
        <FlipReveal
          cover={
            <span
              className={cn(
                sketchy,
                "flex h-full min-h-72 flex-col items-center justify-center gap-3 border-red-300 bg-[repeating-linear-gradient(135deg,#FDE6DF_0_14px,#FAD6CC_14px_28px)] p-8 text-center text-[#3B1512] shadow-[6px_6px_0_0_#f9c7bd] transition-transform duration-200 hover:-translate-y-1 dark:border-red-900 dark:bg-[repeating-linear-gradient(135deg,#2A1714_0_14px,#331C18_14px_28px)] dark:text-[#FBE9E5] dark:shadow-[6px_6px_0_0_#3b1512]",
              )}
            >
              <span aria-hidden="true" className="text-6xl motion-safe:animate-recap-float">
                🔮
              </span>
              <span className="text-3xl font-black tracking-tight sm:text-4xl">Bấm để lật thẻ</span>
              <span className="max-w-xs font-hand text-xl opacity-80">
                Tính cách ăn trưa năm {recap.meta.year} của bạn đang nằm sau tấm thẻ này
              </span>
            </span>
          }
        >
          <div
            className={cn(
              sketchy,
              "h-full border-red-300 bg-white p-6 text-neutral-900 shadow-[6px_6px_0_0_#f9c7bd] sm:p-10 dark:border-red-900 dark:bg-neutral-950 dark:text-neutral-100 dark:shadow-[6px_6px_0_0_#3b1512]",
            )}
          >
            <span aria-hidden="true" className="text-6xl sm:text-7xl">
              {copy.emoji}
            </span>
            <p className="mt-4 text-[clamp(2.5rem,10vw,4.5rem)] leading-none font-black tracking-tight text-recap-red dark:text-recap-coral">
              {copy.label}
            </p>
            <p className="mt-3 font-hand text-2xl">{copy.tagline}</p>
            <p className="mt-6 text-lg text-neutral-700 dark:text-neutral-300">{copy.detail}</p>
          </div>
        </FlipReveal>
      </Stamp>
    </RecapSection>
  );
}
