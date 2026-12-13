import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/auth/access";
import { hasAccess } from "@/lib/roles";

const MAX_NAME_LENGTH = 100;

/** Renames a profile: your own, or anyone's for an admin */
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const access = await requireApiAccess("user");
  if (access instanceof NextResponse) return access;

  const { id } = await params;
  if (id !== access.user.id && !hasAccess(access.level, "admin")) {
    return NextResponse.json(
      { message: "Bạn chỉ có thể sửa hồ sơ của chính mình" },
      { status: 403 },
    );
  }

  // Only the display name is editable: the avatar comes from Google on each
  // sign-in, and an arbitrary URL would break next/image on every page
  const { name } = (await req.json().catch(() => ({}))) as { name?: unknown };
  const trimmed = typeof name === "string" ? name.trim() : "";
  if (!trimmed || trimmed.length > MAX_NAME_LENGTH) {
    return NextResponse.json({ message: "Tên không hợp lệ" }, { status: 400 });
  }

  const updated = await prisma.user.updateMany({
    where: { id },
    data: { name: trimmed },
  });
  if (updated.count === 0) {
    return NextResponse.json({ message: "Không tìm thấy hồ sơ" }, { status: 404 });
  }

  return NextResponse.json({ id, name: trimmed });
}
