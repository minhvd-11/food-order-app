"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui";
import { cn } from "@/lib/utils";

/**
 * Shows or hides everyone's QR codes. Even when on, the month in progress
 * shows none: people pay once a month is over.
 */
export function QrSwitch({
  qrVisible,
  onSaved,
}: {
  qrVisible: boolean;
  onSaved: (qrVisible: boolean) => void;
}) {
  const [saving, setSaving] = useState(false);

  const toggle = async (checked: boolean) => {
    setSaving(true);
    try {
      const res = await fetch("/api/payments/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ qrVisible: checked }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        qrVisible?: boolean;
        message?: string;
      };
      if (!res.ok || typeof json.qrVisible !== "boolean") {
        throw new Error(json.message);
      }
      onSaved(json.qrVisible);
      toast.success(json.qrVisible ? "Đã hiện mã QR" : "Đã ẩn mã QR");
    } catch (err) {
      toast.error(
        (err instanceof Error && err.message) || "Không lưu được, hãy thử lại",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <label
      className={cn(
        "flex cursor-pointer items-center justify-between gap-4 rounded-xl border p-4 shadow-sm transition-colors",
        qrVisible
          ? "border-green-200 bg-green-50/70 dark:border-green-900/60 dark:bg-green-950/30"
          : "border-red-100 bg-card dark:border-neutral-800",
        saving && "cursor-wait",
      )}
    >
      <span className="min-w-0">
        <span className="block font-medium">Hiện mã QR thanh toán</span>
        <span className="block text-sm text-muted-foreground">
          {qrVisible
            ? "Đang bật: mỗi người thấy mã QR của các tháng đã kết thúc, ở trang tài khoản và qua link riêng."
            : "Đang tắt: không ai thấy mã QR."}{" "}
          Tháng đang diễn ra không bao giờ hiện mã QR.
        </span>
      </span>
      <Switch
        checked={qrVisible}
        disabled={saving}
        onCheckedChange={toggle}
        aria-label="Hiện mã QR thanh toán"
      />
    </label>
  );
}
