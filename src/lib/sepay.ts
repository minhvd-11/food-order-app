// Server only: checking and reading SePay's webhook calls, without touching the
// database (src/app/api/payments/sepay/route.ts does that). SePay posts one
// call per transaction on the linked account, and retries the same `id` for
// about 33 minutes when we fail to answer 200 {"success": true}.
// Docs: https://developer.sepay.vn/vi/sepay-webhooks/tich-hop-webhook
import { createHmac, timingSafeEqual } from "node:crypto";

/** SePay rejects signatures older or newer than this, and so do we */
export const MAX_CLOCK_SKEW_SECONDS = 300;

export interface SepayAuthConfig {
  /** Secret Key of a webhook using "HMAC-SHA256" authentication */
  hmacSecret?: string;
  /** API key of a webhook using "API Key" authentication */
  apiKey?: string;
}

export type AuthResult =
  { ok: true } | { ok: false; status: 401 | 503; message: string };

const sameText = (a: string, b: string) => {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
};

/** `sha256=` + hex HMAC-SHA256 of `{timestamp}.{raw body}` */
export function sepaySignature(
  secret: string,
  timestamp: string,
  rawBody: string,
) {
  const hex = createHmac("sha256", secret)
    .update(`${timestamp}.${rawBody}`)
    .digest("hex");
  return `sha256=${hex}`;
}

/**
 * Whether a call really comes from SePay: a valid HMAC signature
 * (X-SePay-Signature, X-SePay-Timestamp) or the API key
 * (Authorization: Apikey <key>), whichever is configured.
 */
export function checkSepayAuth(
  headers: Headers,
  rawBody: string,
  config: SepayAuthConfig,
  nowSeconds: number,
): AuthResult {
  if (!config.hmacSecret && !config.apiKey) {
    return { ok: false, status: 503, message: "Webhook is not configured" };
  }

  if (config.hmacSecret) {
    const signature = headers.get("x-sepay-signature") ?? "";
    const timestamp = headers.get("x-sepay-timestamp") ?? "";
    if (signature && /^\d{1,12}$/.test(timestamp)) {
      if (Math.abs(nowSeconds - Number(timestamp)) > MAX_CLOCK_SKEW_SECONDS) {
        return { ok: false, status: 401, message: "Request expired" };
      }
      const expected = sepaySignature(config.hmacSecret, timestamp, rawBody);
      if (sameText(signature.toLowerCase(), expected)) return { ok: true };
      return { ok: false, status: 401, message: "Invalid signature" };
    }
  }

  if (config.apiKey) {
    const auth = headers.get("authorization") ?? "";
    if (
      auth.startsWith("Apikey ") &&
      sameText(auth.slice(7).trim(), config.apiKey)
    ) {
      return { ok: true };
    }
  }
  return { ok: false, status: 401, message: "Unauthorized" };
}

/** An incoming transfer, as we keep it */
export interface SepayTransfer {
  /** SePay's transaction id, as text: the same on every retry and replay */
  sepayId: string;
  amount: number;
  content: string;
  /** SePay's own reading of the payment code, if any */
  code: string | null;
  reference: string | null;
  transferredAt: Date;
}

export type ParseResult =
  | { kind: "transfer"; transfer: SepayTransfer }
  | { kind: "ignored"; reason: string }
  | { kind: "invalid"; message: string };

/** "2024-07-02 11:08:33", Vietnam time */
export function parseVietnamTime(text: string): Date | null {
  const match = text.match(/^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2}:\d{2})$/);
  if (!match) return null;
  const date = new Date(`${match[1]}T${match[2]}+07:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

const text = (value: unknown) =>
  typeof value === "string"
    ? value
    : typeof value === "number"
      ? String(value)
      : "";

/** Reads a webhook body: JSON, or a form, as SePay can send either */
export function parseSepayBody(
  rawBody: string,
  contentType: string,
): ParseResult {
  let payload: Record<string, unknown>;
  try {
    payload = contentType.includes("application/x-www-form-urlencoded")
      ? Object.fromEntries(new URLSearchParams(rawBody))
      : (JSON.parse(rawBody) as Record<string, unknown>);
  } catch {
    return { kind: "invalid", message: "Body is not JSON" };
  }
  if (!payload || typeof payload !== "object") {
    return { kind: "invalid", message: "Body is not an object" };
  }

  const id = text(payload.id);
  if (!/^\d+$/.test(id)) return { kind: "invalid", message: "Missing id" };
  // The dashboard's "Gửi thử" button sends a mock id such as 0
  if (Number(id) === 0) return { kind: "ignored", reason: "test call" };
  if (text(payload.transferType) !== "in") {
    return { kind: "ignored", reason: "outgoing transfer" };
  }

  const amount = Number(payload.transferAmount);
  if (!Number.isSafeInteger(amount) || amount <= 0) {
    return { kind: "invalid", message: "Invalid transferAmount" };
  }
  const transferredAt = parseVietnamTime(text(payload.transactionDate));
  if (!transferredAt) {
    return { kind: "invalid", message: "Invalid transactionDate" };
  }

  return {
    kind: "transfer",
    transfer: {
      sepayId: id,
      amount,
      content: text(payload.content).slice(0, 500),
      code: text(payload.code) || null,
      reference: text(payload.referenceCode).slice(0, 100) || null,
      transferredAt,
    },
  };
}
