import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { orderDay } from "@/lib/orderDate";
import { requireApiAccess } from "@/lib/auth/access";
import {
  buildLockSummaryText,
  buildReopenText,
  postToLunchThreadSafely,
} from "@/lib/lunchThread";

/** Whether today's ordering is locked ("đã chốt đơn"). */
export async function GET() {
  const today = orderDay();
  const lock = await prisma.orderLock.findUnique({ where: { date: today } });
  return NextResponse.json({ locked: !!lock });
}

/** Posts the day's orders, numbered and totalled, into the lunch thread. */
async function postLockSummary(day: Date): Promise<boolean> {
  const orders = await prisma.order.findMany({
    where: { date: day },
    include: { user: true, items: { include: { food: true } } },
    orderBy: { createdAt: "asc" },
  });

  const text = buildLockSummaryText({
    dateText: day.toLocaleDateString("vi-VN", { timeZone: "UTC" }),
    orders: orders.map((o) => ({
      userName: o.user.name,
      foodNames: o.items.map((i) => i.food.name),
      note: o.note,
      price: o.price,
    })),
  });

  return postToLunchThreadSafely(day, { text }, "lock summary");
}

/** Lock or reopen today's ordering. Only admins may call this. */
export async function POST(req: Request) {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;
  const email = access.user.email ?? access.user.id;

  const { locked } = (await req.json().catch(() => ({}))) as {
    locked?: boolean;
  };

  if (typeof locked !== "boolean") {
    return NextResponse.json(
      { message: "Thiếu trạng thái chốt đơn" },
      { status: 400 },
    );
  }

  const today = orderDay();
  // Only a real state change is announced, so a double click posts once
  let announced = false;

  if (locked) {
    const created = await prisma.orderLock.createMany({
      data: [{ date: today, lockedBy: email }],
      skipDuplicates: true,
    });
    if (created.count > 0) announced = await postLockSummary(today);
  } else {
    const removed = await prisma.orderLock.deleteMany({
      where: { date: today },
    });
    if (removed.count > 0) {
      announced = await postToLunchThreadSafely(
        today,
        { text: buildReopenText() },
        "reopen notice",
      );
    }
  }

  return NextResponse.json({ locked, announced });
}
