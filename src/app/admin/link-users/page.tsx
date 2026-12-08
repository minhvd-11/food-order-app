import { notFound, redirect } from "next/navigation";
import { Link2 } from "lucide-react";
import { PageBackground, PageHeader } from "@/components/PageLayout";
import { isOrderAdmin } from "@/lib/orderAdmin";
import { loadLinkCandidates } from "@/lib/prisma/guestLink";
import { createClient } from "@/lib/supabase/server";
import LinkUsersForm from "./link-users-form";

export default async function LinkUsersPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");
  if (!isOrderAdmin(user.email)) notFound();

  const { guests, targets } = await loadLinkCandidates();

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <PageBackground />
      <PageHeader
        icon={Link2}
        title="Nối hồ sơ khách"
        description="Chuyển đơn của hồ sơ khách sang tài khoản Google của cùng người đó"
      />
      <LinkUsersForm guests={guests} targets={targets} />
    </main>
  );
}
