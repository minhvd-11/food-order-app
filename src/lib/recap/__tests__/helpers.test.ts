import { describe, expect, it } from "vitest";
import { orderDateKey, orderYearRange } from "@/lib/orderDate";
import { foodKey, rankFoods } from "../foodName";
import { resolveRecapProfile } from "../resolveProfile";
import { isoWeekday, vietnamDateKey, vietnamMinutesOfDay } from "../time";
import { parseRecapYear, recapLastDay, recapRange } from "../year";

describe("orderYearRange", () => {
  it("is the half-open UTC calendar year", () => {
    const { start, end } = orderYearRange(2026);
    expect(start.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(end.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  it("includes 31 December and excludes the next 1 January", () => {
    const { start, end } = orderYearRange(2026);
    const inside = (key: string) => {
      const day = new Date(`${key}T00:00:00Z`);
      return day >= start && day < end;
    };
    expect(inside("2025-12-31")).toBe(false);
    expect(inside("2026-01-01")).toBe(true);
    expect(inside("2026-12-31")).toBe(true);
    expect(inside("2027-01-01")).toBe(false);
  });

  it("covers 29 February in a leap year", () => {
    const { end } = orderYearRange(2028);
    expect(new Date("2028-02-29T00:00:00Z") < end).toBe(true);
    expect(orderDateKey(new Date("2028-02-29T00:00:00Z"))).toBe("2028-02-29");
  });
});

describe("Vietnam time helpers", () => {
  it("gives Vietnam's date, which is ahead of UTC after 17:00 UTC", () => {
    expect(vietnamDateKey(new Date("2026-12-31T16:59:00Z"))).toBe("2026-12-31");
    expect(vietnamDateKey(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01-01");
  });

  it("gives minutes after midnight in Vietnam", () => {
    expect(vietnamMinutesOfDay(new Date("2026-03-02T03:34:00Z"))).toBe(10 * 60 + 34);
    expect(vietnamMinutesOfDay(new Date("2026-03-02T17:05:00Z"))).toBe(5);
  });

  it("gives ISO weekdays", () => {
    expect(isoWeekday("2026-03-02")).toBe(1);
    expect(isoWeekday("2026-03-08")).toBe(7);
  });
});

describe("parseRecapYear", () => {
  it("accepts 2026 up to the current year", () => {
    expect(parseRecapYear("2026", "2026-12-08")).toBe(2026);
    expect(parseRecapYear("2027", "2027-01-01")).toBe(2027);
  });

  it("rejects earlier years, future years and non-years", () => {
    expect(parseRecapYear("2025", "2026-12-08")).toBeNull();
    expect(parseRecapYear("2027", "2026-12-31")).toBeNull();
    for (const bad of ["", "abc", "20260", "2026.0", "+2026", " 2026"]) {
      expect(parseRecapYear(bad, "2026-12-08")).toBeNull();
    }
  });
});

describe("recap period", () => {
  it("runs from 1 January to 30 November, half-open in UTC", () => {
    const { start, end } = recapRange(2026);
    expect(start.toISOString()).toBe("2026-01-01T00:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-01T00:00:00.000Z");
    expect(recapLastDay(2026)).toBe("2026-11-30");
  });
});

describe("food names", () => {
  it("normalizes case, spacing and Unicode form, but keeps accents", () => {
    expect(foodKey("  ĐẬU   tẩm hành ")).toBe("đậu tẩm hành");
    expect(foodKey("Đậu tẩm hành".normalize("NFD"))).toBe("đậu tẩm hành");
    expect(foodKey("Dau tam hanh")).not.toBe(foodKey("Đậu tẩm hành"));
  });

  it("shows each group with its most common spelling", () => {
    const ranked = rankFoods([
      { name: "đậu tẩm hành", count: 1 },
      { name: "Đậu tẩm hành", count: 3 },
      { name: "ĐẬU TẨM HÀNH", count: 1 },
      { name: "Bắp cải luộc", count: 2 },
    ]);
    expect(ranked.map(({ name, count }) => ({ name, count }))).toEqual([
      { name: "Đậu tẩm hành", count: 5 },
      { name: "Bắp cải luộc", count: 2 },
    ]);
  });
});

describe("resolveRecapProfile", () => {
  const profiles = {
    "uuid-1": { id: "uuid-1" },
    "legacy@teko.vn": { id: "legacy" },
  } as Record<string, { id: string }>;
  const lookups = {
    byId: async (id: string) => profiles[id] ?? null,
    byEmail: async (email: string) => profiles[email] ?? null,
  };

  it("finds the profile by the session user's ID", async () => {
    expect(await resolveRecapProfile({ id: "uuid-1" }, lookups)).toEqual({ id: "uuid-1" });
  });

  it("falls back to the email only when it is confirmed", async () => {
    const legacy = { id: "uuid-2", email: "legacy@teko.vn" };
    expect(
      await resolveRecapProfile(
        { ...legacy, email_confirmed_at: "2026-01-01T00:00:00Z" },
        lookups,
      ),
    ).toEqual({ id: "legacy" });
    expect(await resolveRecapProfile(legacy, lookups)).toBeNull();
    expect(
      await resolveRecapProfile({ ...legacy, email_confirmed_at: null }, lookups),
    ).toBeNull();
  });

  it("returns null when nothing matches", async () => {
    expect(
      await resolveRecapProfile(
        { id: "uuid-3", email: "new@teko.vn", email_confirmed_at: "2026-01-01" },
        lookups,
      ),
    ).toBeNull();
  });
});
