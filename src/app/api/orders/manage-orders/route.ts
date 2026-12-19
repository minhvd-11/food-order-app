import { prisma } from "@/lib/prisma";
import { Prisma } from "@/generated/prisma";
import { NextRequest, NextResponse } from "next/server";
import { orderDay, orderMonthRange } from "@/lib/orderDate";
import { getAccess, requireApiAccess } from "@/lib/auth/access";
import { hasAccess } from "@/lib/roles";

export async function GET(req: NextRequest) {
  const url = req.nextUrl;
  const dateParam = url.searchParams.get("date");
  const userId = url.searchParams.get("userId");
  const monthParam = url.searchParams.get("month");

  // ===== CASE 3: Monthly summary grouped by user (admin stats, /manage) =====
  if (monthParam && !userId) {
    const access = await requireApiAccess("admin");
    if (access instanceof NextResponse) return access;

    const { start, end } = orderMonthRange(monthParam);

    const grouped = await prisma.order.groupBy({
      by: ["userId"],
      where: { date: { gte: start, lte: end } },
      _count: { id: true },
      _sum: { price: true },
    });

    const userIds = grouped.map((g) => g.userId).filter(Boolean);
    const users = await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, name: true, shortName: true },
    });

    const userMap = Object.fromEntries(
      users.map((u) => [u.id, { name: u.name, shortName: u.shortName }])
    );

    const summary = grouped.map((g) => ({
      userId: g.userId,
      userName: userMap[g.userId]?.name || "Unknown",
      userShortName: userMap[g.userId]?.shortName || "Unknown",
      count: g._count.id,
      money: g._sum.price ?? 0, // Real total amount (handles null if no orders, but shouldn't happen)
    }));

    // Sort by count descending
    summary.sort((a, b) => b.count - a.count);

    return NextResponse.json({ summary });
  }

  // ===== CASE 2: Monthly orders for a single user =====
  if (monthParam && userId) {
    const { start, end } = orderMonthRange(monthParam);

    const orders = await prisma.order.findMany({
      where: { userId, date: { gte: start, lte: end } },
      include: {
        user: true,
        items: { include: { food: true } },
      },
      orderBy: { date: "asc" },
    });

    return NextResponse.json({
      orders: orders.map((o) => ({
        id: o.id,
        date: o.date,
        userShortName: o.user.shortName,
        userName: o.user.name,
        foodNames: o.items.map((i) => i.food.name),
        note: o.note,
        price: o.price,
      })),
    });
  }

  // ===== CASE 1: Daily orders =====
  const where: Prisma.OrderWhereInput = {};
  if (dateParam) {
    where.date = orderDay(dateParam);
  }
  if (userId) {
    where.userId = userId;
  }

  const orders = await prisma.order.findMany({
    where,
    include: {
      user: true,
      items: { include: { food: true } },
    },
    orderBy: { createdAt: "asc" },
  });

  return NextResponse.json({
    orders: orders.map((o) => ({
      id: o.id,
      date: o.date,
      userShortName: o.user.shortName,
      userName: o.user.name,
      foodNames: o.items.map((i) => i.food.name),
      price: o.price,
    })),
  });
}

/**
 * Deletes an order. Admins may delete any. Everyone else may delete only their
 * own order of today, and only until ordering is locked: bills add up the
 * orders that exist, and after the lock the restaurant already has the list.
 */
export async function DELETE(req: NextRequest) {
  const access = await getAccess();
  if (!access) {
    return NextResponse.json(
      { message: "Bạn cần đăng nhập để xoá đơn" },
      { status: 401 },
    );
  }

  const { orderId } = (await req.json().catch(() => ({}))) as {
    orderId?: unknown;
  };
  if (typeof orderId !== "string" || !orderId)
    return NextResponse.json({ error: "orderId required" }, { status: 400 });

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    select: { userId: true, date: true },
  });
  if (!order) {
    return NextResponse.json({ message: "Không tìm thấy đơn" }, { status: 404 });
  }
  if (!hasAccess(access.level, "admin")) {
    // Profiles of Google accounts share the Supabase user id (syncUserWithPrisma)
    if (order.userId !== access.user.id) {
      return NextResponse.json(
        { message: "Bạn chỉ có thể xoá đơn của chính mình" },
        { status: 403 },
      );
    }
    const today = orderDay();
    if (order.date.getTime() !== today.getTime()) {
      return NextResponse.json(
        { message: "Chỉ xoá được đơn của hôm nay" },
        { status: 403 },
      );
    }
    const lock = await prisma.orderLock.findUnique({ where: { date: today } });
    if (lock) {
      return NextResponse.json(
        { message: "Hôm nay đã chốt đơn, liên hệ admin nếu cần huỷ đơn" },
        { status: 423 },
      );
    }
  }

  await prisma.$transaction([
    prisma.orderItem.deleteMany({ where: { orderId } }),
    prisma.order.delete({ where: { id: orderId } }),
  ]);

  console.info(
    "[orders] deleted",
    JSON.stringify({ by: access.user.email, orderId }),
  );
  return NextResponse.json({ success: true });
}

/** Replaces a user's order for a day. Admins only. */
export async function POST(req: Request) {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;

  const { shortName, date, foodIds } = await req.json();

  if (
    typeof shortName !== "string" ||
    !shortName ||
    !date ||
    !Array.isArray(foodIds) ||
    !foodIds.every((id: unknown) => typeof id === "string")
  ) {
    return NextResponse.json({ error: "Invalid input" }, { status: 400 });
  }

  // Find user by shortName
  const user = await prisma.user.findUnique({
    where: { shortName },
  });

  if (!user) {
    return NextResponse.json({ error: "User not found" }, { status: 404 });
  }

  const orderDate = orderDay(date);

  // Remove existing order (if any) for that date
  await prisma.order.deleteMany({
    where: {
      userId: user.id,
      date: orderDate,
    },
  });

  // Create new order
  const order = await prisma.order.create({
    data: {
      userId: user.id,
      date: orderDate,
      items: {
        create: foodIds.map((foodId: string) => ({
          foodId,
        })),
      },
    },
  });

  return NextResponse.json({ success: true, order });
}
