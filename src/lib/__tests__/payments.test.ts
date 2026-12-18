import { describe, expect, it } from "vitest";
import {
  billStatus,
  CODE_ALPHABET,
  hasBills,
  isMonthKey,
  isPayToken,
  monthLabel,
  PAYMENT_CODE_PATTERN,
  paymentCode,
  randomCodeChars,
} from "../payments";

describe("payment codes", () => {
  it("puts the month as yyMM after the prefix", () => {
    expect(paymentCode("2026-12", "K7Q2")).toBe("COM2612K7Q2");
    expect(paymentCode("2027-01", "ABCD")).toBe("COM2701ABCD");
  });

  it("refuses characters that read alike, and bad months", () => {
    expect(() => paymentCode("2026-12", "K7O2")).toThrow();
    expect(() => paymentCode("2026-12", "K712")).toThrow();
    expect(() => paymentCode("2026-13", "K7Q2")).toThrow();
  });

  it("makes random suffixes from the alphabet only", () => {
    expect(CODE_ALPHABET).not.toMatch(/[01IO]/);
    expect(randomCodeChars(() => 0)).toBe("AAAA");
    expect(randomCodeChars((max) => max - 1)).toBe("9999");
    let i = 0;
    const code = paymentCode(
      "2026-12",
      randomCodeChars(() => (i++ * 7) % 32),
    );
    expect(code).toMatch(PAYMENT_CODE_PATTERN);
  });

  it("fits SePay's rule: prefix COM then exactly 8 letters or digits", () => {
    const suffix = paymentCode("2026-12", "K7Q2").slice(3);
    expect(suffix).toMatch(/^[0-9A-Z]{8}$/);
  });
});

describe("billStatus", () => {
  it("is paid once payments cover what is owed", () => {
    expect(billStatus(450000, 450000)).toBe("paid");
    expect(billStatus(450000, 500000)).toBe("paid");
    expect(billStatus(450000, 100000)).toBe("partial");
    expect(billStatus(450000, 0)).toBe("unpaid");
  });
});

describe("months and tokens", () => {
  it("only bills months from the first bill month on", () => {
    expect(hasBills("2026-11")).toBe(false);
    expect(hasBills("2026-12")).toBe(true);
    expect(hasBills("2027-03")).toBe(true);
    expect(hasBills("2026-1")).toBe(false);
  });

  it("checks month keys and labels them", () => {
    expect(isMonthKey("2026-12")).toBe(true);
    expect(isMonthKey("2026-00")).toBe(false);
    expect(isMonthKey(202612)).toBe(false);
    expect(monthLabel("2026-12")).toBe("12/2026");
  });

  it("accepts only 24-character base64url tokens", () => {
    expect(isPayToken("abcdefghijklmnopqrstuv-_")).toBe(true);
    expect(isPayToken("abc")).toBe(false);
    expect(isPayToken("abcdefghijklmnopqrstuv/=")).toBe(false);
  });
});
