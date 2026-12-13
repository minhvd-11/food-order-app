"use server";

// Wishes on the recap wall. Every action takes its identity from the session
// and checks its arguments itself: server actions are public endpoints.
import { getAccess } from "@/lib/auth/access";
import { hasAccess } from "@/lib/roles";
import { deleteOwnWish, deleteWishById, loadWishes, saveWish } from "@/lib/prisma/recapWish";
import { vietnamDateKey } from "@/lib/recap/time";
import { getRecapViewer } from "@/lib/recap/viewer";
import { checkWish } from "@/lib/recap/wish";
import { parseRecapYear } from "@/lib/recap/year";
import type { WishView } from "@/types/recap";

export type WishResult = { ok: true; wishes: WishView[] } | { ok: false; error: string };

const SIGN_IN = "Bạn cần đăng nhập bằng tài khoản có hồ sơ đặt cơm để gửi lời chúc.";
const FAILED = "Chưa lưu được, bạn thử lại sau nhé.";

async function author(yearArg: unknown) {
  const year =
    typeof yearArg === "number" ? parseRecapYear(String(yearArg), vietnamDateKey()) : null;
  if (year === null) return null;
  const viewer = await getRecapViewer();
  if (!viewer?.profile) return null;
  return { year, email: viewer.user.email, profileId: viewer.profile.id };
}

async function run(
  who: { year: number; profileId: string },
  change: () => Promise<unknown>,
): Promise<WishResult> {
  try {
    await change();
    return { ok: true, wishes: await loadWishes(who.year, who.profileId) };
  } catch (error) {
    console.error("[recap-wishes] change failed", error);
    return { ok: false, error: FAILED };
  }
}

/** Writes or replaces the viewer's wish for the year */
export async function submitWish(year: unknown, message: unknown): Promise<WishResult> {
  const who = await author(year);
  if (!who) return { ok: false, error: SIGN_IN };
  const check = checkWish(message);
  if (!check.ok) return check;
  return run(who, () => saveWish(who.profileId, who.year, check.message));
}

export async function deleteMyWish(year: unknown): Promise<WishResult> {
  const who = await author(year);
  if (!who) return { ok: false, error: SIGN_IN };
  return run(who, () => deleteOwnWish(who.profileId, who.year));
}

/** Moderation by an admin (src/lib/roles.ts) */
export async function deleteWishAsAdmin(year: unknown, id: unknown): Promise<WishResult> {
  const who = await author(year);
  if (!who || !hasAccess((await getAccess())?.level, "admin")) {
    return { ok: false, error: "Bạn không có quyền xoá." };
  }
  if (typeof id !== "string" || !id) return { ok: false, error: "Lời chúc không hợp lệ." };
  return run(who, async () => {
    await deleteWishById(id, who.year);
    console.info("[recap-wishes] removed by admin", JSON.stringify({ by: who.email, id }));
  });
}
