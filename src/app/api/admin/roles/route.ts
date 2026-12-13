import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/auth/access";
import { setAccountRole } from "@/lib/prisma/roles";

/** Grant or remove the admin role. Only the owner may call this. */
export async function POST(req: Request) {
  const access = await requireApiAccess("owner");
  if (access instanceof NextResponse) return access;

  // Only our own fetch sends JSON; a cross-site form cannot set this header.
  // SameSite=Lax session cookies already block that case; this is a second lock.
  if (!req.headers.get("content-type")?.includes("application/json")) {
    return NextResponse.json({ message: "Yêu cầu không hợp lệ" }, { status: 415 });
  }

  const { userId, role } = (await req.json().catch(() => ({}))) as {
    userId?: unknown;
    role?: unknown;
  };
  if (typeof userId !== "string" || !userId) {
    return NextResponse.json({ message: "Thiếu tài khoản" }, { status: 400 });
  }

  try {
    const result = await setAccountRole(userId, role);
    if (!result.ok) {
      return NextResponse.json({ message: result.message }, { status: result.status });
    }

    console.info(
      "[roles] changed",
      JSON.stringify({
        by: access.user.email,
        target: result.account.email,
        from: result.previous,
        to: result.account.role,
      }),
    );
    return NextResponse.json({ account: result.account });
  } catch (err) {
    console.error("POST /api/admin/roles error", err);
    return NextResponse.json(
      { message: "Không đổi được quyền, chưa có gì thay đổi. Hãy thử lại." },
      { status: 500 },
    );
  }
}
