import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/auth/access";
import { isMonthKey } from "@/lib/payments";
import { loadMyBill } from "@/lib/prisma/bills";

export const dynamic = "force-dynamic";

/** The signed-in person's bill for ?month=yyyy-MM: { bill } (null when none) */
export async function GET(req: NextRequest) {
  const access = await requireApiAccess("user");
  if (access instanceof NextResponse) return access;

  const month = req.nextUrl.searchParams.get("month");
  if (!isMonthKey(month)) {
    return NextResponse.json(
      { message: "Tháng không hợp lệ" },
      { status: 400 },
    );
  }

  try {
    // Profiles of Google accounts share the Supabase user id (syncUserWithPrisma)
    const bill = await loadMyBill(access.user.id, month);
    return NextResponse.json(
      { bill },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (err) {
    console.error("GET /api/payments/my-bill error", err);
    return NextResponse.json(
      { message: "Không tải được hoá đơn" },
      { status: 500 },
    );
  }
}
