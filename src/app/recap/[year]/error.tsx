"use client";

import { useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CloudOff, Loader2, RotateCw } from "lucide-react";
import { EmptyState, PageBackground } from "@/components/PageLayout";
import { Button } from "@/components/ui";

// The server logs the details; the browser only gets the digest
export default function RecapError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const router = useRouter();
  const [isPending, startTransition] = useTransition();

  // The recap is a server component: refetch it, then clear the error boundary
  const retry = () =>
    startTransition(() => {
      router.refresh();
      reset();
    });

  return (
    <main className="mx-auto max-w-xl px-4 py-16">
      <PageBackground />
      <EmptyState
        icon={CloudOff}
        title="Chưa tải được recap"
        description="Có lỗi khi đọc dữ liệu đặt cơm. Bạn thử lại sau ít phút nhé."
        action={
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={retry} disabled={isPending}>
              {isPending ? <Loader2 className="animate-spin" /> : <RotateCw />}
              Thử lại
            </Button>
            <Button asChild variant="outline">
              <Link href="/">Về trang chủ</Link>
            </Button>
          </div>
        }
      />
    </main>
  );
}
