import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CalendarX2, Wallet } from "lucide-react";
import {
  EmptyState,
  PageBackground,
  PageHeader,
} from "@/components/PageLayout";
import { PaymentCard } from "@/components/PaymentCard";
import { isPayToken, monthLabel } from "@/lib/payments";
import { loadBillByToken } from "@/lib/prisma/bills";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Thanh toán tiền cơm · Daily Lunch",
  robots: { index: false, follow: false },
  // The token in the URL is the only key to this page: keep it out of Referer
  referrer: "no-referrer",
};

// One person's bill, for a link the admin shares: works without signing in,
// so guests who order by typing their name can pay too
export default async function PayPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const bill = isPayToken(token) ? await loadBillByToken(token) : null;
  if (!bill) notFound();

  return (
    <main className="mx-auto max-w-2xl px-4 py-8">
      <PageBackground />
      <PageHeader
        icon={Wallet}
        title={bill.name || "Thanh toán tiền cơm"}
        description={`Tiền cơm tháng ${monthLabel(bill.month)}`}
      />
      {bill.due === 0 && bill.paid === 0 ? (
        <EmptyState
          icon={CalendarX2}
          title="Không còn đơn nào trong tháng này"
          description="Không có gì cần thanh toán."
        />
      ) : (
        <PaymentCard bill={bill} />
      )}
    </main>
  );
}
