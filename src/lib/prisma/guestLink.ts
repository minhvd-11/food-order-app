// Server only: data for the admin tool that links a guest profile to the
// Google account of the same person (docs/daily-lunch-wrapped-2026-plan.md, 8.5).
import { prisma } from "@/lib/prisma";
import { orderDateKey } from "@/lib/orderDate";
import { moveBills } from "@/lib/prisma/bills";
import {
  findSameDayConflicts,
  isGuestRow,
  isLinkTarget,
  linkProblem,
  reclaimedShortName,
  suggestLinks,
  type LinkCandidate,
  type LinkPreview,
} from "@/lib/guestLink";

const profileFields = { id: true, name: true, shortName: true, email: true } as const;

const collator = new Intl.Collator("vi");

/** Guest profiles and Google accounts, with their order history at a glance */
export async function loadLinkCandidates() {
  const [users, stats] = await Promise.all([
    prisma.user.findMany({ select: profileFields }),
    prisma.order.groupBy({
      by: ["userId"],
      _count: { _all: true },
      _min: { date: true },
      _max: { date: true },
    }),
  ]);

  const statsByUser = new Map(stats.map((row) => [row.userId, row]));
  const candidates: LinkCandidate[] = users
    .map((user) => {
      const row = statsByUser.get(user.id);
      return {
        ...user,
        orders: row?._count._all ?? 0,
        firstOrder: row?._min.date ? orderDateKey(row._min.date) : null,
        lastOrder: row?._max.date ? orderDateKey(row._max.date) : null,
      };
    })
    .sort((a, b) => collator.compare(a.name, b.name));

  const guests = candidates.filter(isGuestRow);
  const targets = candidates.filter(isLinkTarget);
  return { guests, targets, suggestions: suggestLinks(guests, targets) };
}

async function loadPair(
  db: Pick<typeof prisma, "user" | "order">,
  guestId: string,
  targetId: string,
) {
  const [guest, target] = await Promise.all([
    db.user.findUnique({ where: { id: guestId }, select: profileFields }),
    db.user.findUnique({ where: { id: targetId }, select: profileFields }),
  ]);
  return { guest, target };
}

/** What linking would do, without changing anything */
export async function previewLink(
  guestId: string,
  targetId: string,
): Promise<LinkPreview> {
  const { guest, target } = await loadPair(prisma, guestId, targetId);
  const problem = linkProblem(guest, target);
  if (problem || !guest || !target) {
    return { problem, ordersToMove: 0, conflicts: [], reclaimedShortName: null };
  }

  const [guestOrders, targetOrders] = await Promise.all([
    prisma.order.findMany({ where: { userId: guestId }, select: { date: true } }),
    prisma.order.findMany({ where: { userId: targetId }, select: { date: true } }),
  ]);
  return {
    problem: null,
    ordersToMove: guestOrders.length,
    conflicts: findSameDayConflicts(
      guestOrders.map((o) => o.date),
      targetOrders.map((o) => o.date),
    ),
    reclaimedShortName: reclaimedShortName(guest, target),
  };
}

export type LinkResult =
  | { ok: true; moved: number; shortName: string | null }
  | { ok: false; status: 400 | 409; message: string; conflicts?: string[] };

/**
 * Moves every order (and bill) of the guest profile to the target account and deletes
 * the guest, in one transaction. Re-checks everything inside it, and refuses
 * when both profiles have an order on the same day.
 */
export async function linkGuest(
  guestId: string,
  targetId: string,
  adminEmail: string,
): Promise<LinkResult> {
  const result = await prisma.$transaction(async (tx) => {
    const { guest, target } = await loadPair(tx, guestId, targetId);
    const problem = linkProblem(guest, target);
    if (problem || !guest || !target) {
      return { ok: false, status: 400, message: problem ?? "" } as const;
    }

    const [guestOrders, targetOrders] = await Promise.all([
      tx.order.findMany({
        where: { userId: guestId },
        select: { id: true, date: true },
      }),
      tx.order.findMany({ where: { userId: targetId }, select: { date: true } }),
    ]);
    const conflicts = findSameDayConflicts(
      guestOrders.map((o) => o.date),
      targetOrders.map((o) => o.date),
    );
    if (conflicts.length) {
      return {
        ok: false,
        status: 409,
        message: "Hai hồ sơ có đơn trùng ngày, hãy xử lý các ngày này trước.",
        conflicts,
      } as const;
    }

    // Only the orders checked above: one placed meanwhile stays on the guest,
    // so the delete below fails and the whole link rolls back.
    const orderIds = guestOrders.map((o) => o.id);
    await tx.order.updateMany({
      where: { id: { in: orderIds } },
      data: { userId: targetId },
    });
    // Bills refuse to let their profile go, so they move first
    const billIds = await moveBills(tx, guestId, targetId);
    await tx.user.delete({ where: { id: guestId } });

    // The guest held the account's own shortName (so the account got "-2" at
    // sign-in); now that it is free, the account takes it back
    const shortName = reclaimedShortName(guest, target);
    if (shortName) {
      await tx.user.update({ where: { id: targetId }, data: { shortName } });
    }

    return {
      ok: true,
      moved: orderIds.length,
      guest,
      orderIds,
      billIds,
      shortName,
      previousShortName: target.shortName,
    } as const;
  });

  if (!result.ok) return result;

  // Audit trail: enough to undo a link by hand
  console.info(
    "[link-users]",
    JSON.stringify({
      at: new Date().toISOString(),
      by: adminEmail,
      guest: result.guest,
      targetId,
      orderIds: result.orderIds,
      billIds: result.billIds,
      ...(result.shortName && {
        shortName: { from: result.previousShortName, to: result.shortName },
      }),
    }),
  );
  return { ok: true, moved: result.moved, shortName: result.shortName };
}
