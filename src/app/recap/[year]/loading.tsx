// Shaped like the cover, so the page does not jump when the recap arrives
export default function RecapLoading() {
  return (
    <div
      role="status"
      className="relative flex min-h-[calc(100svh-65px)] items-center overflow-hidden bg-[#FFF4EC] px-5 py-16 text-[#2A1715] dark:bg-[#170F0E] dark:text-[#FBE9E5]"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-radial-[circle_at_85%_15%] from-red-300/45 via-transparent via-45% to-transparent dark:from-red-800/35"
      />
      <div className="relative mx-auto w-full max-w-3xl">
        <p className="font-hand text-2xl text-recap-red dark:text-recap-coral">
          Daily Lunch Wrapped
        </p>
        <div className="mt-4 h-[clamp(4rem,18vw,9rem)] w-[clamp(12rem,55vw,26rem)] animate-pulse rounded-2xl bg-red-200/50 dark:bg-white/10" />
        <div className="mt-10 flex items-center gap-4">
          <div className="size-16 animate-pulse rounded-full bg-red-200/50 dark:bg-white/10" />
          <div className="h-7 w-44 animate-pulse rounded-lg bg-red-200/50 dark:bg-white/10" />
        </div>
        <p className="mt-10 font-hand text-xl opacity-80">
          Đang gói lại một năm ăn trưa của bạn...
        </p>
      </div>
    </div>
  );
}
