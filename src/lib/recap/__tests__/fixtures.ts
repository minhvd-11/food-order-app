import type { RecapInput, RecapOrderInput } from "@/types/recap";

/**
 * An order on day `key`, placed at `time` Vietnam time (default 10:30),
 * 30k with three foods unless overridden.
 */
export function order(
  key: string,
  overrides: Partial<Omit<RecapOrderInput, "date">> & { time?: string } = {},
): RecapOrderInput {
  const { time = "10:30", ...rest } = overrides;
  return {
    date: new Date(`${key}T00:00:00Z`),
    createdAt: new Date(`${key}T${time}:00+07:00`),
    price: 30000,
    foodNames: ["Đậu tẩm hành", "Bắp cải luộc", "Trứng cuộn lá lốt"],
    ...rest,
  };
}

/** `count` Monday–Friday date keys starting at `from` (inclusive) */
export function weekdaysFrom(from: string, count: number): string[] {
  const days: string[] = [];
  const cursor = new Date(`${from}T00:00:00Z`);
  while (days.length < count) {
    const day = cursor.getUTCDay();
    if (day !== 0 && day !== 6) days.push(cursor.toISOString().slice(0, 10));
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return days;
}

/** A finished 2026 by default; service days default to the order days */
export function input(
  orders: RecapOrderInput[],
  overrides: Partial<RecapInput> = {},
): RecapInput {
  const orderDays = [...new Set(orders.map((o) => o.date.toISOString().slice(0, 10)))];
  return {
    year: 2026,
    today: "2027-01-15",
    orders,
    serviceDays: orderDays,
    teamOrderDays: [orderDays.length],
    teamFoodCounts: [],
    openingDays: 0,
    ...overrides,
  };
}

/** Every number anywhere in a value, to check for NaN */
export function numbersIn(value: unknown): number[] {
  if (typeof value === "number") return [value];
  if (value && typeof value === "object") {
    return Object.values(value).flatMap(numbersIn);
  }
  return [];
}
