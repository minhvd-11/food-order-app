import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/auth/access";
import {
  SEPAY_FREE_MONTHLY_TRANSFERS,
  type TransferAction,
} from "@/lib/payments";
import { applyTransferAction, loadTransfers } from "@/lib/prisma/bankTransfers";

export const dynamic = "force-dynamic";

const ACTIONS: readonly TransferAction[] = [
  "assign",
  "unassign",
  "dismiss",
  "restore",
];

/** Transfers SePay reported, and this month's count against the free plan */
export async function GET() {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;

  try {
    const { transfers, monthCount } = await loadTransfers();
    return NextResponse.json(
      { transfers, monthCount, monthLimit: SEPAY_FREE_MONTHLY_TRANSFERS },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    console.error("GET /api/payments/transfers error", err);
    return NextResponse.json(
      { message: "Không tải được giao dịch" },
      { status: 500 },
    );
  }
}

/** { transferId, action: "assign", billId } | { transferId, action: "unassign" | "dismiss" | "restore" } */
export async function POST(req: Request) {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;
  const email = access.user.email ?? access.user.id;

  // Only our own fetch sends JSON; a cross-site form cannot set this header.
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json(
      { message: "Yêu cầu không hợp lệ" },
      { status: 415 },
    );
  }

  const { transferId, action, billId } = (await req
    .json()
    .catch(() => ({}))) as {
    transferId?: unknown;
    action?: unknown;
    billId?: unknown;
  };
  if (
    typeof transferId !== "string" ||
    !transferId ||
    !ACTIONS.includes(action as TransferAction) ||
    (action === "assign" && (typeof billId !== "string" || !billId))
  ) {
    return NextResponse.json(
      { message: "Yêu cầu không hợp lệ" },
      { status: 400 },
    );
  }

  try {
    const result = await applyTransferAction(
      transferId,
      action as TransferAction,
      typeof billId === "string" ? billId : null,
      email,
    );
    if (!result.ok) {
      return NextResponse.json(
        { message: result.message },
        { status: result.status },
      );
    }
    console.info(
      "[payments] transfer",
      JSON.stringify({ by: email, transferId, action, billId }),
    );
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("POST /api/payments/transfers error", err);
    return NextResponse.json(
      { message: "Không lưu được, chưa có gì thay đổi. Hãy thử lại." },
      { status: 500 },
    );
  }
}
