// Server only: incoming transfers to the lunch account that SePay reported,
// and how they are counted towards bills.
import { Prisma } from "@/generated/prisma";
import { prisma } from "@/lib/prisma";
import {
  findPaymentCode,
  vietnamMonthRange,
  PAYMENT_CODE_PATTERN,
  type TransferAction,
  type TransferRow,
} from "@/lib/payments";
import type { SepayTransfer } from "@/lib/sepay";

const isUniqueViolation = (err: unknown) =>
  err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";

/** The payment code of a transfer: from its content, else SePay's own reading */
export function transferCode(
  transfer: Pick<SepayTransfer, "content" | "code">,
) {
  const fromContent = findPaymentCode(transfer.content);
  if (fromContent) return fromContent;
  const fromSepay = transfer.code?.toUpperCase() ?? "";
  return PAYMENT_CODE_PATTERN.test(fromSepay) ? fromSepay : null;
}

export type RecordResult =
  | { status: "duplicate" }
  | { status: "matched"; billId: string }
  | { status: "unmatched" };

/**
 * Stores a transfer once (SePay's id is unique) and, when its payment code
 * names a bill, counts it towards that bill, whatever the amount.
 */
export async function recordTransfer(
  transfer: SepayTransfer,
): Promise<RecordResult> {
  const code = transferCode(transfer);
  try {
    return await prisma.$transaction(async (tx) => {
      const stored = await tx.bankTransfer.create({
        data: {
          sepayId: transfer.sepayId,
          amount: transfer.amount,
          content: transfer.content,
          reference: transfer.reference,
          transferredAt: transfer.transferredAt,
        },
      });
      const bill = code
        ? await tx.monthlyBill.findUnique({
            where: { code },
            select: { id: true },
          })
        : null;
      if (!bill) return { status: "unmatched" } as const;

      await tx.payment.create({
        data: {
          billId: bill.id,
          amount: transfer.amount,
          source: "BANK",
          bankTransferId: stored.id,
        },
      });
      return { status: "matched", billId: bill.id } as const;
    });
  } catch (err) {
    // A retry or replay of a transfer already stored
    if (isUniqueViolation(err)) return { status: "duplicate" };
    throw err;
  }
}

const LIST_LIMIT = 60;

/**
 * For the admin page: every transfer not yet matched or dismissed, then the
 * latest others, newest first; and how many came in this calendar month
 * (SePay's free plan counts incoming transfers per month).
 */
export async function loadTransfers(now = new Date()) {
  const include = {
    payment: {
      select: {
        bill: {
          select: { id: true, month: true, user: { select: { name: true } } },
        },
      },
    },
  } as const;
  const { start, end } = vietnamMonthRange(now);

  const [open, recent, monthCount] = await Promise.all([
    prisma.bankTransfer.findMany({
      where: { payment: null, dismissed: false },
      orderBy: { transferredAt: "desc" },
      include,
    }),
    prisma.bankTransfer.findMany({
      orderBy: { transferredAt: "desc" },
      take: LIST_LIMIT,
      include,
    }),
    prisma.bankTransfer.count({
      where: { transferredAt: { gte: start, lt: end } },
    }),
  ]);

  const seen = new Set<string>();
  const transfers: TransferRow[] = [];
  for (const row of [...open, ...recent]) {
    if (seen.has(row.id)) continue;
    seen.add(row.id);
    const bill = row.payment?.bill;
    transfers.push({
      id: row.id,
      amount: row.amount,
      content: row.content,
      reference: row.reference,
      transferredAt: row.transferredAt.toISOString(),
      dismissed: row.dismissed,
      bill: bill
        ? { billId: bill.id, month: bill.month, userName: bill.user.name }
        : null,
    });
  }
  return { transfers, monthCount };
}

export type ActionResult =
  { ok: true } | { ok: false; status: 400 | 404 | 409; message: string };

/**
 * An admin's decision about one transfer: count it towards a bill (assign),
 * stop counting it (unassign), or set it aside as not lunch money (dismiss,
 * restore).
 */
export async function applyTransferAction(
  transferId: string,
  action: TransferAction,
  billId: string | null,
  adminEmail: string,
): Promise<ActionResult> {
  const transfer = await prisma.bankTransfer.findUnique({
    where: { id: transferId },
    include: { payment: { select: { id: true } } },
  });
  if (!transfer) {
    return { ok: false, status: 404, message: "Không tìm thấy giao dịch" };
  }

  switch (action) {
    case "assign": {
      if (transfer.payment) {
        return {
          ok: false,
          status: 409,
          message: "Giao dịch đã được ghi cho người khác",
        };
      }
      const bill = billId
        ? await prisma.monthlyBill.findUnique({
            where: { id: billId },
            select: { id: true },
          })
        : null;
      if (!bill)
        return { ok: false, status: 404, message: "Không tìm thấy hoá đơn" };
      try {
        await prisma.$transaction([
          prisma.payment.create({
            data: {
              billId: bill.id,
              amount: transfer.amount,
              source: "BANK",
              bankTransferId: transfer.id,
              createdBy: adminEmail,
            },
          }),
          prisma.bankTransfer.update({
            where: { id: transfer.id },
            data: { dismissed: false },
          }),
        ]);
      } catch (err) {
        if (isUniqueViolation(err)) {
          return {
            ok: false,
            status: 409,
            message: "Giao dịch đã được ghi cho người khác",
          };
        }
        throw err;
      }
      return { ok: true };
    }
    case "unassign":
      await prisma.payment.deleteMany({
        where: { bankTransferId: transfer.id },
      });
      return { ok: true };
    case "dismiss":
      if (transfer.payment) {
        return {
          ok: false,
          status: 409,
          message: "Bỏ ghi nhận giao dịch trước khi bỏ qua",
        };
      }
      await prisma.bankTransfer.update({
        where: { id: transfer.id },
        data: { dismissed: true },
      });
      return { ok: true };
    case "restore":
      await prisma.bankTransfer.update({
        where: { id: transfer.id },
        data: { dismissed: false },
      });
      return { ok: true };
    default:
      return { ok: false, status: 400, message: "Thao tác không hợp lệ" };
  }
}
