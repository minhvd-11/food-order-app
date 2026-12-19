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
  /** The shortName the account takes over from the guest, if any */
  reclaimedShortName: string | null;
}

/** A guest and a Google account that look like the same person */
export interface LinkSuggestion {
  guestId: string;
  targetId: string;
  reason: "shortName" | "name";
}

/** The part of an email before "@", lowercased: a Google account's own shortName */
export const emailLocalPart = (email: string) =>
  email.split("@")[0].trim().toLowerCase();

/**
 * The shortName for a new Google account: the email's local part, or when a
 * profile already holds it (a guest who typed it, or another domain with the
 * same local part) the first free "<base>-2", "<base>-3", ... Never taken over:
 * the admin links the guest instead (see reclaimedShortName).
 */
export function pickShortName(base: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((name) => name.toLowerCase()));
  if (!used.has(base.toLowerCase())) return base;
  for (let n = 2; ; n++) {
    const candidate = `${base}-${n}`;
    if (!used.has(candidate.toLowerCase())) return candidate;
  }
}

type NamedProfile = { shortName: string; email: string | null };

/**
 * Linking a guest whose shortName is the account's email local part frees
 * that name, so the account takes it back (e.g. "thu.htm-2" becomes "thu.htm").
 */
export function reclaimedShortName(
  guest: NamedProfile,
  target: NamedProfile,
): string | null {
  if (!target.email) return null;
  const own = emailLocalPart(target.email);
  return guest.shortName.toLowerCase() === own && target.shortName !== own ? own : null;
}

/**
 * Guest/account pairs worth linking: the guest's shortName is the account's
 * email local part, or failing that both have the same name (case ignored).
 * Only suggestions: the admin still checks the preview and confirms.
 */
export function suggestLinks(
  guests: LinkCandidate[],
  targets: LinkCandidate[],
): LinkSuggestion[] {
  const normalize = (text: string) => text.trim().toLowerCase();
  const suggestions: LinkSuggestion[] = [];
  for (const guest of guests) {
    const byShortName = targets.find(
      (t) => t.email && emailLocalPart(t.email) === normalize(guest.shortName),
    );
    const byName =
      !byShortName && targets.find((t) => normalize(t.name) === normalize(guest.name));
    const target = byShortName || byName;
    if (target) {
      suggestions.push({
        guestId: guest.id,
        targetId: target.id,
        reason: byShortName ? "shortName" : "name",
      });
    }
  }
  return suggestions;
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
