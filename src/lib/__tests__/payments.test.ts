import { describe, expect, it } from "vitest";
import {
  billStatus,
  monthEnded,
  qrHiddenReason,
  findPaymentCode,
  vietnamMonthKey,
  vietnamMonthRange,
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
    expect(paymentCode("2026-12", "K7Q2")).toBe("LUNCH2612K7Q2");
    expect(paymentCode("2027-01", "ABCD")).toBe("LUNCH2701ABCD");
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

  it("fits SePay's rule: prefix LUNCH then exactly 8 letters or digits", () => {
    const suffix = paymentCode("2026-12", "K7Q2").slice(5);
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

describe("findPaymentCode", () => {
  it("finds the code wherever the bank puts it", () => {
    expect(findPaymentCode("LUNCH2612K7Q2")).toBe("LUNCH2612K7Q2");
    expect(findPaymentCode("NGUYEN VAN A chuyen tien LUNCH2612K7Q2")).toBe(
      "LUNCH2612K7Q2",
    );
    expect(findPaymentCode("MBVCB.123.LUNCH2612K7Q2.CT tu 0123")).toBe(
      "LUNCH2612K7Q2",
    );
    expect(findPaymentCode("LUNCH2612K7Q2NGUYEN VAN A")).toBe("LUNCH2612K7Q2");
  });

  it("forgives case and a separator after the prefix", () => {
    expect(findPaymentCode("lunch2612k7q2")).toBe("LUNCH2612K7Q2");
    expect(findPaymentCode("Lunch 2612K7Q2")).toBe("LUNCH2612K7Q2");
    expect(findPaymentCode("LUNCH-2612K7Q2")).toBe("LUNCH2612K7Q2");
  });

  it("finds nothing in other transfers", () => {
    expect(findPaymentCode("tien com thang 12")).toBeNull();
    expect(findPaymentCode("LUNCH2612")).toBeNull();
    expect(findPaymentCode("LUNCH2612K7O2")).toBeNull(); // O is never in a code
    expect(findPaymentCode("COM2612K7Q2")).toBeNull();
  });
});

describe("Vietnam months", () => {
  it("switches month at midnight Vietnam time, not UTC", () => {
    expect(vietnamMonthKey(new Date("2026-12-31T16:59:59Z"))).toBe("2026-12");
    expect(vietnamMonthKey(new Date("2026-12-31T17:00:00Z"))).toBe("2027-01");
  });

  it("gives the month as instants", () => {
    const { start, end } = vietnamMonthRange(new Date("2026-12-19T03:00:00Z"));
    expect(start.toISOString()).toBe("2026-11-30T17:00:00.000Z");
    expect(end.toISOString()).toBe("2026-12-31T17:00:00.000Z");
  });

  it("shows QR codes only for months that are over, and only when turned on", () => {
    const jan3 = new Date("2027-01-03T03:00:00Z");
    expect(monthEnded("2026-12", jan3)).toBe(true);
    expect(monthEnded("2027-01", jan3)).toBe(false);
    expect(qrHiddenReason("2026-12", true, jan3)).toBeNull();
    expect(qrHiddenReason("2026-12", false, jan3)).toBe("turned-off");
    expect(qrHiddenReason("2027-01", true, jan3)).toBe("month-not-over");
    // Midnight of the 1st in Vietnam is still the 31st in UTC
    expect(qrHiddenReason("2026-12", true, new Date("2026-12-31T17:00:00Z"))).toBeNull();
  });
});
