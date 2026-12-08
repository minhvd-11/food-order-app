import { orderDateKey } from "@/lib/orderDate";

// Asia/Ho_Chi_Minh is UTC+7 all year (no daylight saving)
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

/** Today's date in Vietnam as "yyyy-MM-dd", whatever the server's time zone */
export function vietnamDateKey(now: Date = new Date()) {
  return orderDateKey(now.getTime() + VIETNAM_OFFSET_MS);
}

/** Minutes after midnight, Vietnam time, of a real timestamp such as Order.createdAt */
export function vietnamMinutesOfDay(at: Date) {
  const shifted = new Date(at.getTime() + VIETNAM_OFFSET_MS);
  return shifted.getUTCHours() * 60 + shifted.getUTCMinutes();
}

/** ISO weekday (1 = Monday … 7 = Sunday) of a "yyyy-MM-dd" key */
export function isoWeekday(dateKey: string) {
  const day = new Date(`${dateKey}T00:00:00Z`).getUTCDay();
  return day === 0 ? 7 : day;
}
