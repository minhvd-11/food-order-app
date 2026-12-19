import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  checkSepayAuth,
  parseSepayBody,
  parseVietnamTime,
  sepaySignature,
} from "../sepay";

const secret = "test-secret";
const body = JSON.stringify({
  id: 92704,
  gateway: "MBBank",
  transactionDate: "2026-12-02 11:08:33",
  accountNumber: "0123456789",
  subAccount: "",
  code: null,
  content: "LUNCH2612K7Q2 NGUYEN VAN A chuyen tien",
  transferType: "in",
  description: "NGUYEN VAN A chuyen tien",
  transferAmount: 450000,
  accumulated: 0,
  referenceCode: "FT26336ABC123",
});
const now = 1_765_000_000;

const signed = (timestamp: number, payload = body, key = secret) =>
  new Headers({
    "x-sepay-timestamp": String(timestamp),
    "x-sepay-signature": `sha256=${createHmac("sha256", key).update(`${timestamp}.${payload}`).digest("hex")}`,
  });

describe("checkSepayAuth with HMAC", () => {
  it("accepts SePay's signature of `{timestamp}.{raw body}`", () => {
    expect(
      checkSepayAuth(signed(now), body, { hmacSecret: secret }, now),
    ).toEqual({ ok: true });
    expect(sepaySignature(secret, String(now), body)).toBe(
      signed(now).get("x-sepay-signature"),
    );
  });

  it("rejects a changed body, another key, or no signature", () => {
    expect(
      checkSepayAuth(signed(now), body + " ", { hmacSecret: secret }, now).ok,
    ).toBe(false);
    expect(
      checkSepayAuth(
        signed(now, body, "other"),
        body,
        { hmacSecret: secret },
        now,
      ).ok,
    ).toBe(false);
    expect(
      checkSepayAuth(new Headers(), body, { hmacSecret: secret }, now).ok,
    ).toBe(false);
  });

  it("rejects timestamps more than 5 minutes off", () => {
    expect(
      checkSepayAuth(signed(now - 300), body, { hmacSecret: secret }, now).ok,
    ).toBe(true);
    expect(
      checkSepayAuth(signed(now - 301), body, { hmacSecret: secret }, now),
    ).toMatchObject({
      ok: false,
      message: "Request expired",
    });
    expect(
      checkSepayAuth(signed(now + 301), body, { hmacSecret: secret }, now).ok,
    ).toBe(false);
  });
});

describe("checkSepayAuth with an API key", () => {
  const config = { apiKey: "k3y" };
  it("accepts `Authorization: Apikey <key>` only", () => {
    const auth = (value: string) => new Headers({ authorization: value });
    expect(checkSepayAuth(auth("Apikey k3y"), body, config, now).ok).toBe(true);
    expect(checkSepayAuth(auth("Apikey nope"), body, config, now).ok).toBe(
      false,
    );
    expect(checkSepayAuth(auth("Bearer k3y"), body, config, now).ok).toBe(
      false,
    );
  });

  it("refuses everything when nothing is configured", () => {
    expect(checkSepayAuth(signed(now), body, {}, now)).toMatchObject({
      ok: false,
      status: 503,
    });
  });
});

describe("parseSepayBody", () => {
  it("reads an incoming transfer", () => {
    const result = parseSepayBody(body, "application/json");
    expect(result).toEqual({
      kind: "transfer",
      transfer: {
        sepayId: "92704",
        amount: 450000,
        content: "LUNCH2612K7Q2 NGUYEN VAN A chuyen tien",
        code: null,
        reference: "FT26336ABC123",
        transferredAt: new Date("2026-12-02T04:08:33Z"),
      },
    });
  });

  it("reads a form-encoded body too", () => {
    const form = new URLSearchParams({
      id: "7",
      transferType: "in",
      transferAmount: "10000",
      transactionDate: "2026-12-02 11:08:33",
      content: "LUNCH2612K7Q2",
    }).toString();
    const result = parseSepayBody(form, "application/x-www-form-urlencoded");
    expect(result.kind === "transfer" && result.transfer.amount).toBe(10000);
  });

  it("ignores outgoing transfers and the dashboard's test call", () => {
    const out = JSON.stringify({ ...JSON.parse(body), transferType: "out" });
    expect(parseSepayBody(out, "application/json").kind).toBe("ignored");
    const test = JSON.stringify({ ...JSON.parse(body), id: 0 });
    expect(parseSepayBody(test, "application/json").kind).toBe("ignored");
  });

  it("refuses bodies it cannot trust", () => {
    expect(parseSepayBody("not json", "application/json").kind).toBe("invalid");
    const noAmount = JSON.stringify({
      ...JSON.parse(body),
      transferAmount: -5,
    });
    expect(parseSepayBody(noAmount, "application/json").kind).toBe("invalid");
    const noDate = JSON.stringify({
      ...JSON.parse(body),
      transactionDate: "yesterday",
    });
    expect(parseSepayBody(noDate, "application/json").kind).toBe("invalid");
  });
});

describe("parseVietnamTime", () => {
  it("reads SePay's local time as UTC+7", () => {
    expect(parseVietnamTime("2027-01-01 00:30:00")?.toISOString()).toBe(
      "2026-12-31T17:30:00.000Z",
    );
    expect(parseVietnamTime("2027-13-01 00:30:00")).toBeNull();
  });
});
