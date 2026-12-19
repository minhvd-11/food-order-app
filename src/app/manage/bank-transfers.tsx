"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Landmark, RotateCcw, Undo2, X } from "lucide-react";
import { toast } from "sonner";
import { Button, Card } from "@/components/ui";
import {
  monthLabel,
  SEPAY_WARN_TRANSFERS,
  type BillRow,
  type TransferAction,
  type TransferRow,
} from "@/lib/payments";
import { cn, fetchJson, formatVnd } from "@/lib/utils";

type Loaded = {
  transfers: TransferRow[];
  monthCount: number;
  monthLimit: number;
};

/**
 * Transfers SePay reported to the lunch account. The ones whose content had
 * no known payment code wait here for an admin to give them to a bill of the
 * month on screen, or to set them aside.
 */
export function BankTransfers({
  month,
  bills,
  names,
  onChanged,
}: {
  month: string;
  bills: BillRow[];
  names: Map<string, string>;
  onChanged: () => void;
}) {
  const [data, setData] = useState<Loaded | null>(null);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [saving, setSaving] = useState<string | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetchJson<Loaded>("/api/payments/transfers", controller.signal)
      .then((json) => {
        setData(json);
        setError(false);
      })
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [reloadKey]);

  const act = async (
    transfer: TransferRow,
    action: TransferAction,
    billId?: string,
  ) => {
    setSaving(transfer.id);
    try {
      const res = await fetch("/api/payments/transfers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ transferId: transfer.id, action, billId }),
      });
      const json = (await res.json().catch(() => ({}))) as { message?: string };
      if (!res.ok) throw new Error(json.message);
      setReloadKey((key) => key + 1);
      if (action === "assign" || action === "unassign") onChanged();
    } catch (err) {
      toast.error(
        (err instanceof Error && err.message) || "Không lưu được, hãy thử lại",
      );
    } finally {
      setSaving(null);
    }
  };

  const choices = bills
    .map((bill) => ({ bill, name: names.get(bill.userId) ?? bill.userId }))
    .sort((a, b) => a.name.localeCompare(b.name, "vi"));
  const waiting =
    data?.transfers.filter((t) => !t.bill && !t.dismissed).length ?? 0;
  const count = data?.monthCount ?? 0;
  const limit = data?.monthLimit ?? 50;

  return (
    <Card className="gap-0 overflow-hidden border-red-100 py-0 dark:border-neutral-800">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="min-w-0">
          <h2 className="font-semibold">Chuyển khoản qua SePay</h2>
          <p className="text-xs text-muted-foreground">
            {waiting > 0
              ? `${waiting} giao dịch chưa khớp mã: ghi cho một người của tháng ${monthLabel(month)}, hoặc bỏ qua nếu không phải tiền cơm.`
              : "Giao dịch có mã thanh toán được tự ghi nhận cho đúng người."}
          </p>
        </div>
        {data && (
          <span
            title="Gói miễn phí của SePay tính số giao dịch tiền vào mỗi tháng; vượt thì bị tính phí"
            className={cn(
              "shrink-0 rounded-full px-2.5 py-1 text-xs font-medium tabular-nums ring-1 ring-inset",
              count >= limit
                ? "bg-red-50 text-red-700 ring-red-200 dark:bg-red-950/40 dark:text-red-400 dark:ring-red-900/60"
                : count >= SEPAY_WARN_TRANSFERS
                  ? "bg-amber-50 text-amber-700 ring-amber-200 dark:bg-amber-950/40 dark:text-amber-400 dark:ring-amber-900/60"
                  : "bg-muted text-muted-foreground ring-border",
            )}
          >
            {count}/{limit} giao dịch tháng này
          </span>
        )}
      </div>

      {error ? (
        <p className="px-4 py-6 text-sm text-muted-foreground">
          Không tải được giao dịch.{" "}
          <button
            type="button"
            className="cursor-pointer font-medium text-foreground underline"
            onClick={() => setReloadKey((key) => key + 1)}
          >
            Thử lại
          </button>
        </p>
      ) : !data ? (
        <div className="m-4 h-24 animate-pulse rounded-lg bg-muted" />
      ) : data.transfers.length === 0 ? (
        <div className="flex items-start gap-3 px-4 py-6 text-sm text-muted-foreground">
          <Landmark className="mt-0.5 size-5 shrink-0" />
          <p>
            Chưa nhận giao dịch nào. Nếu đã có người chuyển khoản mà không thấy
            ở đây, hãy kiểm tra webhook trên SePay.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-border">
          {data.transfers.map((transfer) => (
            <li
              key={transfer.id}
              className={cn(
                "flex flex-col gap-2 px-4 py-3 text-sm sm:flex-row sm:items-center sm:justify-between",
                !transfer.bill &&
                  !transfer.dismissed &&
                  "bg-amber-50/60 dark:bg-amber-950/20",
                transfer.dismissed && "opacity-60",
              )}
            >
              <div className="min-w-0">
                <p>
                  <span className="font-semibold tabular-nums">
                    {formatVnd(transfer.amount)}
                  </span>
                  <span className="ml-2 text-xs text-muted-foreground tabular-nums">
                    {format(new Date(transfer.transferredAt), "dd/MM HH:mm")}
                  </span>
                </p>
                <p
                  className="truncate text-xs text-muted-foreground"
                  title={transfer.content}
                >
                  {transfer.content || "(không có nội dung)"}
                </p>
              </div>

              <div className="flex shrink-0 items-center gap-1">
                {transfer.bill ? (
                  <>
                    <span className="text-xs">
                      Đã ghi cho{" "}
                      <span className="font-medium">
                        {transfer.bill.userName}
                      </span>{" "}
                      <span className="text-muted-foreground">
                        · T{monthLabel(transfer.bill.month)}
                      </span>
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Bỏ ghi nhận giao dịch này"
                      title="Bỏ ghi nhận (ghi nhầm người)"
                      disabled={saving === transfer.id}
                      onClick={() => act(transfer, "unassign")}
                    >
                      <Undo2 />
                    </Button>
                  </>
                ) : transfer.dismissed ? (
                  <>
                    <span className="text-xs text-muted-foreground">
                      Đã bỏ qua
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Khôi phục giao dịch này"
                      title="Khôi phục"
                      disabled={saving === transfer.id}
                      onClick={() => act(transfer, "restore")}
                    >
                      <RotateCcw />
                    </Button>
                  </>
                ) : (
                  <>
                    <select
                      value=""
                      disabled={saving === transfer.id || choices.length === 0}
                      onChange={(e) =>
                        e.target.value &&
                        act(transfer, "assign", e.target.value)
                      }
                      aria-label="Ghi giao dịch cho"
                      className="h-8 max-w-52 cursor-pointer rounded-md border border-input bg-card px-2 text-xs shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <option value="">
                        {choices.length
                          ? `Ghi cho… (T${monthLabel(month)})`
                          : "Tháng này chưa có ai đặt"}
                      </option>
                      {choices.map(({ bill, name }) => (
                        <option key={bill.billId} value={bill.billId}>
                          {name}
                          {bill.status !== "paid"
                            ? ` · còn ${formatVnd(bill.due - bill.paid)}`
                            : " · đã đủ"}
                        </option>
                      ))}
                    </select>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="size-8"
                      aria-label="Bỏ qua giao dịch này"
                      title="Bỏ qua (không phải tiền cơm)"
                      disabled={saving === transfer.id}
                      onClick={() => act(transfer, "dismiss")}
                    >
                      <X />
                    </Button>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
