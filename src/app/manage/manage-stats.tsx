"use client";

import { useEffect, useState } from "react";
import { format, startOfMonth } from "date-fns";
import {
  BarChart2,
  CalendarX2,
  Check,
  CircleAlert,
  ClipboardList,
  Link2,
  Search,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { Button, Card, Input } from "@/components/ui";
import { BillStatusBadge, copyText } from "@/components/PaymentCard";
import { MonthStepper } from "@/components/MonthStepper";
import { BankTransfers } from "./bank-transfers";
import { QrSwitch } from "./qr-switch";
import {
  EmptyState,
  PageBackground,
  PageHeader,
  PageSkeleton,
  StatTile,
} from "@/components/PageLayout";
import { hasBills, monthEnded, payPath, type BillRow } from "@/lib/payments";
import { cn, fetchJson, formatVnd } from "@/lib/utils";

type SummaryItem = {
  userId: string;
  userName: string;
  userShortName: string;
  count: number;
  money: number;
};

const payLink = (bill: BillRow) =>
  `${window.location.origin}${payPath(bill.token)}`;

function billTitle(bill: BillRow) {
  if (bill.status === "partial") {
    return `Đã trả ${formatVnd(bill.paid)}, còn ${formatVnd(bill.due - bill.paid)}`;
  }
  if (bill.paid > bill.due)
    return `Trả thừa ${formatVnd(bill.paid - bill.due)}`;
  return undefined;
}

// Accent-insensitive search, so "dai" finds "Đại"
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

export default function ManageStats() {
  const [month, setMonth] = useState(() => startOfMonth(new Date()));
  const [data, setData] = useState<{
    month: string;
    summary: SummaryItem[];
    /** null for months without bills, or when they failed to load */
    bills: BillRow[] | null;
    billsFailed: boolean;
    /** Whether people see QR codes for months that are over */
    qrVisible: boolean;
  } | null>(null);
  const [savingBill, setSavingBill] = useState<string | null>(null);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");

  const monthKey = format(month, "yyyy-MM");
  // the previous month stays on screen (dimmed) while the next one loads
  const loading = data?.month !== monthKey;

  useEffect(() => {
    const controller = new AbortController();
    // Payment status is extra: when it fails to load, the stats still show
    const bills = hasBills(monthKey)
      ? fetchJson<{ bills?: BillRow[]; qrVisible?: boolean }>(
          `/api/payments/bills?month=${monthKey}`,
          controller.signal,
        ).then(
          (json) => ({
            bills: json.bills ?? [],
            qrVisible: json.qrVisible ?? false,
          }),
          () => "failed" as const,
        )
      : null;
    Promise.all([
      fetchJson<{ summary?: SummaryItem[] }>(
        `/api/orders/manage-orders?month=${monthKey}`,
        controller.signal,
      ),
      bills,
    ])
      .then(([json, bills]) =>
        setData({
          month: monthKey,
          summary: json.summary ?? [],
          bills: bills === "failed" ? null : (bills?.bills ?? null),
          billsFailed: bills === "failed",
          qrVisible: bills && bills !== "failed" ? bills.qrVisible : false,
        }),
      )
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [monthKey, reloadKey]);

  const changeMonth = (next: Date) => {
    setMonth(next);
    setError(false);
  };

  const retry = () => {
    setError(false);
    setReloadKey((key) => key + 1);
  };

  const setPaid = async (bill: BillRow, paid: boolean) => {
    setSavingBill(bill.billId);
    try {
      const res = await fetch("/api/payments/bills", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ billId: bill.billId, paid }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        bill?: BillRow;
        message?: string;
      };
      const saved = json.bill;
      if (!res.ok || !saved) throw new Error(json.message);
      setData((current) =>
        current?.bills
          ? {
              ...current,
              bills: current.bills.map((row) =>
                row.billId === saved.billId ? saved : row,
              ),
            }
          : current,
      );
      toast.success(paid ? "Đã ghi nhận đã trả" : "Đã bỏ đánh dấu");
    } catch (err) {
      toast.error(
        (err instanceof Error && err.message) || "Không lưu được, hãy thử lại",
      );
    } finally {
      setSavingBill(null);
    }
  };

  const summary = data?.summary ?? [];
  const totalMeals = summary.reduce((sum, row) => sum + row.count, 0);
  const totalMoney = summary.reduce((sum, row) => sum + row.money, 0);
  const maxCount = Math.max(1, ...summary.map((row) => row.count));
  const search = normalize(query.trim());
  const rows = summary
    .map((row, index) => ({ ...row, rank: index + 1 }))
    .filter(
      (row) =>
        !search ||
        normalize(`${row.userName} ${row.userShortName}`).includes(search),
    );
  const dataMonthLabel = data?.month.split("-").reverse().join("/");

  const bills = data?.bills ?? null;
  // Links show a QR code only for a month that is over, with QR codes on
  const canCollect = !!data?.qrVisible && !!data && monthEnded(data.month);
  const billsByUser = new Map(bills?.map((bill) => [bill.userId, bill]));
  const collected = bills?.reduce((sum, bill) => sum + bill.paid, 0) ?? 0;
  const paidCount = bills?.filter((bill) => bill.status === "paid").length ?? 0;

  // A message for the lunch chat: what each person still owes, with their link
  const copyUnpaidList = () => {
    const lines = summary.flatMap((row) => {
      const bill = billsByUser.get(row.userId);
      if (!bill || bill.status === "paid") return [];
      return [
        `• ${row.userName}: ${formatVnd(bill.due - bill.paid)} — ${payLink(bill)}`,
      ];
    });
    if (!lines.length) {
      toast.success("Mọi người đã trả đủ rồi");
      return;
    }
    copyText(
      [
        `Tiền cơm tháng ${dataMonthLabel}: mọi người mở link của mình để quét mã QR chuyển khoản nhé.`,
        ...lines,
      ].join("\n"),
      `danh sách ${lines.length} người chưa trả`,
    );
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-8">
      <PageBackground />

      <PageHeader
        icon={BarChart2}
        title="Thống kê đơn"
        description="Số suất và tiền cơm của từng người theo tháng"
      >
        <MonthStepper
          month={month}
          onChange={changeMonth}
          loading={loading && !error}
        />
      </PageHeader>

      {error ? (
        <EmptyState
          icon={CircleAlert}
          title="Không tải được thống kê"
          description="Có lỗi khi tải dữ liệu, vui lòng thử lại."
          action={
            <Button variant="outline" className="border-input" onClick={retry}>
              Thử lại
            </Button>
          }
        />
      ) : !data ? (
        <PageSkeleton />
      ) : (
        <div
          aria-busy={loading}
          className={cn(
            "space-y-6 transition-opacity",
            loading && "opacity-60",
          )}
        >
          {summary.length === 0 ? (
            <EmptyState
              icon={CalendarX2}
              title={`Chưa có đơn nào trong tháng ${dataMonthLabel}`}
              description="Chọn tháng khác để xem thống kê."
            />
          ) : (
            <>
              <div
                className={cn(
                  "grid grid-cols-2 gap-3 sm:gap-4",
                  bills ? "sm:grid-cols-4" : "sm:grid-cols-3",
                )}
              >
                <StatTile label="Tổng suất" value={totalMeals} />
                <StatTile label="Tổng tiền" value={formatVnd(totalMoney)} />
                <StatTile
                  className={cn(!bills && "col-span-2 sm:col-span-1")}
                  label="Số người đặt"
                  value={summary.length}
                  hint={`Trung bình ${(totalMeals / summary.length).toLocaleString("vi-VN", { maximumFractionDigits: 1 })} suất/người`}
                />
                {bills && (
                  <StatTile
                    label="Đã thu"
                    value={formatVnd(collected)}
                    hint={`${paidCount}/${bills.length} người đã trả đủ`}
                  />
                )}
              </div>

              {bills && (
                <QrSwitch
                  qrVisible={data.qrVisible}
                  onSaved={(qrVisible) =>
                    setData((current) => current && { ...current, qrVisible })
                  }
                />
              )}

              {data.billsFailed && (
                <p className="text-sm text-muted-foreground">
                  Không tải được trạng thái thanh toán, tải lại trang để thử
                  lại.
                </p>
              )}

              <Card className="gap-0 overflow-hidden border-red-100 py-0 dark:border-neutral-800">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <h2 className="font-semibold">Chi tiết theo người</h2>
                  <div className="flex w-full items-center gap-2 sm:w-auto">
                    {bills && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="shrink-0 border-input"
                        onClick={copyUnpaidList}
                        disabled={!canCollect}
                        title={
                          canCollect
                            ? "Chép tên, số tiền còn thiếu và link thanh toán của những người chưa trả đủ"
                            : monthEnded(data.month)
                              ? "Bật hiện mã QR trước: khi tắt, link không có mã QR"
                              : "Tháng chưa kết thúc nên link chưa có mã QR"
                        }
                      >
                        <ClipboardList />
                        Chép DS chưa trả
                      </Button>
                    )}
                    <div className="relative w-full sm:w-64">
                      <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                      <Input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Tìm theo tên..."
                        aria-label="Tìm theo tên"
                        className="pl-9"
                      />
                    </div>
                  </div>
                </div>

                <table className="w-full text-sm">
                  <caption className="sr-only">
                    Thống kê tháng {dataMonthLabel}
                  </caption>
                  <thead className="bg-muted/50 text-xs text-muted-foreground">
                    <tr>
                      <th
                        scope="col"
                        className="hidden w-12 py-2.5 pl-4 text-left font-medium sm:table-cell"
                      >
                        #
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-left font-medium sm:px-2"
                      >
                        Thành viên
                      </th>
                      <th
                        scope="col"
                        className="px-2 py-2.5 text-right font-medium sm:w-2/5 sm:text-left"
                      >
                        Số suất
                      </th>
                      <th
                        scope="col"
                        className="px-4 py-2.5 text-right font-medium"
                      >
                        Thành tiền
                      </th>
                      {bills && (
                        <th scope="col" className="w-20 py-2.5 pr-3">
                          <span className="sr-only">Thanh toán</span>
                        </th>
                      )}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {rows.map((row) => {
                      const bill = billsByUser.get(row.userId);
                      return (
                        <tr
                          key={row.userId}
                          className="transition-colors hover:bg-muted/40"
                        >
                          <td className="hidden py-3 pl-4 text-muted-foreground tabular-nums sm:table-cell">
                            {row.rank}
                          </td>
                          <td className="px-4 py-3 sm:px-2">
                            <span className="font-medium">{row.userName}</span>
                            {row.userShortName !== row.userName && (
                              <span className="ml-1.5 text-xs text-muted-foreground">
                                {row.userShortName}
                              </span>
                            )}
                          </td>
                          <td className="px-2 py-3">
                            <div className="flex items-center justify-end gap-2 sm:justify-start">
                              <div
                                className="hidden h-2 shrink-0 rounded-r-[4px] bg-primary sm:block"
                                style={{
                                  width: `calc((100% - 2.5rem) * ${row.count / maxCount})`,
                                }}
                              />
                              <span className="font-medium tabular-nums">
                                {row.count}
                              </span>
                            </div>
                          </td>
                          <td className="px-2 py-3 text-right sm:px-4">
                            <span className="font-medium whitespace-nowrap tabular-nums">
                              {formatVnd(row.money)}
                            </span>
                            {bill && (
                              <BillStatusBadge
                                status={bill.status}
                                title={billTitle(bill)}
                                className="mt-1 flex w-fit ml-auto"
                              />
                            )}
                          </td>
                          {bills && (
                            <td className="py-3 pr-2 sm:pr-3">
                              {bill && (
                                <div className="flex items-center justify-end">
                                  <Button
                                    variant="ghost"
                                    size="icon"
                                    className="size-8"
                                    aria-label={`Chép link thanh toán của ${row.userName}`}
                                    title="Chép link thanh toán (có mã QR)"
                                    onClick={() =>
                                      copyText(
                                        payLink(bill),
                                        `link của ${row.userName}`,
                                      )
                                    }
                                  >
                                    <Link2 />
                                  </Button>
                                  {bill.status !== "paid" ? (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="size-8 text-green-700 dark:text-green-400"
                                      aria-label={`Ghi nhận ${row.userName} đã trả`}
                                      title="Ghi nhận đã trả đủ (tiền mặt, hoặc chuyển khoản đã kiểm tra)"
                                      disabled={savingBill === bill.billId}
                                      onClick={() => setPaid(bill, true)}
                                    >
                                      <Check />
                                    </Button>
                                  ) : bill.manual ? (
                                    <Button
                                      variant="ghost"
                                      size="icon"
                                      className="size-8"
                                      aria-label={`Bỏ ghi nhận ${row.userName} đã trả`}
                                      title="Bỏ ghi nhận đã trả bằng tay"
                                      disabled={savingBill === bill.billId}
                                      onClick={() => setPaid(bill, false)}
                                    >
                                      <Undo2 />
                                    </Button>
                                  ) : (
                                    <span className="size-8" />
                                  )}
                                </div>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })}
                    {rows.length === 0 && (
                      <tr>
                        <td
                          colSpan={bills ? 5 : 4}
                          className="px-4 py-10 text-center text-muted-foreground"
                        >
                          Không tìm thấy ai khớp với “{query.trim()}”
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </Card>

              {bills && (
                <BankTransfers
                  month={data.month}
                  bills={bills}
                  names={
                    new Map(summary.map((row) => [row.userId, row.userName]))
                  }
                  onChanged={() => setReloadKey((key) => key + 1)}
                />
              )}
            </>
          )}
        </div>
      )}
    </main>
  );
}
