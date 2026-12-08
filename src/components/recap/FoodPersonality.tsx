import { cn } from "@/lib/utils";
import type { RecapData } from "@/types/recap";
import { describePersonality } from "./personalityCopy";
import { RecapSection, sketchy } from "./RecapSection";

export function FoodPersonality({
  eyebrow,
  recap,
}: {
  eyebrow: string;
  recap: RecapData;
}) {
  if (!recap.personality) {
    return (
      <RecapSection
        id="personality"
        tone="red"
        eyebrow={eyebrow}
        title="Tính cách ăn trưa"
        doodles={["🤔"]}
      >
        <p className="max-w-lg text-xl">
          Đang làm quen với khẩu vị của bạn. Đặt thêm vài bữa nữa, tính cách ăn trưa của
          bạn sẽ lộ diện!
        </p>
      </RecapSection>
    );
  }

  const copy = describePersonality(recap.personality, recap);

  return (
    <RecapSection
      id="personality"
      tone="red"
      eyebrow={eyebrow}
      title="Tính cách ăn trưa của bạn là"
      doodles={["✨", "🍽️"]}
    >
      <div
        className={cn(
          sketchy,
          "-rotate-1 bg-[#FFFBF0] p-6 text-neutral-900 sm:p-10 dark:bg-neutral-950 dark:text-neutral-100",
        )}
      >
        <span aria-hidden="true" className="text-6xl sm:text-7xl">
          {copy.emoji}
        </span>
        <p className="mt-4 text-[clamp(2.5rem,10vw,4.5rem)] leading-none font-black tracking-tight text-red-600 dark:text-red-400">
          {copy.label}
        </p>
        <p className="mt-3 font-hand text-2xl">{copy.tagline}</p>
        <p className="mt-6 text-lg text-neutral-700 dark:text-neutral-300">{copy.detail}</p>
      </div>
    </RecapSection>
  );
}
