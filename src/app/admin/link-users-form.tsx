"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  CircleAlert,
  Lightbulb,
  Loader2,
  Search,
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
import { EmptyState } from "@/components/PageLayout";
import type { LinkCandidate, LinkPreview, LinkSuggestion } from "@/lib/guestLink";
import { cn, fetchJson } from "@/lib/utils";

// Accent-insensitive search, so "hung" finds "Hùng"
const normalize = (text: string) =>
  text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase();

const formatDay = (key: string | null) =>
  key ? key.split("-").reverse().join("/") : "";

// The preview of one guest/target pair; null preview = it failed to load
type PreviewResult = { pair: string; preview: LinkPreview | null };

export default function LinkUsersForm({
  guests,
  targets,
  suggestions,
}: {
  guests: LinkCandidate[];
  targets: LinkCandidate[];
  suggestions: LinkSuggestion[];
}) {
  const router = useRouter();
  const previewRef = useRef<HTMLDivElement>(null);
  const [guestId, setGuestId] = useState<string | null>(null);
  const [targetId, setTargetId] = useState<string | null>(null);
  const [result, setResult] = useState<PreviewResult | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [linking, setLinking] = useState(false);

  const guest = guests.find((g) => g.id === guestId) ?? null;
  const target = targets.find((t) => t.id === targetId) ?? null;
  const pair = guestId && targetId ? `${guestId}|${targetId}` : null;

  useEffect(() => {
    if (!guestId || !targetId) return;
    const key = `${guestId}|${targetId}`;
    const controller = new AbortController();
    fetchJson<LinkPreview>(
      `/api/admin/link-users?guestId=${encodeURIComponent(guestId)}&targetId=${encodeURIComponent(targetId)}`,
      controller.signal,
    )
      .then((preview) => setResult({ pair: key, preview }))
      .catch(() => {
        if (!controller.signal.aborted) setResult({ pair: key, preview: null });
      });
    return () => controller.abort();
  }, [guestId, targetId]);

  // still loading while the stored result belongs to another pair
  const current = result && result.pair === pair ? result : null;
  const preview = current?.preview ?? null;
  const ready = !!preview && !preview.problem && preview.conflicts.length === 0;

  const pickSuggestion = (suggestion: LinkSuggestion) => {
    setGuestId(suggestion.guestId);
    setTargetId(suggestion.targetId);
    previewRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  };

  // Suggestions whose profiles are still listed (a link removes its guest)
  const shownSuggestions = suggestions.flatMap((s) => {
    const g = guests.find((c) => c.id === s.guestId);
    const t = targets.find((c) => c.id === s.targetId);
    return g && t ? [{ ...s, guest: g, target: t }] : [];
  });

  const link = async () => {
    if (!guest || !target) return;
    setLinking(true);
    try {
      const res = await fetch("/api/admin/link-users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ guestId: guest.id, targetId: target.id }),
      });
      const data = await res.json();
      if (!res.ok) {
        const days = ((data.conflicts ?? []) as string[]).map(formatDay).join(", ");
        const message = data.message || "Không nối được hồ sơ";
        throw new Error(days ? `${message} (${days})` : message);
      }

      toast.success(
        `Đã chuyển ${data.moved} đơn của ${guest.name} sang ${target.name}` +
          (data.shortName ? `; tên tài khoản giờ là ${data.shortName}` : ""),
      );
      setConfirming(false);
      setGuestId(null);
      setTargetId(null);
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Không nối được hồ sơ");
    } finally {
      setLinking(false);
    }
  };

  return (
    <div className="space-y-6">
      <p className="text-sm text-muted-foreground">
        Chọn một hồ sơ khách (đặt bằng tên, chưa đăng nhập) và tài khoản Google của cùng
        người. Người đó cần đăng nhập bằng Google ít nhất một lần thì tài khoản mới xuất
        hiện ở cột bên phải.
      </p>

      {shownSuggestions.length > 0 && (
        <Card className="gap-0 overflow-hidden border-red-100 py-0 dark:border-neutral-800">
          <div className="border-b border-border px-4 py-3">
            <h2 className="flex items-center gap-2 font-semibold">
              <Lightbulb className="size-4 text-amber-500" />
              Gợi ý nối{" "}
              <span className="font-normal text-muted-foreground">
                ({shownSuggestions.length})
              </span>
            </h2>
            <p className="text-xs text-muted-foreground">
              Hồ sơ khách có tên tài khoản trùng phần trước @ trong email, hoặc trùng họ
              tên. Chỉ là gợi ý: hãy xem trước rồi mới nối.
            </p>
          </div>
          <ul className="max-h-72 divide-y divide-border overflow-y-auto">
            {shownSuggestions.map((s) => {
              const selected = s.guestId === guestId && s.targetId === targetId;
              return (
                <li
                  key={`${s.guestId}|${s.targetId}`}
                  className={cn(
                    "flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm",
                    selected && "bg-red-50 dark:bg-red-950/40",
                  )}
                >
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-x-2">
                      <span className="font-medium">{s.guest.name}</span>
                      <span className="text-muted-foreground">
                        ({s.guest.shortName} · {s.guest.orders} đơn)
                      </span>
                      <ArrowRight aria-label="sang" className="size-4 text-muted-foreground" />
                      <span className="font-medium">{s.target.name}</span>
                      <span className="text-muted-foreground">({s.target.email})</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {s.reason === "shortName" ? "Trùng tên tài khoản với email" : "Trùng họ tên"}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    className="border-input"
                    disabled={selected}
                    onClick={() => pickSuggestion(s)}
                  >
                    {selected ? "Đang chọn" : "Chọn cặp này"}
                  </Button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <div className="grid gap-4 md:grid-cols-[1fr_auto_1fr] md:items-start">
        <CandidateList
          title="Hồ sơ khách"
          emptyText="Không còn hồ sơ khách nào."
          candidates={guests}
          selectedId={guestId}
          onSelect={setGuestId}
          detail={(c) => `${c.shortName} · ${c.orders} đơn`}
        />
        <ArrowRight
          aria-hidden="true"
          className="mx-auto hidden size-5 text-muted-foreground md:mt-24 md:block"
        />
        <CandidateList
          title="Tài khoản Google"
          emptyText="Chưa có tài khoản Google nào."
          candidates={targets}
          selectedId={targetId}
          onSelect={setTargetId}
          detail={(c) => `${c.email} · ${c.orders} đơn`}
        />
      </div>

      <Card
        ref={previewRef}
        className="scroll-mt-24 gap-3 border-red-100 p-4 dark:border-neutral-800"
      >
        {!guest || !target ? (
          <p className="text-sm text-muted-foreground">
            Chọn một hồ sơ ở mỗi cột để xem trước.
          </p>
        ) : !current ? (
          <p className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Đang kiểm tra...
          </p>
        ) : !preview ? (
          <p className="text-sm text-destructive">Không tải được bản xem trước.</p>
        ) : preview.problem ? (
          <p className="text-sm text-destructive">{preview.problem}</p>
        ) : (
          <>
            <p className="text-sm">
              Chuyển <strong>{preview.ordersToMove} đơn</strong> của{" "}
              <strong>{guest.name}</strong> ({guest.shortName}
              {guest.firstOrder &&
                `, ${formatDay(guest.firstOrder)} – ${formatDay(guest.lastOrder)}`}
              ) sang <strong>{target.name}</strong> ({target.email}), rồi xoá hồ sơ
              khách. Sau đó tên khách không còn trong danh sách chọn tên khi đặt cơm.
              {preview.reclaimedShortName && (
                <>
                  {" "}
                  Tài khoản sẽ nhận lại tên tài khoản{" "}
                  <strong>{preview.reclaimedShortName}</strong> (hiện là{" "}
                  {target.shortName}).
                </>
              )}
            </p>
            {preview.conflicts.length > 0 && (
              <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
                <p className="flex items-center gap-2 font-medium text-destructive">
                  <CircleAlert className="size-4" />
                  Hai hồ sơ có đơn trùng {preview.conflicts.length} ngày
                </p>
                <p className="mt-1 text-muted-foreground">
                  Xoá hoặc xử lý đơn của các ngày này trước khi nối:{" "}
                  {preview.conflicts.map(formatDay).join(", ")}
                </p>
              </div>
            )}
            <div>
              <Button disabled={!ready} onClick={() => setConfirming(true)}>
                Nối hồ sơ
              </Button>
            </div>
          </>
        )}
      </Card>

      <Dialog open={confirming} onOpenChange={(open) => !linking && setConfirming(open)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Xác nhận nối hồ sơ</DialogTitle>
            <DialogDescription>
              {guest && target && preview
                ? `Chuyển ${preview.ordersToMove} đơn của ${guest.name} (${guest.shortName}) sang ${target.name} (${target.email}) và xoá hồ sơ khách ${guest.shortName}.${preview.reclaimedShortName ? ` Tên tài khoản của ${target.name} đổi từ ${target.shortName} thành ${preview.reclaimedShortName}.` : ""} Trên giao diện không hoàn tác được.`
                : ""}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              className="border-input"
              disabled={linking}
              onClick={() => setConfirming(false)}
            >
              Huỷ
            </Button>
            <Button variant="destructive" disabled={linking} onClick={link}>
              {linking && <Loader2 className="size-4 animate-spin" />}
              Xác nhận nối
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function CandidateList({
  title,
  emptyText,
  candidates,
  selectedId,
  onSelect,
  detail,
}: {
  title: string;
  emptyText: string;
  candidates: LinkCandidate[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  detail: (candidate: LinkCandidate) => string;
}) {
  const [query, setQuery] = useState("");
  const search = normalize(query.trim());
  const shown = candidates.filter(
    (c) =>
      !search ||
      normalize(`${c.name} ${c.shortName} ${c.email ?? ""}`).includes(search),
  );

  return (
    <Card className="gap-0 overflow-hidden border-red-100 py-0 dark:border-neutral-800">
      <div className="space-y-3 border-b border-border p-4">
        <h2 className="font-semibold">
          {title}{" "}
          <span className="font-normal text-muted-foreground">({candidates.length})</span>
        </h2>
        <div className="relative">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên"
            className="pl-9"
          />
        </div>
      </div>

      {candidates.length === 0 ? (
        <div className="p-4">
          <EmptyState icon={UserRound} title={emptyText} />
        </div>
      ) : (
        <ul className="max-h-96 overflow-y-auto p-2" role="listbox" aria-label={title}>
          {shown.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                role="option"
                aria-selected={c.id === selectedId}
                onClick={() => onSelect(c.id)}
                className={cn(
                  "w-full cursor-pointer rounded-lg px-3 py-2 text-left transition-colors hover:bg-accent",
                  c.id === selectedId &&
                    "bg-red-50 ring-1 ring-red-200 dark:bg-red-950/40 dark:ring-red-900/60",
                )}
              >
                <span className="block truncate text-sm font-medium">{c.name}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {detail(c)}
                  {c.lastOrder && ` · đơn cuối ${formatDay(c.lastOrder)}`}
                </span>
              </button>
            </li>
          ))}
          {shown.length === 0 && (
            <li className="px-3 py-6 text-center text-sm text-muted-foreground">
              Không tìm thấy ai.
            </li>
          )}
        </ul>
      )}
    </Card>
  );
}
