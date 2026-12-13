import { prisma } from "@/lib/prisma";
import { NextResponse } from "next/server";
import { orderDay } from "@/lib/orderDate";
import { notifyOrderCreated } from "@/lib/chatNotifications";
import { isOrderPrice, NO_TOPPING_PRICE } from "@/lib/orderPrices";

type OrderRequest = {
  name: string;
  shortName?: string;
  foodIds?: string[];
  note?: string;
  price?: number;
};

const BASE_PRICE = 30000;
const MAX_NAME_LENGTH = 100;
const MAX_NOTE_LENGTH = 500;
const MAX_FOODS = 20;

const isShortText = (value: unknown, max: number) =>
  typeof value === "string" && value.length <= max;

export async function POST(req: Request) {
  const { name, shortName, foodIds, note, price }: OrderRequest = await req
    .json()
    .catch(() => ({}));

  const finalPrice = price ?? BASE_PRICE;

  // A name is always required: without one, findFirst({ where: { name } })
  // below matched an arbitrary user and booked the order on their account
  if (
    !isShortText(name, MAX_NAME_LENGTH) ||
    !name.trim() ||
    (shortName !== undefined && !isShortText(shortName, MAX_NAME_LENGTH)) ||
    (note !== undefined && note !== null && !isShortText(note, MAX_NOTE_LENGTH))
  ) {
    return NextResponse.json(
      { message: "Thiếu tên hoặc thông tin không hợp lệ" },
      { status: 400 }
    );
  }

  if (!isOrderPrice(finalPrice)) {
    return NextResponse.json(
      { message: "Mức giá không hợp lệ" },
      { status: 400 }
    );
  }

  const validFoodIds =
    foodIds === undefined ||
    (Array.isArray(foodIds) &&
      foodIds.length <= MAX_FOODS &&
      foodIds.every((id) => typeof id === "string"));
  const hasFoods = Array.isArray(foodIds) && foodIds.length > 0;

  if (!validFoodIds || (!hasFoods && finalPrice !== NO_TOPPING_PRICE)) {
    return NextResponse.json(
      { message: "Thiếu tên hoặc món ăn" },
      { status: 400 }
    );
  }

  const today = orderDay();

  const lock = await prisma.orderLock.findUnique({ where: { date: today } });
  if (lock) {
    return NextResponse.json(
      { message: "Hôm nay đã chốt đơn, không thể đặt thêm" },
      { status: 423 }
    );
  }

  let user = await prisma.user.findFirst({ where: { name } });

  if (!user && shortName) {
    user = await prisma.user.upsert({
      where: { shortName },
      update: { name },
      create: { id: shortName, shortName, name },
    });
  }

  if (!user) {
    return NextResponse.json(
      { message: "Không tìm thấy người dùng" },
      { status: 400 }
    );
  }

  const existingOrder = await prisma.order.findFirst({
    where: { userId: user.id, date: today },
  });

  if (existingOrder) {
    return NextResponse.json(
      { message: "Đã đặt đơn hôm nay rồi" },
      { status: 400 }
    );
  }

  const order = await prisma.order.create({
    data: {
      userId: user.id,
      note,
      price: finalPrice,
      date: today,
      items: {
        create: foodIds?.map((foodId) => ({ foodId })),
      },
    },
    include: { items: { include: { food: true } } },
  });

  // The order is this many orders deep for the day, counting itself.
  const orderNumber = await prisma.order.count({ where: { date: today } });

  await notifyOrderCreated({
    user,
    dateText: today.toLocaleDateString("vi-VN", { timeZone: "UTC" }),
    orderNumber,
    foods: order.items.map((item) => item.food.name),
    note,
    price: finalPrice,
  });

  return NextResponse.json({
    message: "Lưu đơn thành công",
    orderId: order.id,
    orderNumber,
  });
}
