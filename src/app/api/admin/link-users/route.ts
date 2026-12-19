import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/auth/access";
import { linkGuest, previewLink } from "@/lib/prisma/guestLink";

/** Preview: how many orders would move, and any same-day conflicts */
export async function GET(req: NextRequest) {
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;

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
  const access = await requireApiAccess("admin");
  if (access instanceof NextResponse) return access;
  const email = access.user.email ?? access.user.id;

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
    return NextResponse.json({ moved: result.moved, shortName: result.shortName });
  } catch (err) {
    console.error("POST /api/admin/link-users error", err);
    return NextResponse.json(
      { message: "Không nối được hồ sơ, chưa có gì thay đổi. Hãy thử lại." },
      { status: 500 },
    );
  }
}
