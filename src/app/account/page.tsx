import { redirect } from "next/navigation";
import { UserRound } from "lucide-react";
import UserOrderStats from "@/components/UserOrderInfo";
import { EmptyState, PageBackground } from "@/components/PageLayout";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { syncUserWithPrisma } from "@/lib/prisma/syncUser";
import AccountForm from "./account-form";
import Avatar from "./avatar";

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/login");

  // Accounts get a profile when they first sign in with Google. One left
  // without (the sign-in's sync failed) gets it now, without signing in again.
  const findProfile = () =>
    prisma.user.findUnique({
      where: { id: user.id },
      select: { id: true, name: true, shortName: true, email: true, avatarUrl: true },
    });
  let profile = await findProfile();
  if (!profile) {
    await syncUserWithPrisma(user);
    profile = await findProfile();
  }
  const name = profile?.name ?? user.email ?? "Bạn";

  return (
    <main className="mx-auto max-w-5xl px-4 py-8">
      <PageBackground />

      <header className="mb-8 flex items-center gap-4">
        <Avatar avatarUrl={profile?.avatarUrl ?? null} name={name} size={64} />
        <div className="min-w-0">
          <h1 className="truncate text-2xl font-bold tracking-tight">{name}</h1>
          <p className="truncate text-sm text-muted-foreground">
            {profile?.email ?? user.email}
          </p>
        </div>
      </header>

      <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
        <UserOrderStats userId={user.id} />
        <aside className="lg:sticky lg:top-24">
          {profile ? (
            <AccountForm profile={profile} />
          ) : (
            <EmptyState
              icon={UserRound}
              title="Chưa có hồ sơ đặt cơm"
              description="Chưa tạo được hồ sơ cho tài khoản này. Bạn báo admin kênh Daily Lunch để được hỗ trợ nhé."
            />
          )}
        </aside>
      </div>
    </main>
  );
}
