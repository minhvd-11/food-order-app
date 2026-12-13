import { ShieldCheck } from "lucide-react";
import { PageBackground, PageHeader } from "@/components/PageLayout";
import { requirePageAccess } from "@/lib/auth/access";
import { loadRoleAccounts } from "@/lib/prisma/roles";
import RolesForm from "./roles-form";

export const metadata = {
  title: "Phân quyền · Daily Lunch",
  robots: { index: false, follow: false },
};

// Only the owner (OWNER_EMAIL in src/lib/roles.ts) can see or use this page
export default async function RolesPage() {
  await requirePageAccess("owner", "/admin/roles");
  const accounts = await loadRoleAccounts();

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <PageBackground />
      <PageHeader
        icon={ShieldCheck}
        title="Phân quyền tài khoản"
        description="Cấp hoặc gỡ quyền quản trị cho các tài khoản đã đăng nhập bằng Google"
      />
      <RolesForm accounts={accounts} />
    </main>
  );
}
