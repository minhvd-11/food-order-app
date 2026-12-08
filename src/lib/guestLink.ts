// Rules for linking a guest profile to a Google account (admin tool).
// Shared by client components and API routes, so keep it free of server imports.

import { orderDateKey } from "@/lib/orderDate";

export interface LinkableUser {
  id: string;
  email: string | null;
}

/** A profile as the admin tool lists it */
export interface LinkCandidate extends LinkableUser {
  name: string;
  shortName: string;
  orders: number;
  firstOrder: string | null; // "yyyy-MM-dd"
  lastOrder: string | null;
}

/** What linking a guest to a target would do */
export interface LinkPreview {
  problem: string | null;
  ordersToMove: number;
  conflicts: string[]; // days both have an order
}

const SUPABASE_ID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** A profile created by ordering under a typed name: id = shortName, no email */
export const isGuestRow = (user: LinkableUser) =>
  !SUPABASE_ID.test(user.id) && !user.email;

/** A profile created by signing in with Google */
export const isLinkTarget = (user: LinkableUser) =>
  SUPABASE_ID.test(user.id) && !!user.email;

/** Why these two profiles can't be linked, or null when they can */
export function linkProblem(
  guest: LinkableUser | null,
  target: LinkableUser | null,
): string | null {
  if (!guest || !isGuestRow(guest)) return "Hồ sơ nguồn không phải hồ sơ khách.";
  if (!target || !isLinkTarget(target)) {
    return "Tài khoản đích chưa từng đăng nhập bằng Google.";
  }
  if (guest.id === target.id) return "Không thể nối một hồ sơ với chính nó.";
  return null;
}

/** Days ("yyyy-MM-dd") on which both profiles have an order, sorted */
export function findSameDayConflicts(guestDates: Date[], targetDates: Date[]) {
  const targetDays = new Set(targetDates.map(orderDateKey));
  return [...new Set(guestDates.map(orderDateKey))]
    .filter((day) => targetDays.has(day))
    .sort();
}
