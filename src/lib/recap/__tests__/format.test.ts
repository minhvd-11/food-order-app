import { describe, expect, it } from "vitest";
import { displayFoodName } from "../foodName";
import {
  formatDate,
  formatDayMonth,
  formatPercent,
  formatTime,
  formatVndShort,
  joinVi,
  weekdayName,
} from "../format";
import { isRecapPromoActive } from "../promo";

describe("recap formatting", () => {
  it("formats numbers, money, percents and times the Vietnamese way", () => {
    expect(formatVndShort(4785000)).toBe("4.785.000đ");
    expect(formatPercent(0.134)).toBe("13%");
    expect(formatTime(664)).toBe("11:04");
    expect(formatTime(5)).toBe("00:05");
  });

  it("formats date keys", () => {
    expect(formatDayMonth("2026-02-04")).toBe("04/02");
    expect(formatDate("2026-02-04")).toBe("04/02/2026");
    expect(weekdayName(1)).toBe("Thứ Hai");
    expect(weekdayName(7)).toBe("Chủ Nhật");
  });

  it("joins lists with 'và'", () => {
    expect(joinVi([])).toBe("");
    expect(joinVi(["Tháng 5"])).toBe("Tháng 5");
    expect(joinVi(["Tháng 5", "Tháng 7"])).toBe("Tháng 5 và Tháng 7");
    expect(joinVi(["A", "B", "C"])).toBe("A, B và C");
    const months = ["Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5"];
    expect(joinVi(months.slice(0, 4), { max: 3, unit: "tháng" })).toBe(
      "Tháng 1, Tháng 2, Tháng 3 và Tháng 4",
    );
    expect(joinVi(months, { max: 3, unit: "tháng" })).toBe("Tháng 1, Tháng 2, Tháng 3 và 2 tháng khác");
  });

  it("capitalizes stored food names", () => {
    expect(displayFoodName("đậu tẩm hành")).toBe("Đậu tẩm hành");
    expect(displayFoodName(" Gà rang ")).toBe("Gà rang");
    expect(displayFoodName("")).toBe("");
  });
});

describe("isRecapPromoActive", () => {
  it("runs from 1 December 2026 to 31 January 2027, Vietnam time", () => {
    expect(isRecapPromoActive(new Date("2026-11-30T16:59:00Z"))).toBe(false);
    expect(isRecapPromoActive(new Date("2026-11-30T17:00:00Z"))).toBe(true);
    expect(isRecapPromoActive(new Date("2027-01-31T16:59:00Z"))).toBe(true);
    expect(isRecapPromoActive(new Date("2027-01-31T17:00:00Z"))).toBe(false);
  });
});
