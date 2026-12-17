import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { Bot, FolderOpen, Plus, Search } from "lucide-react";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getJSON } from "@/lib/api";
import { KIND_LABEL, basename, cleanTitle, cn, dayGroup, relTime } from "@/lib/utils";
import { useApp } from "@/store/app";
import type { SessionSummary } from "@/types/api";

function Highlight({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-ph-status-warning-subtle px-0.5 text-foreground">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function SessionRow({ s, q, active, onOpen }: { s: SessionSummary; q: string; active: boolean; onOpen: () => void }) {
  const title = cleanTitle(s.title) || s.id;
  return (
    <button
      type="button"
      onClick={onOpen}
      title={title}
      data-session-id={s.id}
      data-cwd={s.cwd}
      aria-current={active || undefined}
      className={cn(
        "flex w-full flex-col gap-0.5 rounded-lg border-l-[3px] border-transparent px-3 py-2.5 text-left transition-colors hover:bg-ph-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active && "border-ph-action-primary bg-accent hover:bg-accent",
      )}
    >
      <span className={cn("truncate text-body2 font-medium", active ? "text-ph-text-brand" : "text-foreground")}>{title}</span>
      {s.snippet && (
        <span className="line-clamp-2 text-caption2 text-ph-text-secondary">
          <Highlight text={s.snippet} q={q} />
        </span>
      )}
      <span className="flex min-w-0 items-center gap-1.5 text-caption2 text-ph-text-secondary">
        <FolderOpen className="size-3.5 shrink-0 text-ph-text-tertiary" />
        <span className="truncate" title={s.cwd}>
          {basename(s.cwd) || "—"}
        </span>
        {s.kind && (
          <Badge variant="warning" className="shrink-0">
            {KIND_LABEL[s.kind] ?? s.kind}
          </Badge>
        )}
        <span className="shrink-0 text-ph-text-tertiary" aria-hidden>
          ·
        </span>
        <span className="shrink-0">
          {s.hits ? `${s.hits} chỗ · ` : ""}
          {relTime(s.mtime * 1000)}
        </span>
      </span>
    </button>
  );
}
/** Giữ thứ tự (mới nhất trước), cắt thành nhóm theo ngày. */
function groupByDay(list: SessionSummary[]) {
  const out: { label: string; items: SessionSummary[] }[] = [];
  for (const s of list) {
    const label = dayGroup(s.mtime * 1000);
    if (out.at(-1)?.label === label) out.at(-1)!.items.push(s);
    else out.push({ label, items: [s] });
  }
  return out;
}
export function SessionSidebar() {
  const sessions = useApp((s) => s.sessions);
  const loaded = useApp((s) => s.sessionsLoaded);
  const current = useApp((s) => s.current);
  const showBg = useApp((s) => s.showBg);
  const searchHits = useApp((s) => s.searchHits);
  const collapsed = useApp((s) => s.sidebarCollapsed);
  const drawer = useApp((s) => s.drawerOpen);
  const { openSession, setShowBg, setSearchHits, setPickerOpen, setDrawerOpen } = useApp.getState();
  const [filter, setFilter] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const f = filter.trim().toLowerCase();

  // tìm trong nội dung hội thoại khi gõ ≥ 2 ký tự (debounce 350 ms)
  useEffect(() => {
    clearTimeout(timer.current);
    if (f.length < 2) return;
    timer.current = setTimeout(async () => {
      try {
        const hits = await getJSON<SessionSummary[]>(`/api/search?q=${encodeURIComponent(f)}`);
        setSearchHits(f, hits);
      } catch (e) {
        toast.error((e as Error).message);
      }
    }, 350);
    return () => clearTimeout(timer.current);
  }, [f, setSearchHits]);

  const { list, extra, hidden } = useMemo(() => {
    const visible = (s: SessionSummary) => showBg || !s.kind || s.id === current.sessionId;
    const hidden = !f && !showBg ? sessions.filter((s) => s.kind && s.id !== current.sessionId).length : 0;
    const list = sessions.filter((s) =>
      f ? s.title.toLowerCase().includes(f) || s.cwd.toLowerCase().includes(f) : visible(s),
    );
    const byId = f && searchHits.q === f ? new Map(searchHits.hits.map((h) => [h.id, h])) : new Map();
    const seen = new Set(list.map((s) => s.id));
    const extra = f && searchHits.q === f ? searchHits.hits.filter((s) => !seen.has(s.id)) : [];
    return { list: list.map((s) => byId.get(s.id) || s), extra, hidden };
  }, [sessions, f, showBg, current.sessionId, searchHits]);

  const open = (id: string) => openSession(id).catch((e: Error) => toast.error(e.message));
  const searching = f.length >= 2 && searchHits.q !== f;

  const groups = useMemo(() => (f ? [] : groupByDay(list)), [f, list]);
  const row = (s: SessionSummary, key = s.id) => (
    <SessionRow key={key} s={s} q={f} active={s.id === current.sessionId} onOpen={() => open(s.id)} />
  );
  const groupLabel = "px-3 pb-1 pt-3 text-caption font-semibold uppercase tracking-wide text-ph-text-secondary";
  return (
    <aside
      className={cn(
        "w-64 shrink-0 flex-col border-r bg-ph-surface-base",
        collapsed ? "hidden" : "hidden lg:flex",
        drawer && "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:flex max-lg:w-80 max-lg:shadow-xl",
      )}
      {...(drawer
        ? {
            role: "dialog",
            "aria-label": "Lịch sử phiên",
            onKeyDown: (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false),
          }
        : {})}
    >
      <div className="flex flex-col gap-2 p-3">
        <Button onClick={() => setPickerOpen(true)} className="w-full">
          <Plus /> Phiên mới
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ph-text-tertiary" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Tìm phiên…"
            title="Tìm theo tiêu đề, thư mục hoặc nội dung hội thoại"
            className="h-9 rounded-full pl-9"
            aria-label="Tìm phiên"
          />
        </div>
      </div>
      <div className="px-4 pb-1 text-label2 font-semibold text-ph-text-secondary">{f ? "Kết quả tìm" : "Lịch sử"}</div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-0.5 px-2 pb-3">
          {f
            ? list.map((s) => row(s))
            : groups.map((g) => (
                <div key={g.label} className="flex flex-col gap-0.5">
                  <div className={groupLabel}>{g.label}</div>
                  {g.items.map((s) => row(s))}
                </div>
              ))}
          {extra.length > 0 && (
            <>
              <div className={groupLabel}>Khớp trong nội dung</div>
              {extra.map((s) => row(s, `h-${s.id}`))}
            </>
          )}
          {searching && <div className="px-3 py-2 text-body2 text-ph-text-secondary">Đang tìm trong nội dung…</div>}
          {f && !searching && !list.length && !extra.length && (
            <div className="px-3 py-4 text-body2 text-ph-text-secondary">Không tìm thấy “{filter.trim()}”</div>
          )}
          {!f && loaded && !list.length && (
            <div className="px-3 py-4 text-body2 text-ph-text-secondary">
              {hidden > 0
                ? `Chưa có phiên nào của anh (${hidden} phiên tự động đang ẩn). Bấm “Phiên mới” để bắt đầu.`
                : "Chưa có phiên nào. Bấm “Phiên mới” để bắt đầu."}
            </div>
          )}
        </div>
      </ScrollArea>
      {(hidden > 0 || showBg) && (
        <div className="border-t p-2">
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                className="w-full justify-start text-ph-text-secondary"
                onClick={() => setShowBg(!showBg)}
              >
                <Bot />
                {showBg ? "Ẩn phiên tự động" : `Hiện ${hidden} phiên tự động`}
              </Button>
            </TooltipTrigger>
            <TooltipContent side="top">
              Phiên do bộ đánh giá (eval), nhân viên Kiro hoặc script kiểm thử E2E tạo ra
            </TooltipContent>
          </Tooltip>
        </div>
      )}
    </aside>
  );
}
