import Link from "next/link";
import { Link2, ShieldCheck, UserCog, type LucideIcon } from "lucide-react";
import { PageBackground, PageHeader } from "@/components/PageLayout";
import { requirePageAccess } from "@/lib/auth/access";
import { loadLinkCandidates } from "@/lib/prisma/guestLink";
import { loadRoleAccounts } from "@/lib/prisma/roles";
import { cn } from "@/lib/utils";
import LinkUsersForm from "./link-users-form";
import RolesForm from "./roles-form";

export const metadata = {
  title: "Quản lý · Daily Lunch",
  robots: { index: false, follow: false },
};

type Tab = { value: "roles" | "link"; label: string; icon: LucideIcon };

const ROLES_TAB: Tab = { value: "roles", label: "Phân quyền", icon: ShieldCheck };
const LINK_TAB: Tab = { value: "link", label: "Nối hồ sơ khách", icon: Link2 };

// Admins can link guest profiles; only the owner (OWNER_EMAIL in
// src/lib/roles.ts) also gets the roles tab. The old /admin/roles and
// /admin/link-users URLs redirect here (next.config.ts).
export default async function ManagePage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const { level } = await requirePageAccess("admin", "/admin");
  const isOwner = level === "owner";

  const tabs = isOwner ? [ROLES_TAB, LINK_TAB] : [LINK_TAB];
  const { tab: requested } = await searchParams;
  const tab = tabs.find((t) => t.value === requested) ?? tabs[0];

  // Only the open tab's data is loaded
  const content =
    tab.value === "roles" ? (
      <RolesForm accounts={await loadRoleAccounts()} />
    ) : (
      <LinkUsersForm {...await loadLinkCandidates()} />
    );

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <PageBackground />
      <PageHeader
        icon={UserCog}
        title="Quản lý"
        description={
          isOwner
            ? "Phân quyền quản trị và nối hồ sơ khách với tài khoản Google"
            : "Nối hồ sơ khách với tài khoản Google của cùng người"
        }
      />

      {tabs.length > 1 && (
        <nav
          aria-label="Mục quản lý"
          className="mb-6 flex gap-1 overflow-x-auto border-b border-red-100 dark:border-neutral-800"
        >
          {tabs.map(({ value, label, icon: Icon }) => {
            const active = value === tab.value;
            return (
              <Link
                key={value}
                href={`/admin?tab=${value}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "-mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 py-2 text-sm font-medium transition-colors",
                  active
                    ? "border-red-600 text-red-600 dark:border-red-400 dark:text-red-400"
                    : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-4" />
                {label}
              </Link>
            );
          })}
        </nav>
      )}

      {content}
    </main>
  );
}
