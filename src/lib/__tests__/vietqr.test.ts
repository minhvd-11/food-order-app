import { describe, expect, it } from "vitest";
import {
  crc16,
  MB_BANK_BIN,
  readFields,
  vietQrPayload,
  vietQrProblem,
} from "../vietqr";

const transfer = {
  bankBin: MB_BANK_BIN,
  accountNumber: "0123456789",
  amount: 450000,
  content: "COM2612K7Q2",
};

describe("crc16", () => {
  it("matches the CRC-16/CCITT-FALSE check value", () => {
    expect(crc16("123456789")).toBe("29B1");
  });

  it("pads to 4 hex digits", () => {
    expect(crc16("")).toBe("FFFF");
  });
});

describe("vietQrPayload", () => {
  const payload = vietQrPayload(transfer);
  const fields = readFields(payload);

  it("writes the NAPAS transfer fields", () => {
    expect(fields.get("00")).toBe("01");
    expect(fields.get("01")).toBe("12");
    expect(fields.get("53")).toBe("704");
    expect(fields.get("54")).toBe("450000");
    expect(fields.get("58")).toBe("VN");
    expect(fields.get("62")).toBe("0811COM2612K7Q2");
  });

  it("names the bank and account under NAPAS's GUID", () => {
    const merchant = readFields(fields.get("38")!);
    expect(merchant.get("00")).toBe("A000000727");
    expect(merchant.get("02")).toBe("QRIBFTTA");
    const beneficiary = readFields(merchant.get("01")!);
    expect(beneficiary.get("00")).toBe("970422");
    expect(beneficiary.get("01")).toBe("0123456789");
  });

  it("ends with a CRC over everything before it, its own id included", () => {
    expect(payload.slice(-8, -4)).toBe("6304");
    expect(fields.get("63")).toBe(crc16(payload.slice(0, -4)));
    expect([...fields.keys()].at(-1)).toBe("63");
  });

  it("refuses what banks would reject", () => {
    expect(vietQrProblem({ ...transfer, amount: 0 })).not.toBeNull();
    expect(vietQrProblem({ ...transfer, amount: 1.5 })).not.toBeNull();
    expect(vietQrProblem({ ...transfer, content: "Tiền cơm" })).not.toBeNull();
    expect(vietQrProblem({ ...transfer, bankBin: "MB" })).not.toBeNull();
    expect(() => vietQrPayload({ ...transfer, accountNumber: "" })).toThrow();
  });
});
