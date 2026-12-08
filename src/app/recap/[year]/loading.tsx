// Shaped like the cover, so the page does not jump when the recap arrives
export default function RecapLoading() {
  return (
    <div
      role="status"
      className="flex min-h-[calc(100svh-65px)] items-center bg-red-600 px-5 py-16 text-white dark:bg-red-950 dark:text-red-50"
    >
      <div className="mx-auto w-full max-w-3xl">
        <p className="font-hand text-2xl opacity-90">Daily Lunch Wrapped</p>
        <div className="mt-4 h-[clamp(4rem,18vw,9rem)] w-[clamp(12rem,55vw,26rem)] animate-pulse rounded-2xl bg-white/20" />
        <div className="mt-8 flex items-center gap-4">
          <div className="size-16 animate-pulse rounded-full bg-white/20" />
          <div className="h-7 w-44 animate-pulse rounded-lg bg-white/20" />
        </div>
        <p className="mt-10 font-hand text-xl opacity-90">Đang gói lại một năm ăn trưa của bạn...</p>
      </div>
    </div>
  );
}
