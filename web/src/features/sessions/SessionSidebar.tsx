import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, FolderOpen, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { getJSON } from "@/lib/api";
import { basename, cleanTitle, cn, relTime } from "@/lib/utils";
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
  return (
    <button
      type="button"
      onClick={onOpen}
      title={s.cwd}
      data-session-id={s.id}
      className={cn(
        "flex w-full flex-col gap-1 rounded-lg px-3 py-2 text-left transition-colors hover:bg-ph-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active && "bg-accent hover:bg-accent",
      )}
    >
      <span className={cn("line-clamp-2 text-body2 font-medium", active ? "text-ph-text-brand" : "text-foreground")}>
        {cleanTitle(s.title) || s.id}
      </span>
      {s.snippet && (
        <span className="line-clamp-2 text-caption text-ph-text-secondary">
          <Highlight text={s.snippet} q={q} />
        </span>
      )}
      <span className="flex items-center gap-1.5 text-caption text-ph-text-tertiary">
        <Badge variant="muted" className="max-w-[9rem] truncate">
          <FolderOpen className="size-3 shrink-0" />
          <span className="truncate">{basename(s.cwd) || "—"}</span>
        </Badge>
        {s.kind && <Badge variant="warning">{s.kind === "eval" ? "eval" : "Kiro"}</Badge>}
        <span className="grow" />
        <span className="shrink-0">
          {s.hits ? `${s.hits} chỗ · ` : ""}
          {relTime(s.mtime * 1000)}
        </span>
      </span>
    </button>
  );
}

export function SessionSidebar() {
  const sessions = useApp((s) => s.sessions);
  const loaded = useApp((s) => s.sessionsLoaded);
  const current = useApp((s) => s.current);
  const showBg = useApp((s) => s.showBg);
  const searchHits = useApp((s) => s.searchHits);
  const { openSession, setShowBg, setSearchHits, setPickerOpen } = useApp.getState();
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

  return (
    <aside className="flex w-72 shrink-0 flex-col border-r bg-ph-surface-base">
      <div className="flex flex-col gap-2 p-3">
        <Button onClick={() => setPickerOpen(true)} className="w-full">
          <Plus /> Phiên mới
        </Button>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ph-text-tertiary" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Tìm phiên theo tiêu đề / thư mục…"
            className="h-9 rounded-full pl-9"
            aria-label="Tìm phiên"
          />
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-0.5 px-2 pb-3">
          {list.map((s) => (
            <SessionRow key={s.id} s={s} q={f} active={s.id === current.sessionId} onOpen={() => open(s.id)} />
          ))}
          {extra.length > 0 && (
            <>
              <div className="px-3 pb-1 pt-3 text-caption font-semibold text-ph-text-tertiary">Khớp trong nội dung</div>
              {extra.map((s) => (
                <SessionRow key={`h-${s.id}`} s={s} q={f} active={s.id === current.sessionId} onOpen={() => open(s.id)} />
              ))}
            </>
          )}
          {searching && <div className="px-3 py-2 text-caption text-ph-text-tertiary">Đang tìm trong nội dung…</div>}
          {f && !searching && !list.length && !extra.length && (
            <div className="px-3 py-4 text-body2 text-ph-text-tertiary">Không tìm thấy “{filter.trim()}”</div>
          )}
          {!f && loaded && !list.length && (
            <div className="px-3 py-4 text-body2 text-ph-text-tertiary">Chưa có phiên nào</div>
          )}
        </div>
      </ScrollArea>
      <div className="border-t p-2">
        <Button variant="ghost" size="sm" className="w-full justify-start text-ph-text-secondary" onClick={() => setShowBg(!showBg)}>
          <Bot />
          {showBg ? "Ẩn phiên eval / Kiro" : "Hiện phiên eval / Kiro"}
          {hidden > 0 && <Badge variant="muted" className="ml-auto">{hidden}</Badge>}
        </Button>
      </div>
    </aside>
  );
}
