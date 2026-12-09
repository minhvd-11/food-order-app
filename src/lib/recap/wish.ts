// Pure rules for recap wishes, shared by the form (live counter) and the
// server actions (the check that counts).

/** Wishes are meant to be one line: counted in visible characters, emoji included */
export const WISH_MAX_LENGTH = 100;

// Control characters, and bidi controls that could make text read backwards
const STRIP = /[\p{Cc}‪-‮⁦-⁩]/gu;

const segmenter = new Intl.Segmenter("vi", { granularity: "grapheme" });

/** Visible characters: "👨‍👩‍👧" or "ệ" count as one */
export function wishLength(text: string) {
  return Array.from(segmenter.segment(text)).length;
}

/** One tidy line: NFC, spaces collapsed, newlines and control characters removed */
export function cleanWish(raw: string) {
  return raw.normalize("NFC").replace(/\s+/g, " ").replace(STRIP, "").trim();
}

export type WishCheck = { ok: true; message: string } | { ok: false; error: string };

export function checkWish(raw: unknown): WishCheck {
  if (typeof raw !== "string") return { ok: false, error: "Lời chúc không hợp lệ." };
  const message = cleanWish(raw);
  if (!message) return { ok: false, error: "Bạn chưa viết gì." };
  if (wishLength(message) > WISH_MAX_LENGTH) {
    return { ok: false, error: `Lời chúc tối đa ${WISH_MAX_LENGTH} ký tự.` };
  }
  return { ok: true, message };
}

// The sky shows a few bubbles at a time and cycles through every wish: when a
// bubble leaves the top, its slot takes the next wish in the queue.

/** Bubbles in the sky at once: enough to feel busy, few enough to read */
export const SKY_SLOTS = 7;

/** On a phone the bubbles take most of the width, so fewer fly at once */
export const SKY_SLOTS_NARROW = 4;

/** Seconds for one bubble to cross the sky. One value for every slot keeps the spacing even */
export const BUBBLE_TRIP_SECONDS = 21;

// Left edges (percent of the sky's width), ordered so neighbours in time sit far apart
const LANES = [6, 46, 20, 58, 32, 10, 52];
const TILTS = [-2, 1.5, -1, 2.5, -2.5, 1, -1.5];

export interface BubbleLayout {
  /** Left edge, as a percentage of the sky's width */
  left: number;
  /** Negative, so the bubbles are already spread out on load */
  delay: number;
  /** Degrees of tilt */
  tilt: number;
}

/** Where slot `slot` of `slots` flies: start times are spread evenly over one trip */
export function bubbleLayout(slot: number, slots: number): BubbleLayout {
  const delay = -((slot / Math.max(1, slots)) * BUBBLE_TRIP_SECONDS);
  return {
    left: LANES[slot % LANES.length],
    delay: Math.round(delay * 100) / 100,
    tilt: TILTS[slot % TILTS.length],
  };
}

/** The wish each slot shows first: the newest ones */
export function firstShown(count: number, slots = SKY_SLOTS) {
  return Array.from({ length: Math.min(count, slots) }, (_, index) => index);
}

/**
 * The slot whose bubble just left the sky takes the next wish in the queue
 * that is not already flying. With no more wishes than slots nothing changes.
 */
export function nextShown(shown: number[], slot: number, cursor: number, count: number) {
  if (count <= shown.length || slot < 0 || slot >= shown.length) return { shown, cursor };
  let next = cursor;
  while (shown.includes(next % count)) next++;
  return {
    shown: shown.map((wish, index) => (index === slot ? next % count : wish)),
    cursor: next + 1,
  };
}

// next.config.ts only lets next/image load Google profile photos. Profiles can
// hold any URL, so the wall shows initials for everything else.
const AVATAR_HOST = "lh3.googleusercontent.com";

/** The avatar URL when the wall can show it, otherwise null */
export function wallAvatarUrl(url: string | null) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === AVATAR_HOST ? parsed.href : null;
  } catch {
    return null;
  }
}
