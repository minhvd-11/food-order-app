import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { orderDay } from "@/lib/orderDate";
import { requireApiAccess } from "@/lib/auth/access";

/** Whether today's ordering is locked ("đã chốt đơn"). */
export async function GET() {
  const today = orderDay();
  const lock = await prisma.orderLock.findUnique({ where: { date: today } });
  return NextResponse.json({ locked: !!lock });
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

  if (locked) {
    await prisma.orderLock.upsert({
      where: { date: today },
      update: {},
      create: { date: today, lockedBy: email },
    });
  } else {
    await prisma.orderLock.deleteMany({ where: { date: today } });
  }

  return NextResponse.json({ locked });
}
