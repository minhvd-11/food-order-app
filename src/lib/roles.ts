// Who may do what. Shared by client components and API routes, so keep this
// file free of server-only imports; the server check is in src/lib/auth/access.ts.

import { isLinkTarget, type LinkableUser } from "@/lib/guestLink";

/**
 * The one account with full access. It is an admin whatever the database says,
 * and the only account that can grant or remove the admin role (Phân quyền tab on /admin).
 */
export const OWNER_EMAIL = "minh.vd@teko.vn";

/** Mirrors the Role enum in prisma/schema.prisma */
export type Role = "USER" | "ADMIN";

export const ROLES: readonly Role[] = ["USER", "ADMIN"];

/**
 * owner: OWNER_EMAIL. admin: role ADMIN, set by the owner. user: anyone else
 * who is signed in.
 */
export type AccessLevel = "owner" | "admin" | "user";

const RANK: Record<AccessLevel, number> = { user: 0, admin: 1, owner: 2 };

export const ROLE_LABELS: Record<Role, string> = {
  USER: "Người dùng",
  ADMIN: "Quản trị viên",
};

export function isOwnerEmail(email?: string | null): boolean {
  return !!email && email.trim().toLowerCase() === OWNER_EMAIL;
}

export function isRole(value: unknown): value is Role {
  return typeof value === "string" && (ROLES as readonly string[]).includes(value);
}

/** Whether `level` is at least `min`; signed-out (null) never is */
export function hasAccess(
  level: AccessLevel | null | undefined,
  min: AccessLevel,
): boolean {
  return !!level && RANK[level] >= RANK[min];
}

export function accessLevelFor(
  email: string | null | undefined,
  role: Role | null | undefined,
): AccessLevel {
  if (isOwnerEmail(email)) return "owner";
  return role === "ADMIN" ? "admin" : "user";
}

/** An account as the Phân quyền tab on /admin lists it */
export interface RoleAccount {
  id: string;
  name: string;
  shortName: string;
  email: string;
  avatarUrl: string | null;
  role: Role;
  isOwner: boolean;
}

/** An account as the role rules see it */
export type RoleTarget = LinkableUser;

/**
 * Only profiles of accounts that can sign in can hold a role: guest profiles
 * (made by typing a name on the order form) have no Supabase id or email.
 */
export const canHoldRole = (user: RoleTarget) => isLinkTarget(user);

/** Why the owner cannot give `target` this role, or null when it can */
export function roleChangeProblem(
  target: RoleTarget | null,
  role: unknown,
): string | null {
  if (!isRole(role)) return "Quyền không hợp lệ.";
  if (!target || !canHoldRole(target)) {
    return "Chỉ tài khoản đã đăng nhập bằng Google mới được phân quyền.";
  }
  if (isOwnerEmail(target.email)) {
    return "Không thể đổi quyền của chủ sở hữu.";
  }
  return null;
}
