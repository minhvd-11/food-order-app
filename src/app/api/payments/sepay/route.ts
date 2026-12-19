import { NextResponse } from "next/server";
import { recordTransfer } from "@/lib/prisma/bankTransfers";
import { checkSepayAuth, parseSepayBody } from "@/lib/sepay";

export const dynamic = "force-dynamic";

// SePay counts a delivery as done only on HTTP 200/201 with exactly this body
const done = () => NextResponse.json({ success: true }, { status: 200 });

/**
 * SePay's webhook: one call per transaction on the lunch account. Anything
 * but `done()` makes SePay retry the same transaction id for ~33 minutes.
 */
export async function POST(req: Request) {
  // The signature covers the exact bytes sent, so read them before parsing
  const rawBody = await req.text();
  const auth = checkSepayAuth(
    req.headers,
    rawBody,
    {
      hmacSecret: process.env.SEPAY_WEBHOOK_SECRET?.trim() || undefined,
      apiKey: process.env.SEPAY_WEBHOOK_API_KEY?.trim() || undefined,
    },
    Math.floor(Date.now() / 1000),
  );
  if (!auth.ok) {
    console.warn("[sepay] rejected:", auth.message);
    return NextResponse.json(
      { success: false, message: auth.message },
      { status: auth.status },
    );
  }

  const parsed = parseSepayBody(rawBody, req.headers.get("content-type") ?? "");
  if (parsed.kind === "invalid") {
    console.warn("[sepay] invalid payload:", parsed.message);
    return NextResponse.json(
      { success: false, message: parsed.message },
      { status: 400 },
    );
  }
  if (parsed.kind === "ignored") {
    console.info("[sepay] ignored:", parsed.reason);
    return done();
  }

  try {
    const result = await recordTransfer(parsed.transfer);
    // No transfer content in logs: it often holds the sender's name
    console.info(
      "[sepay] transfer",
      JSON.stringify({
        sepayId: parsed.transfer.sepayId,
        amount: parsed.transfer.amount,
        result: result.status,
      }),
    );
    return done();
  } catch (err) {
    console.error("[sepay] could not record transfer", err);
    return NextResponse.json({ success: false }, { status: 500 });
  }
}
