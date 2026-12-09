"use client";

// The wish wall at the end of the recap: other people's wishes rise like
// balloons in a small sky, with a one-line form underneath. The sky is
// decoration (aria-hidden); the list under "Đọc tất cả" carries the same text
// for screen readers and for anyone who wants to read at their own pace.
import {
  useState,
  useSyncExternalStore,
  useTransition,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import Image from "next/image";
import { Pause, Pencil, Play, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  deleteMyWish,
  deleteWishAsAdmin,
  submitWish,
  type WishResult,
} from "@/app/recap/[year]/actions";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { formatNumber } from "@/lib/recap/format";
import {
  BUBBLE_TRIP_SECONDS,
  bubbleLayout,
  cleanWish,
  firstShown,
  nextShown,
  SKY_SLOTS,
  SKY_SLOTS_NARROW,
  WISH_MAX_LENGTH,
  wishLength,
} from "@/lib/recap/wish";
import { cn } from "@/lib/utils";
import type { WishView } from "@/types/recap";

// Only the "Dừng lại đọc" button pauses the sky: hovering it would make the
// bubbles stutter every time the pointer crosses the wall
const PAUSE = "group-data-[paused=true]:[animation-play-state:paused]";
const PANEL =
  "rounded-[2rem] bg-linear-to-b from-white/75 to-white/20 ring-1 ring-[#3B1512]/10 dark:from-white/[0.06] dark:to-transparent dark:ring-white/10";

export function WishWall({
  year,
  initialWishes,
  canModerate,
}: {
  year: number;
  initialWishes: WishView[] | null;
  canModerate: boolean;
}) {
  const [wishes, setWishes] = useState(initialWishes);
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  if (wishes === null) {
    return (
      <p className={cn(PANEL, "mt-8 px-6 py-10 text-center font-hand text-2xl")}>
        Bảng lời chúc đang tạm nghỉ, bạn quay lại sau nhé.
      </p>
    );
  }

  const mine = wishes.find((wish) => wish.mine) ?? null;

  function apply(action: () => Promise<WishResult>, done: string, after?: () => void) {
    startTransition(async () => {
      try {
        const result = await action();
        if (!result.ok) {
          toast.error(result.error);
          return;
        }
        setWishes(result.wishes);
        after?.();
        toast.success(done);
      } catch {
        toast.error("Mạng chập chờn, bạn thử lại nhé.");
      }
    });
  }

  return (
    <div className="mt-8">
      <Sky wishes={wishes} />

      {mine && !editing ? (
        <div className="mt-8 max-w-xl">
          <p className="font-hand text-2xl">Lời chúc của bạn đang bay</p>
          <Bubble wish={mine} className="mt-3 max-w-none sm:max-w-none" />
          <div className="mt-3 flex gap-2">
            <Button variant="outline" size="sm" disabled={pending} onClick={() => setEditing(true)}>
              <Pencil aria-hidden="true" /> Sửa
            </Button>
            <Button
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={() => {
                if (!window.confirm("Xoá lời chúc của bạn?")) return;
                apply(() => deleteMyWish(year), "Đã xoá lời chúc của bạn.");
              }}
            >
              <Trash2 aria-hidden="true" /> Xoá
            </Button>
          </div>
        </div>
      ) : (
        <WishForm
          // A fresh form (and draft) each time editing starts or ends
          key={editing ? "edit" : "new"}
          year={year}
          initial={editing ? (mine?.message ?? "") : ""}
          pending={pending}
          onCancel={editing ? () => setEditing(false) : undefined}
          onSubmit={(text) =>
            apply(
              () => submitWish(year, text),
              editing ? "Đã sửa lời chúc." : "Đã gửi, bong bóng của bạn đang bay lên!",
              () => setEditing(false),
            )
          }
        />
      )}

      {wishes.length > 0 && (
        <details className="mt-10 max-w-xl">
          <summary className="cursor-pointer font-semibold underline decoration-2 underline-offset-4">
            Đọc tất cả {formatNumber(wishes.length)} lời chúc
          </summary>
          <ul className="mt-4 space-y-4">
            {wishes.map((wish) => (
              <li key={wish.id} className="flex items-start gap-3">
                <WishAvatar wish={wish} size={32} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold">
                    {wish.name}
                    {wish.mine && <span className="ml-1.5 font-normal opacity-60">(bạn)</span>}
                  </p>
                  <p className="break-words">{wish.message}</p>
                </div>
                {canModerate && !wish.mine && (
                  <Button
                    variant="ghost"
                    size="icon"
                    disabled={pending}
                    aria-label={`Xoá lời chúc của ${wish.name}`}
                    onClick={() => {
                      if (!window.confirm(`Xoá lời chúc của ${wish.name}?`)) return;
                      apply(() => deleteWishAsAdmin(year, wish.id), "Đã xoá lời chúc.");
                    }}
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}

/**
 * A few slots rise in a loop. When a bubble leaves the top (where it is fully
 * faded out), its slot takes the next wish, so every wish gets a turn.
 */
function Sky({ wishes }: { wishes: WishView[] }) {
  const [paused, setPaused] = useState(false);
  const maxSlots = useSyncExternalStore(onWidthChange, slotsForWidth, () => SKY_SLOTS);
  const [queue, setQueue] = useState(() => startQueue(wishes, maxSlots));

  // A wish sent, edited or removed, or a phone turned: start again from the newest
  let current = queue;
  if (queue.wishes !== wishes || queue.maxSlots !== maxSlots) {
    current = startQueue(wishes, maxSlots);
    setQueue(current);
  }

  if (wishes.length === 0) {
    return (
      <div className={cn(PANEL, "flex h-56 flex-col items-center justify-center px-6 text-center")}>
        <span aria-hidden="true" className="text-5xl motion-safe:animate-recap-float">
          🎈
        </span>
        <p className="mt-3 font-hand text-2xl">Chưa có lời chúc nào. Bạn mở hàng nhé!</p>
      </div>
    );
  }

  const slots = current.shown.length;
  const onTrip = (slot: number) =>
    setQueue((prev) => ({
      ...prev,
      ...nextShown(prev.shown, slot, prev.cursor, prev.wishes.length),
    }));

  return (
    <div className="relative">
      <div
        aria-hidden="true"
        data-paused={paused}
        className={cn(
          PANEL,
          "group relative isolate h-72 overflow-hidden motion-reduce:hidden sm:h-80",
        )}
      >
        {current.shown.map((wishIndex, slot) => {
          const layout = bubbleLayout(slot, slots);
          return (
            <div
              key={slot}
              className={cn(
                "pointer-events-none absolute top-full h-full animate-recap-bubble",
                PAUSE,
              )}
              style={{
                // Keep a bubble's width on narrow screens instead of squeezing it
                left: `min(${layout.left}%, calc(100% - 11.5rem))`,
                right: "0.5rem",
                zIndex: slot,
                animationDuration: `${BUBBLE_TRIP_SECONDS}s`,
                animationDelay: `${layout.delay}s`,
              }}
              onAnimationIteration={(event) => {
                // Only the rise: the sway inside bubbles up here too
                if (event.target === event.currentTarget) onTrip(slot);
              }}
            >
              <div
                className={cn("w-fit animate-recap-sway", PAUSE)}
                style={{ animationDelay: `${slot * -1.7}s` }}
              >
                <Bubble wish={wishes[wishIndex]} style={{ rotate: `${layout.tilt}deg` }} />
                <span className="ml-7 block h-7 w-px bg-[#3B1512]/25 dark:bg-white/25" />
              </div>
            </div>
          );
        })}
      </div>

      {/* Reduced motion: the newest few, still */}
      <div
        aria-hidden="true"
        className={cn(PANEL, "hidden flex-wrap gap-3 p-5 motion-reduce:flex")}
      >
        {wishes.slice(0, SKY_SLOTS).map((wish, index) => (
          <Bubble
            key={wish.id}
            wish={wish}
            style={{ rotate: `${bubbleLayout(index, 1).tilt}deg` }}
          />
        ))}
      </div>

      <button
        type="button"
        onClick={() => setPaused((value) => !value)}
        className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5 rounded-full bg-white/85 px-3 py-1.5 text-xs font-semibold shadow-sm ring-1 ring-[#3B1512]/10 backdrop-blur hover:bg-white focus-visible:ring-2 focus-visible:ring-recap-red focus-visible:outline-none motion-reduce:hidden dark:bg-neutral-900/85 dark:ring-white/10 dark:hover:bg-neutral-900"
      >
        {paused ? (
          <Play aria-hidden="true" className="size-3.5" />
        ) : (
          <Pause aria-hidden="true" className="size-3.5" />
        )}
        {paused ? "Bay tiếp" : "Dừng lại đọc"}
      </button>
    </div>
  );
}

function startQueue(wishes: WishView[], maxSlots: number) {
  const shown = firstShown(wishes.length, maxSlots);
  return { wishes, maxSlots, shown, cursor: shown.length };
}

// Below Tailwind's sm breakpoint. The server renders the wide sky; a phone
// switches to fewer slots right after hydration, before the wall is in view.
const NARROW = "(max-width: 639px)";

function onWidthChange(onChange: () => void) {
  const query = window.matchMedia(NARROW);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function slotsForWidth() {
  return window.matchMedia(NARROW).matches ? SKY_SLOTS_NARROW : SKY_SLOTS;
}

function Bubble({
  wish,
  className,
  style,
}: {
  wish: WishView;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <figure
      style={style}
      className={cn(
        "w-fit max-w-[13rem] rounded-2xl sm:max-w-[15rem] bg-white/95 px-3 py-2 text-left text-neutral-900 shadow-[3px_3px_0_0_rgba(184,64,44,0.18)] ring-1 ring-[#3B1512]/10 dark:bg-neutral-900/90 dark:text-neutral-100 dark:ring-white/10",
        wish.mine && "ring-2 ring-recap-coral",
        className,
      )}
    >
      <figcaption className="flex min-w-0 items-center gap-2">
        <WishAvatar wish={wish} size={24} />
        <span className="truncate text-xs font-semibold opacity-70">{wish.name}</span>
      </figcaption>
      <p className="mt-1 text-sm leading-snug break-words">{wish.message}</p>
    </figure>
  );
}

/** The photo when the server passed one (Google only), otherwise the first letter */
function WishAvatar({ wish, size }: { wish: WishView; size: number }) {
  if (wish.avatarUrl) {
    return (
      <Image
        src={wish.avatarUrl}
        alt=""
        width={size}
        height={size}
        className="shrink-0 rounded-full object-cover"
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className="flex shrink-0 items-center justify-center rounded-full bg-recap-coral/30 font-bold text-recap-red dark:bg-recap-coral/20 dark:text-recap-coral"
      style={{ width: size, height: size, fontSize: size * 0.45 }}
    >
      {Array.from(wish.name.trim())[0]?.toUpperCase() ?? "?"}
    </span>
  );
}

function WishForm({
  year,
  initial,
  pending,
  onSubmit,
  onCancel,
}: {
  year: number;
  initial: string;
  pending: boolean;
  onSubmit: (text: string) => void;
  onCancel?: () => void;
}) {
  const [text, setText] = useState(initial);
  const length = wishLength(cleanWish(text));
  const over = length > WISH_MAX_LENGTH;
  const ready = length > 0 && !over && !pending;

  // A wish is one line, so Enter sends. Not while an input method (such as a
  // Vietnamese keyboard) is still composing a letter: that Enter commits it.
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey) return;
    if (event.nativeEvent.isComposing || event.nativeEvent.keyCode === 229) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  return (
    <form
      className="mt-8 max-w-xl"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) onSubmit(text);
      }}
    >
      <label htmlFor="recap-wish" className="font-hand text-2xl">
        {onCancel ? "Sửa lời chúc của bạn" : "Gửi một lời chúc"}
      </label>
      <Textarea
        id="recap-wish"
        value={text}
        onChange={(event) => setText(event.target.value)}
        onKeyDown={onKeyDown}
        rows={2}
        maxLength={1000}
        disabled={pending}
        aria-invalid={over || undefined}
        aria-describedby="recap-wish-note"
        placeholder="Một câu cho bếp, cho đồng nghiệp, hay cho những bữa trưa năm sau…"
        className="mt-2 min-h-0 resize-none bg-white/85 text-base md:text-base dark:bg-neutral-900/60"
      />
      <div className="mt-2 flex items-start justify-between gap-4 text-sm">
        <p id="recap-wish-note" className="opacity-70">
          Lời chúc hiện cùng tên và ảnh đại diện của bạn cho mọi người xem recap {year}. Mỗi người
          một lời chúc, sửa hay xoá lúc nào cũng được.
        </p>
        <span
          className={cn(
            "shrink-0 tabular-nums opacity-70",
            over && "font-semibold text-recap-red opacity-100 dark:text-recap-coral",
          )}
        >
          {length}/{WISH_MAX_LENGTH}
        </span>
      </div>
      <div className="mt-4 flex gap-2">
        <Button
          type="submit"
          disabled={!ready}
          className="bg-recap-red text-white hover:bg-recap-red/90 dark:bg-recap-coral dark:text-neutral-950 dark:hover:bg-recap-coral/90"
        >
          {pending ? "Đang gửi…" : onCancel ? "Lưu lời chúc" : "Gửi lời chúc"}
        </Button>
        {onCancel && (
          <Button type="button" variant="ghost" disabled={pending} onClick={onCancel}>
            Huỷ
          </Button>
        )}
      </div>
    </form>
  );
}
