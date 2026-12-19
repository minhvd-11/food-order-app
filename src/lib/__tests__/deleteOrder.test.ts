import { beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { orderDay } from "@/lib/orderDate";

const db = vi.hoisted(() => ({
  order: { findUnique: vi.fn(), delete: vi.fn() },
  orderItem: { deleteMany: vi.fn() },
  orderLock: { findUnique: vi.fn() },
  $transaction: vi.fn(),
}));
const getAccess = vi.hoisted(() => vi.fn());
vi.mock("@/lib/prisma", () => ({ prisma: db }));
vi.mock("@/lib/auth/access", () => ({ getAccess, requireApiAccess: vi.fn() }));

import { DELETE } from "@/app/api/orders/manage-orders/route";

const me = { user: { id: "me" }, level: "user" };
const admin = { user: { id: "boss" }, level: "admin" };
const yesterday = new Date(orderDay().getTime() - 24 * 60 * 60 * 1000);

const remove = () =>
  DELETE(
    new NextRequest("http://local.test/api/orders/manage-orders", {
      method: "DELETE",
      body: JSON.stringify({ orderId: "o1" }),
      headers: { "Content-Type": "application/json" },
    }),
  );

beforeEach(() => {
  vi.resetAllMocks();
  db.$transaction.mockResolvedValue([]);
});

describe("DELETE /api/orders/manage-orders", () => {
  it("lets people delete their own order of today before the lock", async () => {
    getAccess.mockResolvedValue(me);
    db.order.findUnique.mockResolvedValue({ userId: "me", date: orderDay() });
    db.orderLock.findUnique.mockResolvedValue(null);

    expect((await remove()).status).toBe(200);
    expect(db.$transaction).toHaveBeenCalled();
  });

  it("refuses someone else's order", async () => {
    getAccess.mockResolvedValue(me);
    db.order.findUnique.mockResolvedValue({ userId: "other", date: orderDay() });

    expect((await remove()).status).toBe(403);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses an own order of an earlier day, which a bill already counts", async () => {
    getAccess.mockResolvedValue(me);
    db.order.findUnique.mockResolvedValue({ userId: "me", date: yesterday });

    expect((await remove()).status).toBe(403);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("refuses an own order once today is locked", async () => {
    getAccess.mockResolvedValue(me);
    db.order.findUnique.mockResolvedValue({ userId: "me", date: orderDay() });
    db.orderLock.findUnique.mockResolvedValue({ id: "lock" });

    expect((await remove()).status).toBe(423);
    expect(db.$transaction).not.toHaveBeenCalled();
  });

  it("lets admins delete any order, any day, locked or not", async () => {
    getAccess.mockResolvedValue(admin);
    db.order.findUnique.mockResolvedValue({ userId: "other", date: yesterday });
    db.orderLock.findUnique.mockResolvedValue({ id: "lock" });

    expect((await remove()).status).toBe(200);
    expect(db.$transaction).toHaveBeenCalled();
  });

  it("asks signed-out visitors to sign in", async () => {
    getAccess.mockResolvedValue(null);
    expect((await remove()).status).toBe(401);
  });
});
