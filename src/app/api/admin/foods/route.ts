import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { fromZonedTime } from "date-fns-tz";
import { requireApiAccess } from "@/lib/auth/access";

const MAX_FOODS = 100;
const MAX_NAME_LENGTH = 200;

export async function POST(req: Request) {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;

  try {
    const body = await req.json();
    const { foods, date } = body as { foods?: unknown; date?: unknown };

    if (
      !Array.isArray(foods) ||
      foods.length === 0 ||
      foods.length > MAX_FOODS ||
      !foods.every(
        (name) =>
          typeof name === "string" &&
          !!name.trim() &&
          name.length <= MAX_NAME_LENGTH,
      )
    ) {
      return NextResponse.json(
        { error: "Danh sách món không hợp lệ" },
        { status: 400 },
      );
    }

    const parsedDate = typeof date === "string" ? new Date(date) : new Date();
    if (Number.isNaN(parsedDate.getTime())) {
      return NextResponse.json({ error: "Ngày không hợp lệ" }, { status: 400 });
    }
    const localDate = fromZonedTime(parsedDate, "Asia/Ho_Chi_Minh");
    localDate.setHours(17, 0, 0, 0);

    // Batch queries instead of 2 upserts per food in parallel, which
    // exhausted the DB connection pool when saving many foods at once.
    const names = [...new Set((foods as string[]).map((name) => name.trim()))];

    await prisma.food.createMany({
      data: names.map((name) => ({ name })),
      skipDuplicates: true,
    });

    const existing = await prisma.food.findMany({
      where: { name: { in: names } },
    });

    await prisma.dayFood.createMany({
      data: existing.map((food) => ({ date: localDate, foodId: food.id })),
      skipDuplicates: true,
    });

    const byName = new Map(existing.map((food) => [food.name, food]));
    const foodRecords = names.map((name) => byName.get(name)!);

    return NextResponse.json({ success: true, foods: foodRecords });
  } catch (err) {
    console.error("POST /admin/foods error", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
