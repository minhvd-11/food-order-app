// Server only: the wishes people leave at the end of their recap.
import { prisma } from "@/lib/prisma";
import { wallAvatarUrl } from "@/lib/recap/wish";
import type { WishView } from "@/types/recap";

// Enough for the whole team many times over; one wish per person per year
const WALL_LIMIT = 200;

/** The year's wishes, newest first, as the wall shows them to `viewerId` */
export async function loadWishes(year: number, viewerId: string): Promise<WishView[]> {
  const rows = await prisma.recapWish.findMany({
    where: { year },
    orderBy: { updatedAt: "desc" },
    take: WALL_LIMIT,
    select: {
      id: true,
      message: true,
      userId: true,
      user: { select: { name: true, avatarUrl: true } },
    },
  });
  return rows.map((row) => ({
    id: row.id,
    message: row.message,
    name: row.user.name,
    // Only hosts next/image may load reach the browser
    avatarUrl: wallAvatarUrl(row.user.avatarUrl),
    mine: row.userId === viewerId,
  }));
}

/**
 * Like loadWishes, but a failure (for example before the table exists in a
 * new environment) only hides the wall instead of breaking the whole recap.
 */
export async function loadWishesSafely(year: number, viewerId: string) {
  try {
    return await loadWishes(year, viewerId);
  } catch (error) {
    console.error("[recap-wishes] load failed", error);
    return null;
  }
}

export function saveWish(userId: string, year: number, message: string) {
  return prisma.recapWish.upsert({
    where: { userId_year: { userId, year } },
    create: { userId, year, message },
    update: { message },
  });
}

export function deleteOwnWish(userId: string, year: number) {
  return prisma.recapWish.deleteMany({ where: { userId, year } });
}

/** Moderation: an order admin removes any wish on that year's wall */
export function deleteWishById(id: string, year: number) {
  return prisma.recapWish.deleteMany({ where: { id, year } });
}
