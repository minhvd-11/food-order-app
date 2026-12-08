import { describe, expect, it } from "vitest";
import {
  PERSONALITY_THRESHOLDS as t,
  pickPersonality,
  type PersonalityMeasures,
} from "../personality";

// A regular user who matches no rule
const plain: PersonalityMeasures = {
  orderDays: 15,
  share40k: 0,
  share35kOrMore: 0,
  favoriteShare: 0.1,
  variety: 0.4,
  consistency: 0.3,
  openingDays: 0,
};

const pick = (overrides: Partial<PersonalityMeasures>) =>
  pickPersonality({ ...plain, ...overrides });

describe("pickPersonality", () => {
  it("falls back to 'cân bằng' when no rule matches", () => {
    expect(pickPersonality(plain)).toBe("can-bang");
  });

  it("Ngập mồm: 40k share at the threshold, not just below", () => {
    expect(pick({ share40k: t.ngapMomShare40k, share35kOrMore: 0.3 })).toBe("ngap-mom");
    expect(pick({ share40k: 0.29, share35kOrMore: 0.29 })).toBe("can-bang");
  });

  it("Đều như vắt tranh: needs both enough days and consistency", () => {
    expect(pick({ orderDays: 30, consistency: 0.55 })).toBe("deu-nhu-vat-tranh");
    expect(pick({ orderDays: 29, consistency: 0.9 })).toBe("can-bang");
    expect(pick({ orderDays: 60, consistency: 0.54 })).toBe("can-bang");
    // 33 of 60 is exactly 0.55
    expect(pick({ orderDays: 33, consistency: 33 / 60 })).toBe("deu-nhu-vat-tranh");
  });

  it("Người mở hàng: opening days at the threshold", () => {
    expect(pick({ openingDays: t.nguoiMoHangOpeningDays })).toBe("nguoi-mo-hang");
    expect(pick({ openingDays: t.nguoiMoHangOpeningDays - 1 })).toBe("can-bang");
  });

  it("Hội ăn no: 35k-or-more share at the threshold", () => {
    expect(pick({ share35kOrMore: 0.6 })).toBe("hoi-an-no");
    expect(pick({ share35kOrMore: 0.59 })).toBe("can-bang");
  });

  it("Chung thủy: favorite share at the threshold", () => {
    expect(pick({ favoriteShare: 0.12 })).toBe("chung-thuy");
    expect(pick({ favoriteShare: 0.119 })).toBe("can-bang");
    expect(pick({ favoriteShare: null })).toBe("can-bang");
  });

  it("Nhà thám hiểm: needs both enough days and variety", () => {
    expect(pick({ orderDays: 20, variety: 0.5 })).toBe("nha-tham-hiem");
    expect(pick({ orderDays: 19, variety: 0.9 })).toBe("can-bang");
    expect(pick({ orderDays: 40, variety: 0.49 })).toBe("can-bang");
  });

  it("checks the rules in priority order", () => {
    const all: Partial<PersonalityMeasures> = {
      orderDays: 40,
      share40k: 0.5,
      share35kOrMore: 0.8,
      consistency: 0.9,
      openingDays: 20,
      favoriteShare: 0.2,
      variety: 0.7,
    };
    expect(pick(all)).toBe("ngap-mom");
    expect(pick({ ...all, share40k: 0 })).toBe("deu-nhu-vat-tranh");
    expect(pick({ ...all, share40k: 0, consistency: 0 })).toBe("nguoi-mo-hang");
    expect(pick({ ...all, share40k: 0, consistency: 0, openingDays: 0 })).toBe(
      "hoi-an-no",
    );
    expect(
      pick({ ...all, share40k: 0, consistency: 0, openingDays: 0, share35kOrMore: 0 }),
    ).toBe("chung-thuy");
    expect(
      pick({
        ...all,
        share40k: 0,
        consistency: 0,
        openingDays: 0,
        share35kOrMore: 0,
        favoriteShare: 0,
      }),
    ).toBe("nha-tham-hiem");
  });
});
