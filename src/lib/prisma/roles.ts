// Server only: accounts and their roles for the owner's Phân quyền tab on /admin.
import { prisma } from "@/lib/prisma";
import {
  canHoldRole,
  isOwnerEmail,
  roleChangeProblem,
  type Role,
  type RoleAccount,
} from "@/lib/roles";

const accountFields = {
  id: true,
  name: true,
  shortName: true,
  email: true,
  avatarUrl: true,
  role: true,
} as const;

type AccountRow = {
  id: string;
  name: string;
  shortName: string;
  email: string | null;
  avatarUrl: string | null;
  role: Role;
};

const toAccount = (row: AccountRow): RoleAccount => ({
  ...row,
  email: row.email ?? "",
  isOwner: isOwnerEmail(row.email),
});

/** Owner first, then admins, then everyone else by name */
const rank = (account: RoleAccount) =>
  account.isOwner ? 0 : account.role === "ADMIN" ? 1 : 2;

/** Every account that can sign in (Google profiles), with its role */
export async function loadRoleAccounts(): Promise<RoleAccount[]> {
  const rows = await prisma.user.findMany({
    where: { email: { not: null } },
    select: accountFields,
  });
  return rows
    .filter(canHoldRole)
    .map(toAccount)
    .sort(
      (a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name, "vi"),
    );
}

export type SetRoleResult =
  | { ok: true; account: RoleAccount; previous: Role }
  | { ok: false; status: number; message: string };

/** Gives an account a role, after checking the rules in roleChangeProblem */
export async function setAccountRole(
  targetId: string,
  role: unknown,
): Promise<SetRoleResult> {
  const target = await prisma.user.findUnique({
    where: { id: targetId },
    select: accountFields,
  });
  const problem = roleChangeProblem(target, role);
  if (problem || !target) {
    return {
      ok: false,
      status: target ? 400 : 404,
      message: problem ?? "Không tìm thấy tài khoản.",
    };
  }

  const updated = await prisma.user.update({
    where: { id: targetId },
    data: { role: role as Role },
    select: accountFields,
  });
  return { ok: true, account: toAccount(updated), previous: target.role };
}
