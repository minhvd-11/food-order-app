import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  calculateAnnualStats,
  findLongestStreak,
  teamPercentile,
} from "../calculateAnnualStats";
import { input, numbersIn, order, weekdaysFrom } from "./fixtures";

// The calculation must not depend on the server's time zone: production runs
// in UTC, local dev in UTC+7. Every case runs under both.
describe.each(["UTC", "Asia/Ho_Chi_Minh"])("calculateAnnualStats, TZ=%s", (tz) => {
  const originalTz = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = tz;
  });
  afterAll(() => {
    process.env.TZ = originalTz;
  });

  it("runs in the intended time zone", () => {
    const offset = new Date(Date.UTC(2026, 0, 1)).getTimezoneOffset();
    expect(offset).toBe(tz === "UTC" ? 0 : -420);
  });

  it("handles a user with no orders without NaN", () => {
    const r = calculateAnnualStats(input([]));

    expect(r.totals).toEqual({
      orders: 0,
      orderDays: 0,
      orderValue: 0,
      averageOrderValue: null,
      foodSelections: 0,
      uniqueFoods: 0,
    });
    expect(r.topFoods).toEqual([]);
    expect(r.favoriteFoodShare).toBeNull();
    expect(r.months).toHaveLength(11);
    expect(r.months.every((m) => m.orderDays === 0 && m.value === 0)).toBe(true);
    expect(r.mostActiveMonths).toEqual([]);
    expect(r.highestValueMonths).toEqual([]);
    expect(r.mostCommonWeekdays).toEqual([]);
    expect(r.longestStreak).toBeNull();
    expect(r.consistency).toBeNull();
    expect(r.orderTime).toEqual({
      medianMinutes: null,
      earliestMinutes: null,
      earliestDate: null,
    });
    expect(r.personality).toBeNull();
    expect(r.awards).toEqual([]);
    expect(r.team.percentile).toBeNull();
    expect(numbersIn(r).some(Number.isNaN)).toBe(false);
  });

  it("counts one order with one food", () => {
    const r = calculateAnnualStats(
      input([order("2026-03-02", { foodNames: ["Gà rang gừng sả"] })]),
    );

    expect(r.totals).toEqual({
      orders: 1,
      orderDays: 1,
      orderValue: 30000,
      averageOrderValue: 30000,
      foodSelections: 1,
      uniqueFoods: 1,
    });
    expect(r.topFoods).toEqual([{ name: "Gà rang gừng sả", count: 1 }]);
    expect(r.favoriteFoodShare).toBe(1);
    expect(r.months[2].orderDays).toBe(1);
    expect(r.mostCommonWeekdays).toEqual([1]); // 2026-03-02 is a Monday
    expect(r.meta.isSparse).toBe(true);
  });

  it("counts two orders on one date as one order day", () => {
    const r = calculateAnnualStats(
      input([order("2026-03-02"), order("2026-03-02", { time: "10:45" })]),
    );

    expect(r.totals.orders).toBe(2);
    expect(r.totals.orderDays).toBe(1);
    expect(r.dailyActivity).toEqual({ "2026-03-02": { orders: 2, value: 60000 } });
  });

  it("counts every item of an order as a food selection", () => {
    const r = calculateAnnualStats(
      input([
        order("2026-03-02"),
        order("2026-03-03", { foodNames: ["A", "B", "C", "D"] }),
      ]),
    );

    expect(r.totals.foodSelections).toBe(7);
  });

  it("counts a 10k order without foods as an order, a day and value", () => {
    const r = calculateAnnualStats(
      input([
        order("2026-03-03", { price: 10000, foodNames: [] }),
        order("2026-03-04"),
      ]),
    );

    expect(r.totals.orders).toBe(2);
    expect(r.totals.orderDays).toBe(2);
    expect(r.totals.orderValue).toBe(40000);
    expect(r.totals.foodSelections).toBe(3);
    expect(r.priceTiers["10k"]).toBe(1);
    expect(r.favoriteFoodShare).toBeCloseTo(1 / 3);
  });

  it("gives a null share when there are no food selections", () => {
    const r = calculateAnnualStats(
      input([order("2026-03-03", { price: 10000, foodNames: [] })]),
    );

    expect(r.topFoods).toEqual([]);
    expect(r.totals.uniqueFoods).toBe(0);
    expect(r.favoriteFoodShare).toBeNull();
  });

  it("ranks foods by count, then Vietnamese name order", () => {
    const r = calculateAnnualStats(
      input([
        order("2026-03-02", { foodNames: ["Đậu tẩm hành", "Bắp cải luộc", "Xôi"] }),
        order("2026-03-03", { foodNames: ["Đậu tẩm hành", "Cá kho", "Xôi"] }),
        order("2026-03-04", { foodNames: ["Xôi", "Bắp cải luộc", "Cá kho"] }),
        order("2026-03-05", { foodNames: ["Đậu tẩm hành", "Bắp cải luộc", "Cá kho"] }),
      ]),
    );

    expect(r.topFoods).toEqual([
      { name: "Bắp cải luộc", count: 3 },
      { name: "Cá kho", count: 3 },
      { name: "Đậu tẩm hành", count: 3 },
      { name: "Xôi", count: 3 },
    ]);
  });

  it("orders a tie for the third podium place by name", () => {
    const r = calculateAnnualStats(
      input([
        order("2026-03-02", { foodNames: ["Xôi", "Giá xào", "Trứng rán"] }),
        order("2026-03-03", { foodNames: ["Xôi", "Giá xào", "Nem rán"] }),
        order("2026-03-04", { foodNames: ["Xôi"] }),
      ]),
    );

    expect(r.topFoods.slice(0, 3).map((f) => f.name)).toEqual([
      "Xôi",
      "Giá xào",
      "Nem rán",
    ]);
    expect(r.topFoods[3]).toEqual({ name: "Trứng rán", count: 1 });
  });

  it("groups spelling variants of a food", () => {
    const r = calculateAnnualStats(
      input([
        order("2026-03-02", { foodNames: ["Đậu tẩm hành"] }),
        order("2026-03-03", { foodNames: ["đậu  tẩm hành "] }),
        order("2026-03-04", { foodNames: ["Đậu tẩm hành"] }),
      ]),
    );

    expect(r.topFoods).toEqual([{ name: "Đậu tẩm hành", count: 3 }]);
    expect(r.totals.uniqueFoods).toBe(1);
  });

  it("always returns January to November and flags the future while they run", () => {
    const r = calculateAnnualStats(
      input(
        [order("2026-01-05"), order("2026-06-15"), order("2026-06-20")],
        { today: "2026-06-15" },
      ),
    );

    expect(r.meta).toEqual({
      year: 2026,
      lastMonth: 11,
      asOfDate: "2026-06-15",
      isComplete: false,
      isSparse: true,
    });
    expect(r.months.map((m) => m.month)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(r.months[1]).toMatchObject({ orderDays: 0, isFuture: false });
    expect(r.months[5]).toMatchObject({ orderDays: 1, isFuture: false });
    expect(r.months[6].isFuture).toBe(true);
    // an order dated after today is not part of the recap yet
    expect(r.totals.orders).toBe(2);
  });

  it("has no future months once November is over, even in December", () => {
    for (const today of ["2026-12-01", "2027-01-15"]) {
      const r = calculateAnnualStats(input([order("2026-03-02")], { today }));

      expect(r.meta.isComplete).toBe(true);
      expect(r.meta.asOfDate).toBe("2026-11-30");
      expect(r.months.some((m) => m.isFuture)).toBe(false);
    }
    // 30 November itself is still running
    const lastDay = calculateAnnualStats(input([], { today: "2026-11-30" }));
    expect(lastDay.meta.isComplete).toBe(false);
  });

  it("finds a highest-value month that differs from the most active one", () => {
    const r = calculateAnnualStats(
      input([
        order("2026-03-02", { price: 10000 }),
        order("2026-03-03", { price: 10000 }),
        order("2026-03-04", { price: 10000 }),
        order("2026-04-01", { price: 40000 }),
        order("2026-04-02", { price: 40000 }),
      ]),
    );

    expect(r.mostActiveMonths).toEqual([3]);
    expect(r.highestValueMonths).toEqual([4]);
  });

  it("keeps a streak across a weekend and a holiday without service", () => {
    // Fri 6/3, Mon 9/3, Tue 10/3, (no service Wed 11/3), Thu 12/3
    const days = ["2026-03-06", "2026-03-09", "2026-03-10", "2026-03-12"];
    const r = calculateAnnualStats(input(days.map((d) => order(d))));

    expect(r.longestStreak).toEqual({
      length: 4,
      start: "2026-03-06",
      end: "2026-03-12",
    });
  });

  it("breaks a streak on a skipped service day and keeps the earliest of equal runs", () => {
    const r = calculateAnnualStats(
      input(
        ["2026-03-02", "2026-03-03", "2026-03-05", "2026-03-06"].map((d) => order(d)),
        { serviceDays: weekdaysFrom("2026-03-02", 5) },
      ),
    );

    expect(r.longestStreak).toEqual({
      length: 2,
      start: "2026-03-02",
      end: "2026-03-03",
    });
  });

  it("counts a streak across a month boundary", () => {
    const days = ["2026-03-30", "2026-03-31", "2026-04-01"];
    const r = calculateAnnualStats(input(days.map((d) => order(d))));

    expect(r.longestStreak).toEqual({
      length: 3,
      start: "2026-03-30",
      end: "2026-04-01",
    });
  });

  it("only counts 1 January to 30 November, at both ends", () => {
    const days = [
      "2025-12-31",
      "2026-01-01",
      "2026-11-27",
      "2026-11-30",
      "2026-12-01",
      "2026-12-31",
    ];
    const r = calculateAnnualStats(
      input(
        days.map((d) => order(d)),
        {
          today: "2027-01-15",
          serviceDays: ["2026-11-27", "2026-11-30", "2026-12-01", "2026-12-02"],
        },
      ),
    );

    expect(r.totals.orders).toBe(3);
    expect(Object.keys(r.dailyActivity)).toEqual([
      "2026-01-01",
      "2026-11-27",
      "2026-11-30",
    ]);
    expect(r.serviceDays).toEqual(["2026-01-01", "2026-11-27", "2026-11-30"]);
    expect(r.longestStreak?.length).toBe(3);
  });

  it("handles 29 February in a leap year", () => {
    const r = calculateAnnualStats(
      input(
        ["2028-02-28", "2028-02-29", "2028-03-01"].map((d) => order(d)),
        { year: 2028, today: "2029-01-10" },
      ),
    );

    expect(r.months[1].orderDays).toBe(2);
    expect(r.months[2].orderDays).toBe(1);
    expect(r.weekdays[1].orderDays).toBe(1); // 2028-02-29 is a Tuesday
    expect(r.longestStreak?.length).toBe(3);
  });

  it("sums every price tier exactly", () => {
    const r = calculateAnnualStats(
      input([
        order("2026-03-02", { price: 10000, foodNames: [] }),
        order("2026-03-03", { price: 30000 }),
        order("2026-03-04", { price: 35000 }),
        order("2026-03-05", { price: 40000 }),
        order("2026-03-06", { price: 32000 }),
      ]),
    );

    expect(r.totals.orderValue).toBe(147000);
    expect(r.totals.averageOrderValue).toBe(29400);
    expect(r.priceTiers).toEqual({ "10k": 1, "30k": 1, "35k": 1, "40k": 1, other: 1 });
  });

  it("measures order time in Vietnam time", () => {
    const r = calculateAnnualStats(
      input([
        order("2026-03-02", { time: "10:40" }),
        order("2026-03-03", { time: "10:20" }),
        order("2026-03-04", { time: "10:30" }),
      ]),
    );

    expect(r.orderTime).toEqual({
      medianMinutes: 10 * 60 + 30,
      earliestMinutes: 10 * 60 + 20,
      earliestDate: "2026-03-03",
    });
  });

  it("measures consistency from the user's first order of the year", () => {
    const r = calculateAnnualStats(
      input([order("2026-03-03"), order("2026-03-05")], {
        serviceDays: ["2026-02-27", ...weekdaysFrom("2026-03-02", 5)],
      }),
    );

    // service days from 3/3: 3, 4, 5, 6 → 2 of 4
    expect(r.consistency).toBe(0.5);
  });

  describe("sparse and regular users", () => {
    const regular = (days: number, overrides = {}) =>
      input(
        weekdaysFrom("2026-03-02", days).map((d) => order(d)),
        overrides,
      );

    it("hides personality, awards and percentile below 10 order days", () => {
      const r = calculateAnnualStats(
        regular(9, { teamOrderDays: [9, 1, 2, 3, 4, 50], openingDays: 2 }),
      );

      expect(r.meta.isSparse).toBe(true);
      expect(r.personality).toBeNull();
      expect(r.awards).toEqual([]);
      expect(r.team.percentile).toBeNull();
    });

    it("shows them from 10 order days", () => {
      const r = calculateAnnualStats(
        regular(10, { teamOrderDays: [10, 1, 2, 3, 4, 50], openingDays: 2 }),
      );

      expect(r.meta.isSparse).toBe(false);
      expect(r.personality).not.toBeNull();
      expect(r.team.percentile).toBe(80);
      expect(r.awards.map((a) => a.kind)).toEqual([
        "topFood",
        "activeMonth",
        "weekday",
        "streak",
        "diverseMonth",
        "earliestOrder",
        "opening",
      ]);
      expect(r.openingDays).toBe(2);
    });

    it("leaves out the opening award when the user never ordered first", () => {
      const r = calculateAnnualStats(regular(10));

      expect(r.awards.map((a) => a.kind)).not.toContain("opening");
    });

    it("picks a personality from the measures", () => {
      const r = calculateAnnualStats(
        input(
          weekdaysFrom("2026-03-02", 10).map((d, i) =>
            order(d, { price: i < 3 ? 40000 : 30000 }),
          ),
        ),
      );

      expect(r.personality).toBe("ngap-mom");
    });
  });

  describe("team figures", () => {
    it("reports the team's favorite food and whether it is in the user's top 3", () => {
      const teamFoodCounts = [
        { name: "Đậu tẩm hành", count: 400 },
        { name: "đậu tẩm hành", count: 78 },
        { name: "Bắp cải luộc", count: 290 },
      ];
      const fan = calculateAnnualStats(input([order("2026-03-02")], { teamFoodCounts }));
      const other = calculateAnnualStats(
        input([order("2026-03-02", { foodNames: ["Xôi"] })], { teamFoodCounts }),
      );

      expect(fan.team.favoriteFoods).toEqual([{ name: "Đậu tẩm hành", count: 478 }]);
      expect(fan.team.favoriteInUserTop3).toBe(true);
      expect(other.team.favoriteInUserTop3).toBe(false);
    });

    it("has no team favorite when nobody picked a food", () => {
      const r = calculateAnnualStats(input([]));

      expect(r.team.favoriteFoods).toEqual([]);
      expect(r.team.favoriteInUserTop3).toBe(false);
    });
  });
});

describe("teamPercentile", () => {
  it("is the share of other users with fewer order days, rounded down", () => {
    expect(teamPercentile([1, 5, 10, 20, 30], 20)).toBe(75);
    expect(teamPercentile([1, 5, 10, 20, 30, 40], 20)).toBe(60);
  });

  it("does not count users with the same number of days as fewer", () => {
    expect(teamPercentile([10, 10, 10, 20, 5], 10)).toBe(25);
  });

  it("returns 0 for the user with the fewest days", () => {
    expect(teamPercentile([3, 5, 10, 20, 30], 3)).toBe(0);
  });

  it("is null for a team under 5 people", () => {
    expect(teamPercentile([1, 2, 3, 4], 4)).toBeNull();
  });
});

describe("findLongestStreak", () => {
  it("is null without order days", () => {
    expect(findLongestStreak(["2026-03-02"], new Set())).toBeNull();
  });
});
