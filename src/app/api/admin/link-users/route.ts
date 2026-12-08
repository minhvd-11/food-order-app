import { NextRequest, NextResponse } from "next/server";
import { isOrderAdmin } from "@/lib/orderAdmin";
import { linkGuest, previewLink } from "@/lib/prisma/guestLink";
import { createClient } from "@/lib/supabase/server";

const forbidden = () =>
  NextResponse.json(
    { message: "Bạn không có quyền nối hồ sơ" },
    { status: 403 },
  );

/** The signed-in admin's email, or null for anyone else */
async function adminEmail() {
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const email = data.user?.email;
  return email && isOrderAdmin(email) ? email : null;
}

/** Preview: how many orders would move, and any same-day conflicts */
export async function GET(req: NextRequest) {
  if (!(await adminEmail())) return forbidden();

  const guestId = req.nextUrl.searchParams.get("guestId");
  const targetId = req.nextUrl.searchParams.get("targetId");
  if (!guestId || !targetId) {
    return NextResponse.json(
      { message: "Thiếu hồ sơ khách hoặc tài khoản đích" },
      { status: 400 },
    );
  }

  return NextResponse.json(await previewLink(guestId, targetId));
}

/** Link: move the guest's orders to the target account, delete the guest */
export async function POST(req: Request) {
  const email = await adminEmail();
  if (!email) return forbidden();

  // Only our own fetch sends JSON; a cross-site form cannot set this header.
  // SameSite=Lax session cookies already block that case; this is a second lock.
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ message: "Yêu cầu không hợp lệ" }, { status: 415 });
  }

  const { guestId, targetId } = (await req.json().catch(() => ({}))) as {
    guestId?: unknown;
    targetId?: unknown;
  };
  if (typeof guestId !== "string" || typeof targetId !== "string") {
    return NextResponse.json(
      { message: "Thiếu hồ sơ khách hoặc tài khoản đích" },
      { status: 400 },
    );
  }

  try {
    const result = await linkGuest(guestId, targetId, email);
    if (!result.ok) {
      return NextResponse.json(
        { message: result.message, conflicts: result.conflicts ?? [] },
        { status: result.status },
      );
    }
    return NextResponse.json({ moved: result.moved });
  } catch (err) {
    console.error("POST /api/admin/link-users error", err);
    return NextResponse.json(
      { message: "Không nối được hồ sơ, chưa có gì thay đổi. Hãy thử lại." },
      { status: 500 },
    );
  }
}
