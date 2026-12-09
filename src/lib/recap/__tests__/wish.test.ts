import { describe, expect, it } from "vitest";
import {
  BUBBLE_TRIP_SECONDS,
  bubbleLayout,
  checkWish,
  cleanWish,
  firstShown,
  nextShown,
  SKY_SLOTS,
  wallAvatarUrl,
  WISH_MAX_LENGTH,
  wishLength,
} from "../wish";

describe("recap wishes", () => {
  it("tidies a wish into one line", () => {
    expect(cleanWish("  Cơm   ngon\n\nquá!  ")).toBe("Cơm ngon quá!");
    expect(cleanWish("Chúc\u0000 bếp‮ vui")).toBe("Chúc bếp vui");
    // NFD (decomposed accents) becomes NFC
    expect(cleanWish("ngon".normalize("NFD") + " quá")).toBe("ngon quá");
  });

  it("counts visible characters, not code units", () => {
    expect(wishLength("ệ")).toBe(1);
    expect(wishLength("🍚🍚")).toBe(2);
    expect(wishLength("👨‍👩‍👧")).toBe(1);
  });

  it("accepts short wishes and rejects empty, long or non-text ones", () => {
    expect(checkWish(" Cảm ơn bếp! 🍚 ")).toEqual({ ok: true, message: "Cảm ơn bếp! 🍚" });
    expect(checkWish("   \n ")).toEqual({ ok: false, error: "Bạn chưa viết gì." });
    expect(checkWish(null).ok).toBe(false);
    expect(checkWish(42).ok).toBe(false);
    expect(checkWish("a".repeat(WISH_MAX_LENGTH)).ok).toBe(true);
    expect(checkWish("a".repeat(WISH_MAX_LENGTH + 1)).ok).toBe(false);
    // 100 emoji are 200 UTF-16 code units but still fit
    expect(checkWish("🍚".repeat(WISH_MAX_LENGTH)).ok).toBe(true);
  });

  it("spreads the slots over one trip", () => {
    expect(bubbleLayout(2, 7)).toEqual(bubbleLayout(2, 7));
    for (let slot = 0; slot < SKY_SLOTS; slot++) {
      const b = bubbleLayout(slot, SKY_SLOTS);
      expect(b.delay).toBeLessThanOrEqual(0);
      expect(-b.delay).toBeLessThan(BUBBLE_TRIP_SECONDS);
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.left).toBeLessThanOrEqual(60);
    }
  });

  it("cycles through every wish without showing one twice at once", () => {
    expect(firstShown(3)).toEqual([0, 1, 2]);
    expect(firstShown(50)).toHaveLength(SKY_SLOTS);

    // As many wishes as slots: nothing to rotate
    expect(nextShown([0, 1, 2], 1, 3, 3)).toEqual({ shown: [0, 1, 2], cursor: 3 });

    let state = { shown: firstShown(10, 3), cursor: 3 };
    const seen = new Set(state.shown);
    for (let trip = 0; trip < 12; trip++) {
      state = nextShown(state.shown, trip % 3, state.cursor, 10);
      expect(new Set(state.shown).size).toBe(3);
      state.shown.forEach((wish) => seen.add(wish));
    }
    expect(seen.size).toBe(10);

    // Skips a wish that is still in the sky
    expect(nextShown([0, 1, 3], 0, 3, 5).shown).toEqual([4, 1, 3]);
  });

  it("only passes Google profile photos to the wall", () => {
    const google = "https://lh3.googleusercontent.com/a/abc=s96-c";
    expect(wallAvatarUrl(google)).toBe(google);
    expect(wallAvatarUrl("http://lh3.googleusercontent.com/a/abc")).toBeNull();
    expect(wallAvatarUrl("https://evil.example/lh3.googleusercontent.com.png")).toBeNull();
    expect(wallAvatarUrl("https://lh3.googleusercontent.com.evil.example/a")).toBeNull();
    expect(wallAvatarUrl("not a url")).toBeNull();
    expect(wallAvatarUrl(null)).toBeNull();
  });
});
