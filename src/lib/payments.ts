// Monthly lunch bills: the rules shared by the payment card, the admin page and
// the server (src/lib/prisma/bills.ts). Keep it free of server imports.

/**
 * The first month that has bills. Earlier months were settled before the app
 * took payments, so they show no payment status.
 */
export const FIRST_BILL_MONTH = "2026-12";

/**
 * Payment codes look like COM2612K7Q2: the prefix, the bill's month as yyMM,
 * then 4 random characters. The code is the whole transfer content. For
 * automatic matching, SePay's payment-code rule must be: prefix COM, suffix of
 * exactly 8 characters, letters and digits.
 */
export const PAYMENT_CODE_PREFIX = "COM";

/** Upper-case letters and digits that cannot be misread: no 0/O or 1/I */
export const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const CODE_RANDOM_LENGTH = 4;

export const PAYMENT_CODE_PATTERN = /^COM\d{4}[A-HJ-NP-Z2-9]{4}$/;

/** "yyyy-MM", with a real month */
export const isMonthKey = (value: unknown): value is string =>
  typeof value === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(value);

/** Whether `month` ("yyyy-MM") has bills */
export const hasBills = (month: string) =>
  isMonthKey(month) && month >= FIRST_BILL_MONTH;

/** "2026-12" → "12/2026" */
export const monthLabel = (month: string) =>
  month.split("-").reverse().join("/");

/** The code for a bill of `month`, from CODE_RANDOM_LENGTH alphabet characters */
export function paymentCode(month: string, random: string): string {
  if (!isMonthKey(month)) throw new Error(`Invalid month: ${month}`);
  const code = `${PAYMENT_CODE_PREFIX}${month.slice(2, 4)}${month.slice(5, 7)}${random}`;
  if (!PAYMENT_CODE_PATTERN.test(code))
    throw new Error(`Invalid code: ${code}`);
  return code;
}

/** CODE_RANDOM_LENGTH characters, each picked by `pick(alphabetLength)` */
export function randomCodeChars(pick: (max: number) => number): string {
  let chars = "";
  for (let i = 0; i < CODE_RANDOM_LENGTH; i++) {
    chars += CODE_ALPHABET[pick(CODE_ALPHABET.length)];
  }
  return chars;
}

export type BillStatus = "paid" | "partial" | "unpaid";

/** Paid once what came in covers what is owed; more than owed still counts as paid */
export function billStatus(due: number, paid: number): BillStatus {
  if (paid >= due) return "paid";
  return paid > 0 ? "partial" : "unpaid";
}

export const BILL_STATUS_LABELS: Record<BillStatus, string> = {
  paid: "Đã trả",
  partial: "Trả thiếu",
  unpaid: "Chưa trả",
};

/** The account bills are paid to, as people see it */
export interface PayTo {
  bankName: string;
  accountNumber: string;
  accountName: string;
}

/** One person's bill, as the payment card shows it */
export interface BillView {
  month: string;
  name: string;
  meals: number;
  /** What that month's orders cost */
  due: number;
  /** What has come in so far */
  paid: number;
  /** due - paid, never below 0 */
  remaining: number;
  status: BillStatus;
  code: string;
  /** null until the receiving account is set up on the server */
  payTo: PayTo | null;
  /** VietQR payload for the remaining amount; null when nothing is left to pay or payTo is null */
  qrPayload: string | null;
}

/** One person's bill, as the admin stats page lists it */
export interface BillRow {
  billId: string;
  userId: string;
  due: number;
  paid: number;
  status: BillStatus;
  /** Part of the public /pay/<token> link */
  token: string;
  /** Whether an admin marked it paid by hand, so the mark can be undone */
  manual: boolean;
}

/** Path of the public page of one bill */
export const payPath = (token: string) => `/pay/${token}`;

/** Tokens are 24 base64url characters (src/lib/prisma/bills.ts) */
export const isPayToken = (value: unknown): value is string =>
  typeof value === "string" && /^[A-Za-z0-9_-]{24}$/.test(value);
