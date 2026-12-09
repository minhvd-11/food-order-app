// Server only: loads what the recap needs for one user and one year.
import { prisma } from "@/lib/prisma";
import { orderDateKey } from "@/lib/orderDate";
import type { RecapData, RecapInput } from "@/types/recap";
import { calculateAnnualStats } from "./calculateAnnualStats";
import { vietnamDateKey } from "./time";
import { recapRange } from "./year";

export async function loadRecapInput(
  userId: string,
  year: number,
  now: Date = new Date(),
): Promise<RecapInput> {
  // January to November only: the user's orders and every team figure alike
  const { start, end } = recapRange(year);
  const inYear = { gte: start, lt: end };
  // Raw queries get the bounds as text, so no driver time-zone handling can shift them
  const startKey = orderDateKey(start);
  const endKey = orderDateKey(end);

  const [orders, userDays, teamFoodCounts, opening] = await Promise.all([
    prisma.order.findMany({
      where: { userId, date: inYear },
      select: {
        date: true,
        createdAt: true,
        price: true,
        items: { select: { food: { select: { name: true } } } },
      },
      orderBy: [{ date: "asc" }, { createdAt: "asc" }],
    }),
    // One row per user per day: every user's order days, and the service days
    prisma.order.groupBy({ by: ["userId", "date"], where: { date: inYear } }),
    prisma.$queryRaw<{ name: string; count: number }[]>`
      select f.name, count(*)::int as count
      from "OrderItem" i
      join "Order" o on o.id = i."orderId"
      join "Food" f on f.id = i."foodId"
      where o.date >= ${startKey}::timestamp and o.date < ${endKey}::timestamp
      group by f.name`,
    // Days on which this user's order was the first of the day
    prisma.$queryRaw<{ days: number }[]>`
      select count(*)::int as days
      from (
        select distinct on (date) "userId"
        from "Order"
        where date >= ${startKey}::timestamp and date < ${endKey}::timestamp
        order by date, "createdAt", id
      ) first_orders
      where "userId" = ${userId}`,
  ]);

  const daysPerUser = new Map<string, number>();
  const serviceDays = new Set<string>();
  for (const row of userDays) {
    daysPerUser.set(row.userId, (daysPerUser.get(row.userId) ?? 0) + 1);
    serviceDays.add(orderDateKey(row.date));
  }

  return {
    year,
    today: vietnamDateKey(now),
    orders: orders.map((order) => ({
      date: order.date,
      createdAt: order.createdAt,
      price: order.price,
      foodNames: order.items.map((item) => item.food.name),
    })),
    serviceDays: [...serviceDays],
    teamOrderDays: [...daysPerUser.values()],
    teamFoodCounts,
    openingDays: opening[0]?.days ?? 0,
  };
}

/** The finished recap of one user; only aggregates leave this function */
export async function getAnnualRecap(
  userId: string,
  year: number,
  now: Date = new Date(),
): Promise<RecapData> {
  return calculateAnnualStats(await loadRecapInput(userId, year, now));
}
