// Posts into the day's lunch thread in the Daily Lunch space via the incoming webhook.
// Every message of a day carries the same threadKey, so the morning card, the
// reminder and the lock summary all land in one thread instead of new ones.
import { orderDateKey } from "@/lib/orderDate";

const SITE_URL = process.env.SITE_URL || "https://daily-lunch-2025.vercel.app";

export function isLunchThreadConfigured(): boolean {
  return !!process.env.GOOGLE_CHAT_WEBHOOK;
}

/** The thread key of an order day (a midnight-UTC day key, see orderDay). */
export function lunchThreadKey(day: Date): string {
  return `lunch-${orderDateKey(day)}`;
}

/** The webhook URL with replies enabled: falls back to a new thread when the key is unseen. */
function threadedWebhookUrl(webhook: string): string {
  const url = new URL(webhook);
  url.searchParams.set(
    "messageReplyOption",
    "REPLY_MESSAGE_FALLBACK_TO_NEW_THREAD",
  );
  return url.toString();
}

/** Posts a message into the day's thread. Throws on failure; callers decide whether that matters. */
export async function postToLunchThread(
  day: Date,
  payload: Record<string, unknown>,
): Promise<void> {
  const webhook = process.env.GOOGLE_CHAT_WEBHOOK;
  if (!webhook) throw new Error("GOOGLE_CHAT_WEBHOOK is not set");

  const res = await fetch(threadedWebhookUrl(webhook), {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=UTF-8" },
    body: JSON.stringify({
      ...payload,
      thread: { threadKey: lunchThreadKey(day) },
    }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Google Chat webhook ${res.status}: ${text}`);
  }
}

/**
 * Same as postToLunchThread but never throws: a Chat problem must not fail
 * the lock or reopen that already happened.
 */
export async function postToLunchThreadSafely(
  day: Date,
  payload: Record<string, unknown>,
  label: string,
): Promise<boolean> {
  if (!isLunchThreadConfigured()) return false;
  try {
    await postToLunchThread(day, payload);
    return true;
  } catch (err) {
    console.error(`Failed to post ${label} to the lunch thread:`, err);
    return false;
  }
}

export type SummaryOrder = {
  userName: string;
  foodNames: string[];
  note?: string | null;
  price: number;
};

/**
 * Chat reads "<users/all>" as a mention of everyone and "<url|text>" as a
 * link under any text, and names and notes come from anyone who orders, signed
 * in or not. Look-alike angle quotes keep such text readable but inert.
 */
export function inertChatText(text: string): string {
  return text.replace(/</g, "‹").replace(/>/g, "›");
}

function formatVnd(amount: number): string {
  return `${new Intl.NumberFormat("vi-VN").format(amount)}đ`;
}

/**
 * The lock summary, in the same "1. Name: foods (note)" lines as the
 * "Sao chép danh sách" button so it can be forwarded to the restaurant as is.
 */
export function buildLockSummaryText(opts: {
  dateText: string;
  orders: SummaryOrder[];
}): string {
  const { dateText, orders } = opts;

  if (orders.length === 0) {
    return `🔒 *Đã chốt đơn ${dateText}* — hôm nay không có ai đặt.`;
  }

  const total = orders.reduce((sum, o) => sum + o.price, 0);
  const lines = orders.map((o, index) => {
    const items = o.foodNames.map(inertChatText).join(", ");
    const note = o.note?.trim() ? ` (${inertChatText(o.note.trim())})` : "";
    return `${index + 1}. ${inertChatText(o.userName)}: ${items}${note}`;
  });

  return [
    `🔒 *Đã chốt đơn ${dateText}* — ${orders.length} suất, tổng ${formatVnd(total)}`,
    "",
    ...lines,
  ].join("\n");
}

export function buildReopenText(): string {
  return `🔓 *Đã mở lại đặt đơn* — ai cần đặt thêm vào đặt nhé 👉 ${SITE_URL}`;
}

export function buildReminderText(orderCount: number): string {
  const progress =
    orderCount > 0 ? `Đã có ${orderCount} người đặt.` : "Chưa có ai đặt.";
  return `⏰ *Sắp chốt đơn!* ${progress} Ai chưa đặt vào đặt nhé 👉 ${SITE_URL}`;
}
