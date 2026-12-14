import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { orderDay } from "@/lib/orderDate";
import { requireApiAccess } from "@/lib/auth/access";
import {
  buildReminderText,
  isLunchThreadConfigured,
  postToLunchThread,
} from "@/lib/lunchThread";

/** Posts a "closing soon" reminder into today's lunch thread. Admins only. */
export async function POST() {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;

  if (!isLunchThreadConfigured()) {
    return NextResponse.json(
      { message: "Chưa cấu hình kênh Google Chat" },
      { status: 500 },
    );
  }

  const today = orderDay();

  const lock = await prisma.orderLock.findUnique({ where: { date: today } });
  if (lock) {
    return NextResponse.json(
      { message: "Hôm nay đã chốt đơn, không cần nhắc nữa" },
      { status: 409 },
    );
  }

  const orderCount = await prisma.order.count({ where: { date: today } });

  try {
    await postToLunchThread(today, { text: buildReminderText(orderCount) });
  } catch (err) {
    console.error("Failed to post reminder to the lunch thread:", err);
    return NextResponse.json(
      { message: "Không gửi được tin nhắc lên Google Chat" },
      { status: 502 },
    );
  }

  console.info(
    "[remind] sent by",
    JSON.stringify({ by: access.user.email, orderCount }),
  );

  return NextResponse.json({ success: true, orderCount });
}
