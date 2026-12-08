// Vietnamese formatting for the recap page

export const formatNumber = (value: number) => value.toLocaleString("vi-VN");

export const formatVndShort = (value: number) => `${formatNumber(value)}đ`;

/** 0.134 → "13%" */
export const formatPercent = (ratio: number) => `${Math.round(ratio * 100)}%`;

/** Minutes after midnight → "10:34" */
export function formatTime(minutes: number) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;
}

/** "2026-02-04" → "04/02" */
export const formatDayMonth = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

/** "2026-02-04" → "04/02/2026" */
export const formatDate = (key: string) => `${formatDayMonth(key)}/${key.slice(0, 4)}`;

export const monthName = (month: number) => `Tháng ${month}`;

const WEEKDAYS = ["Thứ Hai", "Thứ Ba", "Thứ Tư", "Thứ Năm", "Thứ Sáu", "Thứ Bảy", "Chủ Nhật"];

/** ISO weekday (1 = Monday) → "Thứ Hai" */
export const weekdayName = (weekday: number) => WEEKDAYS[weekday - 1];

/**
 * ["A", "B", "C"] → "A, B và C". When at least two would be left past `max`,
 * the rest are counted instead: "Tháng 1, Tháng 2, Tháng 3 và 9 tháng khác".
 */
export function joinVi(items: string[], cap?: { max: number; unit: string }) {
  if (cap && items.length > cap.max + 1) {
    return `${items.slice(0, cap.max).join(", ")} và ${items.length - cap.max} ${cap.unit} khác`;
  }
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} và ${items[items.length - 1]}`;
}

// How many tied months or weekdays to name before counting the rest
export const MONTH_CAP = { max: 3, unit: "tháng" };
export const WEEKDAY_CAP = { max: 3, unit: "thứ" };
