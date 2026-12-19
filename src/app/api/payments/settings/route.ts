import { NextResponse } from "next/server";
import { requireApiAccess } from "@/lib/auth/access";
import { setQrVisible } from "@/lib/prisma/bills";

/**
 * Turns QR codes on or off for everyone ({ qrVisible: boolean }). Even when
 * on, the month in progress shows none.
 */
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

  const { qrVisible } = (await req.json().catch(() => ({}))) as {
    qrVisible?: unknown;
  };
  if (typeof qrVisible !== "boolean") {
    return NextResponse.json(
      { message: "Yêu cầu không hợp lệ" },
      { status: 400 },
    );
  }

  try {
    const saved = await setQrVisible(qrVisible, email);
    console.info(
      "[payments] qr",
      JSON.stringify({ by: email, qrVisible: saved }),
    );
    return NextResponse.json({ qrVisible: saved });
  } catch (err) {
    console.error("POST /api/payments/settings error", err);
    return NextResponse.json(
      { message: "Không lưu được, chưa có gì thay đổi. Hãy thử lại." },
      { status: 500 },
    );
  }
}
