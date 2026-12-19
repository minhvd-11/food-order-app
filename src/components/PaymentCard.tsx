"use client";

import { useEffect, useState } from "react";
import { toDataURL } from "qrcode";
import { CheckCircle2, Clock, Copy, Download, Landmark } from "lucide-react";
import { toast } from "sonner";
import { Button, Card } from "@/components/ui";
import {
  BILL_STATUS_LABELS,
  monthLabel,
  type BillStatus,
  type BillView,
} from "@/lib/payments";
import { cn, formatVnd } from "@/lib/utils";

const statusStyles: Record<BillStatus, string> = {
  paid: "bg-green-50 text-green-700 ring-green-200 dark:bg-green-950/40 dark:text-green-400 dark:ring-green-900/60",
  partial:
    "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:ring-amber-900/60",
  unpaid:
    "bg-red-50 text-red-600 ring-red-200 dark:bg-red-950/40 dark:text-red-400 dark:ring-red-900/60",
};

export function BillStatusBadge({
  status,
  className,
  title,
}: {
  status: BillStatus;
  className?: string;
  title?: string;
}) {
  return (
    <span
      title={title}
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ring-1 ring-inset",
        statusStyles[status],
        className,
      )}
    >
      {BILL_STATUS_LABELS[status]}
    </span>
  );
}

export async function copyText(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`Đã chép ${what}`);
  } catch {
    toast.error("Không chép được, bạn chép tay giúp nhé");
  }
}

/** One person's bill for a month: a VietQR code and the transfer details */
export function PaymentCard({ bill }: { bill: BillView }) {
  const owedNote =
    bill.paid > 0 && bill.status !== "paid"
      ? ` · đã trả ${formatVnd(bill.paid)}`
      : "";

  return (
    <Card className="gap-0 overflow-hidden border-red-100 py-0 dark:border-neutral-800">
      <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-semibold">
            Tiền cơm tháng {monthLabel(bill.month)}
          </h2>
          <p className="text-xs text-muted-foreground">
            {bill.meals} suất · {formatVnd(bill.due)}
            {owedNote}
          </p>
        </div>
        {bill.qrHidden === "month-not-over" && bill.status !== "paid" ? (
          <span className="inline-flex shrink-0 items-center rounded-full bg-muted px-2 py-0.5 text-xs font-medium whitespace-nowrap text-muted-foreground ring-1 ring-border ring-inset">
            Chưa hết tháng
          </span>
        ) : (
          <BillStatusBadge status={bill.status} />
        )}
      </div>

      {bill.status === "paid" ? (
        <div className="flex items-start gap-3 px-4 py-4 text-sm">
          <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-green-600 dark:text-green-400" />
          <div>
            <p className="font-medium">
              Đã nhận đủ {formatVnd(bill.paid)}. Cảm ơn bạn!
            </p>
            {bill.paid > bill.due && (
              <p className="text-muted-foreground">
                Bạn đã trả thừa {formatVnd(bill.paid - bill.due)}, báo admin để
                được trả lại hoặc trừ vào tháng sau nhé.
              </p>
            )}
          </div>
        </div>
      ) : bill.qrHidden ? (
        <div className="flex items-start gap-3 px-4 py-4 text-sm text-muted-foreground">
          <Clock className="mt-0.5 size-5 shrink-0" />
          <p>
            {bill.qrHidden === "month-not-over"
              ? `Tạm tính ${formatVnd(bill.remaining)}. Tháng chưa kết thúc nên chưa có mã QR, số tiền còn tăng nếu bạn đặt thêm.`
              : `Còn ${formatVnd(bill.remaining)}. Admin chưa mở thanh toán, khi mở bạn sẽ thấy mã QR ở đây.`}
          </p>
        </div>
      ) : bill.payTo && bill.qrPayload ? (
        <TransferDetails
          bill={bill}
          payTo={bill.payTo}
          qrPayload={bill.qrPayload}
        />
      ) : (
        <div className="flex items-start gap-3 px-4 py-4 text-sm text-muted-foreground">
          <Landmark className="mt-0.5 size-5 shrink-0" />
          <p>
            Còn {formatVnd(bill.remaining)}. Admin chưa cài tài khoản nhận tiền
            nên chưa có mã QR.
          </p>
        </div>
      )}
    </Card>
  );
}

function TransferDetails({
  bill,
  payTo,
  qrPayload,
}: {
  bill: BillView;
  payTo: NonNullable<BillView["payTo"]>;
  qrPayload: string;
}) {
  const [qr, setQr] = useState<{ payload: string; src: string } | null>(null);
  const src = qr?.payload === qrPayload ? qr.src : null;

  useEffect(() => {
    let cancelled = false;
    toDataURL(qrPayload, { width: 480, margin: 2, errorCorrectionLevel: "M" })
      .then((url) => !cancelled && setQr({ payload: qrPayload, src: url }))
      .catch(() => !cancelled && toast.error("Không tạo được mã QR"));
    return () => {
      cancelled = true;
    };
  }, [qrPayload]);

  return (
    <>
      <div className="flex flex-col items-center gap-4 p-4 sm:flex-row sm:items-start">
        <div className="flex shrink-0 flex-col items-center gap-2">
          <div className="size-52 rounded-lg bg-white p-1 ring-1 ring-border">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element -- a data URL made in the browser
              <img
                src={src}
                alt={`Mã QR chuyển ${formatVnd(bill.remaining)} với nội dung ${bill.code}`}
                className="size-full"
              />
            ) : (
              <div className="size-full animate-pulse rounded bg-muted" />
            )}
          </div>
          {src && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="border-input"
            >
              <a
                href={src}
                download={`tien-com-${bill.month}-${bill.code}.png`}
              >
                <Download />
                Tải ảnh QR
              </a>
            </Button>
          )}
        </div>

        <dl className="w-full min-w-0 flex-1 divide-y divide-border text-sm">
          <Detail label="Ngân hàng" value={payTo.bankName} />
          <Detail
            label="Số tài khoản"
            value={payTo.accountNumber}
            copy={() => copyText(payTo.accountNumber, "số tài khoản")}
          />
          {payTo.accountName && (
            <Detail label="Chủ tài khoản" value={payTo.accountName} />
          )}
          <Detail
            label="Số tiền"
            value={formatVnd(bill.remaining)}
            strong
            copy={() => copyText(String(bill.remaining), "số tiền")}
          />
          <Detail
            label="Nội dung"
            value={bill.code}
            strong
            copy={() => copyText(bill.code, "nội dung chuyển khoản")}
          />
        </dl>
      </div>

      <p className="border-t border-border px-4 py-3 text-xs text-muted-foreground">
        Quét mã bằng app ngân hàng (trên điện thoại thì tải ảnh QR rồi chọn ảnh
        trong app). Chuyển tay thì giữ đúng nội dung{" "}
        <span className="font-medium text-foreground">{bill.code}</span> để tiền
        được ghi cho bạn.
      </p>
    </>
  );
}

function Detail({
  label,
  value,
  strong,
  copy,
}: {
  label: string;
  value: string;
  strong?: boolean;
  copy?: () => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 py-2">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="flex min-w-0 items-center gap-1">
        <span
          className={cn("truncate tabular-nums", strong && "font-semibold")}
        >
          {value}
        </span>
        {copy && (
          <Button
            variant="ghost"
            size="icon"
            className="size-7"
            aria-label={`Chép ${label.toLowerCase()}`}
            onClick={copy}
          >
            <Copy className="size-3.5" />
          </Button>
        )}
      </dd>
    </div>
  );
}
