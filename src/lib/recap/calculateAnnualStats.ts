import { orderDateKey } from "@/lib/orderDate";
import type {
  MonthStat,
  PriceTier,
  RecapAward,
  RecapData,
  RecapInput,
  RecapOrderInput,
  Streak,
  WeekdayStat,
} from "@/types/recap";
import { foodKey, rankFoods, withoutKey } from "./foodName";
import { pickPersonality } from "./personality";
import { isoWeekday, vietnamMinutesOfDay } from "./time";
import { RECAP_LAST_MONTH, recapLastDay } from "./year";

/** Fewer order days than this: no personality, awards or team percentile */
export const SPARSE_ORDER_DAYS = 10;
/** Smallest team for which a percentile is shown */
export const MIN_TEAM_FOR_PERCENTILE = 5;

const TIER_BY_PRICE: Record<number, PriceTier> = {
  10000: "10k",
  30000: "30k",
  35000: "35k",
  40000: "40k",
};

type KeyedOrder = RecapOrderInput & { key: string };

/**
 * Turns one user's orders for a year (plus a few team aggregates) into the
 * recap, January to November (RECAP_LAST_MONTH). Pure: "today" comes in
 * through the input, never from the clock.
 */
export function calculateAnnualStats(input: RecapInput): RecapData {
  const { year, today } = input;
  const lastDay = recapLastDay(year);
  const isComplete = today > lastDay;
  const asOfDate = isComplete ? lastDay : today;
  const inRecap = (key: string) => key.startsWith(`${year}-`) && key <= asOfDate;

  const orders: KeyedOrder[] = input.orders
    .map((order) => ({ ...order, key: orderDateKey(order.date) }))
    .filter((order) => inRecap(order.key))
    .sort(
      (a, b) =>
        a.key.localeCompare(b.key) ||
        a.createdAt.getTime() - b.createdAt.getTime(),
    );

  // ---- Totals ----
  const orderDayKeys = new Set(orders.map((order) => order.key));
  const orderDays = orderDayKeys.size;
  const orderValue = sum(orders.map((order) => order.price));
  const foodNames = orders.flatMap((order) => order.foodNames);
  const rankedFoods = rankFoods(foodNames.map((name) => ({ name, count: 1 })));
  const isSparse = orderDays < SPARSE_ORDER_DAYS;

  const priceTiers: Record<PriceTier, number> = {
    "10k": 0,
    "30k": 0,
    "35k": 0,
    "40k": 0,
    other: 0,
  };
  for (const order of orders) priceTiers[TIER_BY_PRICE[order.price] ?? "other"]++;

  const favoriteFoodShare = ratio(rankedFoods[0]?.count ?? 0, foodNames.length);

  // ---- Months and weekdays ----
  const months: MonthStat[] = Array.from({ length: RECAP_LAST_MONTH }, (_, index) => {
    const month = index + 1;
    const prefix = `${year}-${String(month).padStart(2, "0")}-`;
    const inMonth = orders.filter((order) => order.key.startsWith(prefix));
    return {
      month,
      orderDays: new Set(inMonth.map((order) => order.key)).size,
      orders: inMonth.length,
      value: sum(inMonth.map((order) => order.price)),
      uniqueFoods: new Set(inMonth.flatMap((order) => order.foodNames.map(foodKey)))
        .size,
      isFuture: `${prefix}01` > asOfDate,
    };
  });

  const weekdays: WeekdayStat[] = Array.from({ length: 7 }, (_, index) => ({
    weekday: index + 1,
    orderDays: [...orderDayKeys].filter((key) => isoWeekday(key) === index + 1)
      .length,
  }));

  const mostActiveMonths = topBy(months, (m) => m.orderDays).map((m) => m.month);
  const highestValueMonths = topBy(months, (m) => m.value).map((m) => m.month);
  const diverseMonths = topBy(months, (m) => m.uniqueFoods).map((m) => m.month);
  const mostCommonWeekdays = topBy(weekdays, (w) => w.orderDays).map(
    (w) => w.weekday,
  );

  // ---- Service days, streak, consistency ----
  const serviceDays = [
    ...new Set([...input.serviceDays.filter(inRecap), ...orderDayKeys]),
  ].sort();
  const longestStreak = findLongestStreak(serviceDays, orderDayKeys);
  const firstOrderDay = orders[0]?.key;
  const consistency = firstOrderDay
    ? ratio(orderDays, serviceDays.filter((day) => day >= firstOrderDay).length)
    : null;

  // ---- Order time ----
  const minutes = orders.map((order) => vietnamMinutesOfDay(order.createdAt));
  const sortedMinutes = [...minutes].sort((a, b) => a - b);
  let earliestIndex = -1;
  minutes.forEach((value, index) => {
    if (earliestIndex < 0 || value < minutes[earliestIndex]) earliestIndex = index;
  });
  const orderTime = {
    medianMinutes: sortedMinutes[Math.floor(sortedMinutes.length / 2)] ?? null,
    earliestMinutes: earliestIndex >= 0 ? minutes[earliestIndex] : null,
    earliestDate: earliestIndex >= 0 ? orders[earliestIndex].key : null,
  };

  const dailyActivity: RecapData["dailyActivity"] = {};
  for (const order of orders) {
    const day = (dailyActivity[order.key] ??= { orders: 0, value: 0 });
    day.orders++;
    day.value += order.price;
  }

  // ---- Personality ----
  const personality = isSparse
    ? null
    : pickPersonality({
        orderDays,
        share40k: priceTiers["40k"] / orders.length,
        share35kOrMore: (priceTiers["35k"] + priceTiers["40k"]) / orders.length,
        favoriteShare: favoriteFoodShare,
        variety: ratio(rankedFoods.length, foodNames.length),
        consistency,
        openingDays: input.openingDays,
      });

  // ---- Awards ----
  const awards: RecapAward[] = [];
  if (!isSparse) {
    const top = rankedFoods[0];
    if (top) awards.push({ kind: "topFood", name: top.name, count: top.count });
    if (mostActiveMonths.length) {
      awards.push({
        kind: "activeMonth",
        months: mostActiveMonths,
        orderDays: months[mostActiveMonths[0] - 1].orderDays,
      });
    }
    if (mostCommonWeekdays.length) {
      awards.push({
        kind: "weekday",
        weekdays: mostCommonWeekdays,
        orderDays: weekdays[mostCommonWeekdays[0] - 1].orderDays,
      });
    }
    if (longestStreak && longestStreak.length >= 2) {
      awards.push({ kind: "streak", streak: longestStreak });
    }
    if (diverseMonths.length) {
      awards.push({
        kind: "diverseMonth",
        months: diverseMonths,
        uniqueFoods: months[diverseMonths[0] - 1].uniqueFoods,
      });
    }
    if (orderTime.earliestMinutes !== null && orderTime.earliestDate) {
      awards.push({
        kind: "earliestOrder",
        minutes: orderTime.earliestMinutes,
        date: orderTime.earliestDate,
      });
    }
    if (input.openingDays >= 1) {
      awards.push({ kind: "opening", days: input.openingDays });
    }
  }

  // ---- Team ----
  const teamRanked = rankFoods(input.teamFoodCounts);
  const teamFavorites = teamRanked.filter(
    (food) => food.count === teamRanked[0].count,
  );
  const userTop3 = new Set(rankedFoods.slice(0, 3).map((food) => food.key));

  return {
    meta: { year, lastMonth: RECAP_LAST_MONTH, asOfDate, isComplete, isSparse },
    totals: {
      orders: orders.length,
      orderDays,
      orderValue,
      averageOrderValue: ratio(orderValue, orders.length),
      foodSelections: foodNames.length,
      uniqueFoods: rankedFoods.length,
    },
    priceTiers,
    topFoods: rankedFoods.map(withoutKey),
    favoriteFoodShare,
    months,
    mostActiveMonths,
    highestValueMonths,
    weekdays,
    mostCommonWeekdays,
    longestStreak,
    serviceDays,
    dailyActivity,
    orderTime,
    openingDays: input.openingDays,
    consistency,
    personality,
    awards,
    team: {
      activeUsers: input.teamOrderDays.length,
      percentile: isSparse
        ? null
        : teamPercentile(input.teamOrderDays, orderDays),
      favoriteFoods: teamFavorites.map(withoutKey),
      favoriteInUserTop3: teamFavorites.some((food) => userTop3.has(food.key)),
    },
  };
}

/**
 * Longest run of the user's order days that follow each other among the
 * service days; weekends and holidays without service don't break it.
 * Ties go to the earliest run.
 */
export function findLongestStreak(
  serviceDays: string[],
  orderDays: Set<string>,
): Streak | null {
  let best: Streak | null = null;
  let run = 0;
  let runStart = "";

  for (const day of serviceDays) {
    if (!orderDays.has(day)) {
      run = 0;
      continue;
    }
    if (run === 0) runStart = day;
    run++;
    if (!best || run > best.length) {
      best = { length: run, start: runStart, end: day };
    }
  }
  return best;
}

/**
 * Share of the other active users with strictly fewer order days, rounded
 * down to a whole percent. `teamOrderDays` includes the user once.
 */
export function teamPercentile(teamOrderDays: number[], orderDays: number) {
  if (teamOrderDays.length < MIN_TEAM_FOR_PERCENTILE) return null;

  const others = [...teamOrderDays];
  const self = others.indexOf(orderDays);
  if (self >= 0) others.splice(self, 1);
  if (!others.length) return null;

  const fewer = others.filter((days) => days < orderDays).length;
  return Math.floor((100 * fewer) / others.length);
}

const sum = (values: number[]) => values.reduce((total, value) => total + value, 0);

const ratio = (part: number, whole: number) => (whole > 0 ? part / whole : null);

/** Items sharing the highest positive value, in their original order */
function topBy<T>(items: T[], valueOf: (item: T) => number): T[] {
  const max = Math.max(0, ...items.map(valueOf));
  return max > 0 ? items.filter((item) => valueOf(item) === max) : [];
}
