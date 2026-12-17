import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronRight, Plus, Search } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getJSON } from "@/lib/api";
import { cn } from "@/lib/utils";
import { readJSON, useApp, writeJSON } from "@/store/app";
import type { SessionSummary } from "@/types/api";
import { groupByProject, projectName, recentProjects, type ProjectGroup, type SessionStatus } from "./projects";
import { useSessionStatuses } from "./runStatus";
import { ProjectAvatar, SessionRow, StatusDot } from "./SessionRow";
import { renameSession, trashSession } from "./sessionActions";
import { SidebarFooter } from "./SidebarFooter";

const GROUPS_KEY = "ccdesk.v2.projectGroups"; // cwd → true (mở) / false (thu) do anh bấm
const OPEN_BY_DEFAULT = 5; // 5 dự án dùng gần nhất mở sẵn, còn lại thu gọn
const ROWS_PER_GROUP = 5;
const STATUS_RANK: SessionStatus[] = ["ask", "run", "error"];

const label = "px-3 pb-1 pt-3 text-caption font-semibold uppercase tracking-wide text-ph-text-secondary";

/** Bắt đầu phiên mới ở một thư mục, không qua hộp chọn thư mục. */
function startIn(cwd: string) {
  useApp.getState().newSession(cwd);
  requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('[aria-label="Nhập yêu cầu"]')?.focus());
}

function RecentProjects({ cwds }: { cwds: string[] }) {
  if (!cwds.length) return null;
  return (
    <div className="px-3 pb-1" data-testid="recent-projects">
      <div className="pb-1.5 text-caption font-semibold uppercase tracking-wide text-ph-text-secondary">Dự án gần đây</div>
      <div className="grid grid-cols-2 gap-1.5">
        {cwds.map((cwd) => (
          <button
            key={cwd}
            type="button"
            data-project-chip={cwd}
            aria-label={`Phiên mới trong ${projectName(cwd)}`}
            title={`Phiên mới trong ${cwd}`}
            onClick={() => startIn(cwd)}
            className="flex min-w-0 items-center gap-1.5 rounded-full border bg-ph-surface-base py-0.5 pl-0.5 pr-2.5 text-caption2 font-medium text-foreground transition-colors hover:border-ph-border-strong hover:bg-ph-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ProjectAvatar cwd={cwd} small />
            <span className="truncate">{projectName(cwd)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

interface GroupProps {
  g: ProjectGroup;
  open: boolean;
  onToggle: () => void;
  statuses: Record<string, SessionStatus>;
  currentId: string | null;
  row: (s: SessionSummary) => ReactNode;
}

function ProjectGroupView({ g, open, onToggle, statuses, currentId, row }: GroupProps) {
  const [all, setAll] = useState(false);
  const name = projectName(g.cwd);
  const groupStatus = STATUS_RANK.find((st) => g.items.some((s) => statuses[s.id] === st));
  // thu gọn: vẫn hiện phiên đang mở và phiên đang chạy / chờ quyền
  const shown = open
    ? all
      ? g.items
      : g.items.slice(0, ROWS_PER_GROUP)
    : g.items.filter((s) => s.id === currentId || statuses[s.id] === "run" || statuses[s.id] === "ask");
  const more = open ? g.items.length - ROWS_PER_GROUP : 0;
  const listId = `proj-${encodeURIComponent(g.cwd || "none")}`;
  return (
    <div className="flex flex-col" data-project={g.cwd}>
      <div className="group/proj flex items-center gap-0.5 rounded-lg pr-1 hover:bg-ph-surface-sunken">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={listId}
          onClick={onToggle}
          title={g.cwd || "Phiên không ghi thư mục"}
          className="flex min-w-0 flex-1 items-center gap-2 rounded-lg py-1.5 pl-1 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          <ChevronRight
            className={cn("size-4 shrink-0 text-ph-text-tertiary transition-transform", open && "rotate-90")}
            aria-hidden
          />
          <ProjectAvatar cwd={g.cwd} />
          <span className="truncate text-label2 font-semibold text-foreground">{name}</span>
          {!open && groupStatus && <StatusDot status={groupStatus} />}
          <span className="ml-auto shrink-0 pl-1 text-caption2 text-ph-text-secondary" aria-label={`${g.items.length} phiên`}>
            {g.items.length}
          </span>
        </button>
        {g.cwd && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="size-7 shrink-0 text-ph-text-secondary hover:bg-ph-surface-base hover:text-ph-text-brand"
                aria-label={`Phiên mới trong ${name}`}
                onClick={() => startIn(g.cwd)}
              >
                <Plus />
              </Button>
            </TooltipTrigger>
            <TooltipContent side="right">Phiên mới trong {g.cwd}</TooltipContent>
          </Tooltip>
        )}
      </div>
      {shown.length > 0 && (
        <div id={listId} className="ml-[1.375rem] flex flex-col gap-0.5 border-l border-ph-border-default py-0.5 pl-1.5">
          {shown.map((s) => row(s))}
          {more > 0 && (
            <button
              type="button"
              onClick={() => setAll(!all)}
              className="rounded-md px-2 py-1 text-left text-caption2 font-medium text-ph-text-link hover:bg-ph-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              {all ? "Thu gọn" : `Xem thêm ${more} phiên`}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function SessionSidebar() {
  const sessions = useApp((s) => s.sessions);
  const loaded = useApp((s) => s.sessionsLoaded);
  const current = useApp((s) => s.current);
  const showBg = useApp((s) => s.showBg);
  const searchHits = useApp((s) => s.searchHits);
  const collapsed = useApp((s) => s.sidebarCollapsed);
  const drawer = useApp((s) => s.drawerOpen);
  const { openSession, setSearchHits, setPickerOpen, setDrawerOpen, setViewer } = useApp.getState();
  const statuses = useSessionStatuses();
  const [filter, setFilter] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [openMap, setOpenMap] = useState<Record<string, boolean>>(() => readJSON(GROUPS_KEY, {}));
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

  const groups = useMemo(() => (f ? [] : groupByProject(list)), [f, list]);
  const recent = useMemo(() => recentProjects(sessions), [sessions]);
  const searching = f.length >= 2 && searchHits.q !== f;

  const isOpen = (g: ProjectGroup, i: number) => openMap[g.cwd] ?? i < OPEN_BY_DEFAULT;
  const toggle = (g: ProjectGroup, i: number) => {
    const next = { ...openMap, [g.cwd]: !isOpen(g, i) };
    setOpenMap(next);
    writeJSON(GROUPS_KEY, next);
  };

  const open = (id: string) => openSession(id).catch((e: Error) => toast.error(e.message));
  const row = (s: SessionSummary, key = s.id) => (
    <SessionRow
      key={key}
      s={s}
      q={f}
      search={!!f}
      active={s.id === current.sessionId}
      status={statuses[s.id]}
      editing={editing === s.id}
      onOpen={() => open(s.id)}
      onStartRename={() => setEditing(s.id)}
      onRename={(t) => {
        setEditing(null);
        if (t !== null) void renameSession(s, t);
      }}
      onOpenFolder={() => {
        setViewer({ open: true, dir: s.cwd, tab: "tree", file: null });
        setDrawerOpen(false);
      }}
      onDelete={() => {
        const st = statuses[s.id];
        if (st === "run" || st === "ask") toast.warning("Phiên đang chạy, đợi chạy xong rồi xoá");
        else void trashSession(s);
      }}
    />
  );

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
      {!f && <RecentProjects cwds={recent} />}
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-0.5 px-2 pb-3">
          {f ? (
            <>
              <div className={label}>Kết quả tìm</div>
              {list.map((s) => row(s))}
            </>
          ) : (
            groups.length > 0 && (
              <>
                <div className={label}>Phiên theo dự án</div>
                {groups.map((g, i) => (
                  <ProjectGroupView
                    key={g.cwd}
                    g={g}
                    open={isOpen(g, i)}
                    onToggle={() => toggle(g, i)}
                    statuses={statuses}
                    currentId={current.sessionId}
                    row={row}
                  />
                ))}
              </>
            )
          )}
          {extra.length > 0 && (
            <>
              <div className={label}>Khớp trong nội dung</div>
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
      <SidebarFooter hidden={hidden} />
    </aside>
  );
}
