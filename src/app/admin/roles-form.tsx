"use client";

import { useState } from "react";
import {
  Crown,
  Info,
  Loader2,
  Search,
  ShieldCheck,
  ShieldOff,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import {
  Button,
  Card,
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  Input,
} from "@/components/ui";
import { EmptyState, StatTile } from "@/components/PageLayout";
import Avatar from "@/app/account/avatar";
import { OWNER_EMAIL, ROLE_LABELS, type Role, type RoleAccount } from "@/lib/roles";
import { cn } from "@/lib/utils";

// Accent-insensitive search, so "hung" finds "Hùng"
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

type Filter = "all" | Role;

const ADMIN_CAN =
  "tạo thực đơn và gửi thông báo, chốt hoặc mở lại đơn, xoá đơn của mọi người, xem thống kê tháng, nối hồ sơ khách và xoá lời chúc trên Recap";

export default function RolesForm({ accounts: initial }: { accounts: RoleAccount[] }) {
  const [accounts, setAccounts] = useState(initial);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [pending, setPending] = useState<{ account: RoleAccount; role: Role } | null>(null);
  const [saving, setSaving] = useState(false);

  // The owner counts as an admin: it has every admin right
  const adminCount = accounts.filter((a) => a.isOwner || a.role === "ADMIN").length;
  const userCount = accounts.length - adminCount;

  const search = normalize(query.trim());
  const shown = accounts.filter((a) => {
    const isAdmin = a.isOwner || a.role === "ADMIN";
    if (filter === "ADMIN" && !isAdmin) return false;
    if (filter === "USER" && isAdmin) return false;
    return !search || normalize(`${a.name} ${a.shortName} ${a.email}`).includes(search);
  });

  const save = async () => {
    if (!pending) return;
    const { account, role } = pending;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: account.id, role }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.message || "Không đổi được quyền");

      const updated = data.account as RoleAccount;
      setAccounts((list) => list.map((a) => (a.id === updated.id ? updated : a)));
      toast.success(
        role === "ADMIN"
          ? `Đã cấp quyền quản trị cho ${updated.name}`
          : `Đã gỡ quyền quản trị của ${updated.name}`,
      );
      setPending(null);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không đổi được quyền");
    } finally {
      setSaving(false);
    }
  };

  const filters: { value: Filter; label: string; count: number }[] = [
    { value: "all", label: "Tất cả", count: accounts.length },
    { value: "ADMIN", label: "Quản trị viên", count: adminCount },
    { value: "USER", label: "Người dùng", count: userCount },
  ];

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
        <StatTile label="Tài khoản Google" value={accounts.length} />
        <StatTile label="Quản trị viên" value={adminCount} hint="Gồm cả chủ sở hữu" />
        <StatTile
          className="col-span-2 sm:col-span-1"
          label="Người dùng"
          value={userCount}
        />
      </div>

      <Card className="flex-row items-start gap-3 border-red-100 p-4 text-sm dark:border-neutral-800">
        <Info className="mt-0.5 size-4 shrink-0 text-red-500 dark:text-red-400" />
        <div className="space-y-1 text-muted-foreground">
          <p>
            <strong className="text-foreground">Quản trị viên</strong> được {ADMIN_CAN}.
          </p>
          <p>
            Chỉ chủ sở hữu (<span className="text-foreground">{OWNER_EMAIL}</span>) mới
            phân quyền được, và quyền của chủ sở hữu không thể bị gỡ. Thay đổi có hiệu lực
            ngay. Ai chưa từng đăng nhập bằng Google sẽ chưa có trong danh sách.
          </p>
        </div>
      </Card>

      <Card className="gap-0 overflow-hidden border-red-100 py-0 dark:border-neutral-800">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div role="group" aria-label="Lọc theo quyền" className="flex flex-wrap gap-1.5">
            {filters.map((f) => (
              <button
                key={f.value}
                type="button"
                aria-pressed={filter === f.value}
                onClick={() => setFilter(f.value)}
                className={cn(
                  "cursor-pointer rounded-full px-3 py-1 text-sm font-medium transition-colors",
                  filter === f.value
                    ? "bg-red-600 text-white dark:bg-red-700"
                    : "bg-muted text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                )}
              >
                {f.label} <span className="tabular-nums opacity-80">{f.count}</span>
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Tìm theo tên hoặc email..."
              aria-label="Tìm theo tên hoặc email"
              className="pl-9"
            />
          </div>
        </div>

        {accounts.length === 0 ? (
          <div className="p-4">
            <EmptyState
              icon={UserRound}
              title="Chưa có tài khoản Google nào"
              description="Tài khoản xuất hiện ở đây sau lần đầu đăng nhập bằng Google."
            />
          </div>
        ) : (
          <ul className="divide-y divide-border">
            {shown.map((account) => (
              <li
                key={account.id}
                className="flex items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/40"
              >
                <Avatar avatarUrl={account.avatarUrl} name={account.name} size={40} />
                <div className="min-w-0 flex-1">
                  <p className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                    <span className="truncate font-medium">{account.name}</span>
                    <RoleBadge account={account} />
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{account.email}</p>
                </div>
                <div className="shrink-0">
                  {account.isOwner ? (
                    <span className="text-xs text-muted-foreground">Toàn quyền</span>
                  ) : account.role === "ADMIN" ? (
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-input text-destructive hover:text-destructive"
                      onClick={() => setPending({ account, role: "USER" })}
                    >
                      <ShieldOff />
                      Gỡ quyền
                    </Button>
                  ) : (
                    <Button
                      variant="outline"
                      size="sm"
                      className="border-input"
                      onClick={() => setPending({ account, role: "ADMIN" })}
                    >
                      <ShieldCheck />
                      Cấp quyền
                    </Button>
                  )}
                </div>
              </li>
            ))}
            {shown.length === 0 && (
              <li className="px-4 py-10 text-center text-sm text-muted-foreground">
                {query.trim()
                  ? `Không tìm thấy ai khớp với “${query.trim()}”`
                  : "Không có tài khoản nào trong nhóm này."}
              </li>
            )}
          </ul>
        )}
      </Card>

      <Dialog open={!!pending} onOpenChange={(open) => !open && !saving && setPending(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {pending?.role === "ADMIN" ? "Cấp quyền quản trị?" : "Gỡ quyền quản trị?"}
            </DialogTitle>
            <DialogDescription>
              {pending &&
                (pending.role === "ADMIN"
                  ? `${pending.account.name} (${pending.account.email}) sẽ được ${ADMIN_CAN}. Có hiệu lực ngay.`
                  : `${pending.account.name} (${pending.account.email}) sẽ trở lại quyền ${ROLE_LABELS.USER.toLowerCase()} và không vào được các trang quản trị nữa. Có hiệu lực ngay.`)}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              className="border-input"
              disabled={saving}
              onClick={() => setPending(null)}
            >
              Huỷ
            </Button>
            <Button
              variant={pending?.role === "ADMIN" ? "default" : "destructive"}
              disabled={saving}
              onClick={save}
            >
              {saving && <Loader2 className="size-4 animate-spin" />}
              {pending?.role === "ADMIN" ? "Cấp quyền" : "Gỡ quyền"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function RoleBadge({ account }: { account: RoleAccount }) {
  if (account.isOwner) {
    return (
      <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
        <Crown className="size-3" />
        Chủ sở hữu
      </span>
    );
  }
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center rounded-full px-2 py-0.5 text-xs font-medium",
        account.role === "ADMIN"
          ? "bg-red-50 text-red-700 ring-1 ring-red-200 dark:bg-red-950/40 dark:text-red-300 dark:ring-red-900/60"
          : "bg-muted text-muted-foreground",
      )}
    >
      {ROLE_LABELS[account.role]}
    </span>
  );
}
