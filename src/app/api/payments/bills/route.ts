import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/auth/access";
import { isMonthKey } from "@/lib/payments";
import {
  getQrVisible,
  loadMonthBills,
  setManualPaid,
} from "@/lib/prisma/bills";

export const dynamic = "force-dynamic";

/** Everyone's bill for ?month=yyyy-MM, and whether QR codes are on */
export async function GET(req: NextRequest) {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;

  const month = req.nextUrl.searchParams.get("month");
  if (!isMonthKey(month)) {
    return NextResponse.json(
      { message: "Tháng không hợp lệ" },
      { status: 400 },
    );
  }

  try {
    return NextResponse.json(
      {
        bills: await loadMonthBills(month),
        qrVisible: await getQrVisible(),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    console.error("GET /api/payments/bills error", err);
    return NextResponse.json(
      { message: "Không tải được hoá đơn" },
      { status: 500 },
    );
  }
}

/** Mark a bill paid by hand ({ billId, paid: true }) or undo that ({ paid: false }) */
export async function POST(req: Request) {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;
  const email = access.user.email ?? access.user.id;

  // Only our own fetch sends JSON; a cross-site form cannot set this header.
  // SameSite=Lax session cookies already block that case; this is a second lock.
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json(
      { message: "Yêu cầu không hợp lệ" },
      { status: 415 },
    );
  }

  const { billId, paid } = (await req.json().catch(() => ({}))) as {
    billId?: unknown;
    paid?: unknown;
  };
  if (typeof billId !== "string" || !billId || typeof paid !== "boolean") {
    return NextResponse.json({ message: "Thiếu hoá đơn" }, { status: 400 });
  }

  try {
    const result = await setManualPaid(billId, paid, email);
    if (!result.ok) {
      return NextResponse.json(
        { message: result.message },
        { status: result.status },
      );
    }
    console.info(
      "[payments] manual",
      JSON.stringify({ by: email, billId, paid, total: result.bill.paid }),
    );
    return NextResponse.json({ bill: result.bill });
  } catch (err) {
    console.error("POST /api/payments/bills error", err);
    return NextResponse.json(
      { message: "Không lưu được, chưa có gì thay đổi. Hãy thử lại." },
      { status: 500 },
    );
  }
}
