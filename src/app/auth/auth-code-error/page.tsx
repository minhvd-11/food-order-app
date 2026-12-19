import Link from "next/link";
import { CircleAlert } from "lucide-react";
import { EmptyState, PageBackground } from "@/components/PageLayout";
import { Button } from "@/components/ui";

export const metadata = {
  title: "Đăng nhập không thành công · Daily Lunch",
  robots: { index: false, follow: false },
};

// Where /auth/callback sends a Google sign-in that could not be completed:
// the code was missing, expired or already used
export default function AuthCodeErrorPage() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16">
      <PageBackground />
      <EmptyState
        icon={CircleAlert}
        title="Đăng nhập không thành công"
        description="Phiên đăng nhập Google đã hết hạn hoặc bị gián đoạn. Bạn thử đăng nhập lại nhé."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button asChild>
              <Link href="/login">Đăng nhập lại</Link>
            </Button>
            <Button asChild variant="outline" className="border-input">
              <Link href="/">Về trang chủ</Link>
            </Button>
          </div>
        }
      />
    </main>
  );
}
