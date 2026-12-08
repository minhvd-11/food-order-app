import Link from "next/link";
import { UserRoundSearch } from "lucide-react";
import { EmptyState, PageBackground } from "@/components/PageLayout";
import { Button } from "@/components/ui";

/** Signed in, but no ordering profile belongs to this account (plan Section 10) */
export function RecapNoProfile({ year }: { year: number }) {
  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <PageBackground />
      <EmptyState
        icon={UserRoundSearch}
        title="Chưa tìm thấy hồ sơ đặt cơm của bạn"
        description={`Recap ${year} cần một hồ sơ đặt cơm gắn với tài khoản này. Hồ sơ được tạo khi bạn đăng nhập bằng Google. Nếu đã đăng nhập Google mà vẫn thấy dòng này, hãy nhắn admin Daily Lunch.`}
        action={
          <Button asChild variant="outline">
            <Link href={`/login?next=/recap/${year}`}>Đăng nhập lại bằng Google</Link>
          </Button>
        }
      />
    </main>
  );
}
