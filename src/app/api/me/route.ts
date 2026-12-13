import { NextResponse } from "next/server";
import { getAccess } from "@/lib/auth/access";

export const dynamic = "force-dynamic";

/** The signed-in account's access level, so the UI can show admin tools. */
export async function GET() {
  const access = await getAccess();
  return NextResponse.json(
    { level: access?.level ?? null },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
