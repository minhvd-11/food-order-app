// Server only: monthly lunch bills and the payments counted towards them.
// What a bill owes is always worked out from the month's orders, so an order
// added or deleted later changes it; only payments are stored.
import { randomBytes, randomInt } from "node:crypto";
import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";
import { orderMonthRange } from "@/lib/orderDate";
import { MB_BANK_BIN, vietQrPayload } from "@/lib/vietqr";
import {
  billStatus,
  hasBills,
  paymentCode,
  qrHiddenReason,
  randomCodeChars,
  type BillRow,
  type BillView,
  type PayTo,
} from "@/lib/payments";

/** The client, or a transaction */
type Db = Prisma.TransactionClient;

/** The account bills are paid to, from the environment; null until it is set */
function receivingAccount(): (PayTo & { bankBin: string }) | null {
  const accountNumber = process.env.PAYMENT_ACCOUNT_NUMBER?.trim();
  if (!accountNumber) return null;
  return {
    bankBin: process.env.PAYMENT_BANK_BIN?.trim() || MB_BANK_BIN,
    bankName: process.env.PAYMENT_BANK_NAME?.trim() || "MB Bank",
    accountNumber,
    accountName: process.env.PAYMENT_ACCOUNT_NAME?.trim() || "",
  };
}

const newCode = (month: string) =>
  paymentCode(
    month,
    randomCodeChars((max) => randomInt(max)),
  );
const newToken = () => randomBytes(18).toString("base64url"); // 24 characters

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

const billKey = (userId: string, month: string) => ({
  userId_month: { userId, month },
});

/** The bill of `userId` for `month`, made now if it does not exist yet */
async function ensureBill(userId: string, month: string) {
  const existing = await prisma.monthlyBill.findUnique({
    where: billKey(userId, month),
  });
  if (existing) return existing;

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await prisma.monthlyBill.create({
        data: { userId, month, code: newCode(month), token: newToken() },
      });
    } catch (err) {
      if (!isUniqueViolation(err)) throw err;
      // Another request made this bill meanwhile, or the code was taken: look again
      const made = await prisma.monthlyBill.findUnique({
        where: billKey(userId, month),
      });
      if (made) return made;
    }
  }
  throw new Error(`Could not make a bill for ${userId} ${month}`);
}

/** Meals and money of each person's orders in `month` */
async function monthOrders(db: Db, month: string, userIds?: string[]) {
  const { start, end } = orderMonthRange(month);
  const rows = await db.order.groupBy({
    by: ["userId"],
    where: {
      date: { gte: start, lte: end },
      ...(userIds && { userId: { in: userIds } }),
    },
    _count: { id: true },
    _sum: { price: true },
  });
  return new Map(
    rows.map((row) => [
      row.userId,
      { meals: row._count.id, due: row._sum.price ?? 0 },
    ]),
  );
}

/** Money counted towards each bill, and whether any of it was marked by hand */
async function billPayments(db: Db, billIds: string[]) {
  const rows = await db.payment.groupBy({
    by: ["billId", "source"],
    where: { billId: { in: billIds } },
    _sum: { amount: true },
  });
  const byBill = new Map<string, { paid: number; manual: boolean }>();
  for (const row of rows) {
    const entry = byBill.get(row.billId) ?? { paid: 0, manual: false };
    entry.paid += row._sum.amount ?? 0;
    if (row.source === "MANUAL") entry.manual = true;
    byBill.set(row.billId, entry);
  }
  return byBill;
}

/** Whether people see QR codes for months that are over (off until an admin turns it on) */
export async function getQrVisible(): Promise<boolean> {
  const row = await prisma.paymentSetting.findUnique({ where: { id: 1 } });
  return row?.qrVisible ?? false;
}

export async function setQrVisible(qrVisible: boolean, adminEmail: string) {
  const row = await prisma.paymentSetting.upsert({
    where: { id: 1 },
    create: { id: 1, qrVisible, updatedBy: adminEmail },
    update: { qrVisible, updatedBy: adminEmail },
  });
  return row.qrVisible;
}

async function viewOf(
  bill: { id: string; userId: string; month: string; code: string },
  qrVisible: boolean,
) {
  const [user, orders, payments] = await Promise.all([
    prisma.user.findUnique({
      where: { id: bill.userId },
      select: { name: true },
    }),
    monthOrders(prisma, bill.month, [bill.userId]),
    billPayments(prisma, [bill.id]),
  ]);
  const { meals = 0, due = 0 } = orders.get(bill.userId) ?? {};
  const paid = payments.get(bill.id)?.paid ?? 0;
  const remaining = Math.max(due - paid, 0);
  const account = receivingAccount();
  const qrHidden = qrHiddenReason(bill.month, qrVisible);

  const view: BillView = {
    month: bill.month,
    name: user?.name ?? "",
    meals,
    due,
    paid,
    remaining,
    status: billStatus(due, paid),
    code: bill.code,
    qrHidden,
    payTo: account && {
      bankName: account.bankName,
      accountNumber: account.accountNumber,
      accountName: account.accountName,
    },
    qrPayload:
      account && !qrHidden && remaining > 0
        ? vietQrPayload({
            bankBin: account.bankBin,
            accountNumber: account.accountNumber,
            amount: remaining,
            content: bill.code,
          })
        : null,
  };
  return view;
}

/**
 * The signed-in person's bill for `month`, or null when that month has no
 * bills or they ordered nothing (and paid nothing) that month.
 */
export async function loadMyBill(userId: string, month: string) {
  if (!hasBills(month)) return null;
  const [existing, qrVisible] = await Promise.all([
    prisma.monthlyBill.findUnique({ where: billKey(userId, month) }),
    getQrVisible(),
  ]);
  if (existing) {
    const view = await viewOf(existing, qrVisible);
    return view.due > 0 || view.paid > 0 ? view : null;
  }

  const orders = await monthOrders(prisma, month, [userId]);
  if (!orders.get(userId)?.meals) return null;
  return viewOf(await ensureBill(userId, month), qrVisible);
}

/** The bill behind a public /pay/<token> link, or null */
export async function loadBillByToken(token: string) {
  const bill = await prisma.monthlyBill.findUnique({ where: { token } });
  return bill ? viewOf(bill, await getQrVisible()) : null;
}

/**
 * Every bill of `month` for the admin stats page: one for each person who
 * ordered that month (made now if missing), plus any bill already paid whose
 * orders were deleted since.
 */
export async function loadMonthBills(month: string): Promise<BillRow[]> {
  if (!hasBills(month)) return [];
  const orders = await monthOrders(prisma, month);

  const select = { id: true, userId: true, token: true } as const;
  const existing = await prisma.monthlyBill.findMany({
    where: { month },
    select,
  });
  const billed = new Set(existing.map((bill) => bill.userId));
  const missing = [...orders.keys()].filter((userId) => !billed.has(userId));

  let bills = existing;
  if (missing.length) {
    // One query for the month's first view; a row skipped because another
    // request made it meanwhile, or because its code was taken, is made below
    await prisma.monthlyBill.createMany({
      data: missing.map((userId) => ({
        userId,
        month,
        code: newCode(month),
        token: newToken(),
      })),
      skipDuplicates: true,
    });
    bills = await prisma.monthlyBill.findMany({ where: { month }, select });
    const made = new Set(bills.map((bill) => bill.userId));
    for (const userId of missing.filter((id) => !made.has(id))) {
      const bill = await ensureBill(userId, month);
      bills.push({ id: bill.id, userId, token: bill.token });
    }
  }

  const payments = await billPayments(
    prisma,
    bills.map((bill) => bill.id),
  );
  return bills
    .map((bill) => {
      const due = orders.get(bill.userId)?.due ?? 0;
      const { paid = 0, manual = false } = payments.get(bill.id) ?? {};
      return {
        billId: bill.id,
        userId: bill.userId,
        due,
        paid,
        status: billStatus(due, paid),
        token: bill.token,
        manual,
      };
    })
    .filter((row) => row.due > 0 || row.paid > 0);
}

export type ManualResult =
  { ok: true; bill: BillRow } | { ok: false; status: 404; message: string };

/**
 * Marks a bill paid by hand (records what is still owed as a MANUAL payment),
 * or undoes that (removes its MANUAL payments; bank payments stay).
 */
export async function setManualPaid(
  billId: string,
  paid: boolean,
  adminEmail: string,
): Promise<ManualResult> {
  return prisma.$transaction(async (tx) => {
    // Lock the bill, so a double click cannot record the same money twice
    const locked = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM "MonthlyBill" WHERE id = ${billId} FOR UPDATE`;
    const bill = locked.length
      ? await tx.monthlyBill.findUnique({ where: { id: billId } })
      : null;
    if (!bill) {
      return {
        ok: false,
        status: 404,
        message: "Không tìm thấy hoá đơn",
      } as const;
    }

    const due =
      (await monthOrders(tx, bill.month, [bill.userId])).get(bill.userId)
        ?.due ?? 0;
    if (paid) {
      const before =
        (await billPayments(tx, [bill.id])).get(bill.id)?.paid ?? 0;
      if (due > before) {
        await tx.payment.create({
          data: {
            billId,
            amount: due - before,
            source: "MANUAL",
            createdBy: adminEmail,
          },
        });
      }
    } else {
      await tx.payment.deleteMany({ where: { billId, source: "MANUAL" } });
    }

    const { paid: now = 0, manual = false } =
      (await billPayments(tx, [bill.id])).get(bill.id) ?? {};
    return {
      ok: true,
      bill: {
        billId,
        userId: bill.userId,
        due,
        paid: now,
        status: billStatus(due, now),
        token: bill.token,
        manual,
      },
    } as const;
  });
}

/**
 * For linking a guest profile to an account: gives the guest's bills to the
 * account. Where both have a bill for the same month, the guest's payments
 * move to the account's bill and the guest's bill goes; a transfer made later
 * with the guest's old code then needs matching by hand.
 */
export async function moveBills(
  tx: Prisma.TransactionClient,
  fromUserId: string,
  toUserId: string,
) {
  const bills = await tx.monthlyBill.findMany({
    where: { userId: fromUserId },
    select: { id: true, month: true },
  });
  for (const bill of bills) {
    const kept = await tx.monthlyBill.findUnique({
      where: billKey(toUserId, bill.month),
      select: { id: true },
    });
    if (kept) {
      await tx.payment.updateMany({
        where: { billId: bill.id },
        data: { billId: kept.id },
      });
      await tx.monthlyBill.delete({ where: { id: bill.id } });
    } else {
      await tx.monthlyBill.update({
        where: { id: bill.id },
        data: { userId: toUserId },
      });
    }
  }
  return bills.map((bill) => bill.id);
}
