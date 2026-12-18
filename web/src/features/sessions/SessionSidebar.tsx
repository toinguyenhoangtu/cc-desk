import { forwardRef, useEffect, useMemo, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from "react";
import { Bell, CheckCircle2, ChevronRight, ChevronsLeft, ChevronsRight, CircleAlert, CircleHelp, Eye, LayoutDashboard, ListChecks, LoaderCircle, PanelLeftClose, Plus, Search, Settings, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { Avatar, NavGroup, NavItem } from "@/components/crm";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CFG, getJSON } from "@/lib/api";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/useMediaQuery";
import { navigate, useHashRoute, type BoardStatus } from "@/lib/route";
import { basename, cn } from "@/lib/utils";
import { readJSON, useApp, writeJSON } from "@/store/app";
import type { SessionSummary } from "@/types/api";
import { groupByProject, projectName, recentProjects, type ProjectGroup, type SessionStatus } from "./projects";
import { useSessionStatuses } from "./runStatus";
import { ProjectAvatar, SessionRow, StatusDot } from "./SessionRow";
import { renameSession, trashSession } from "./sessionActions";
import { AutoSessionsToggle, SidebarFooter } from "./SidebarFooter";
import { countByStatus } from "./statusCounts";
import { focusSessionSearch } from "./focusSearch";

const GROUPS_KEY = "ccdesk.v2.projectGroups"; // cwd → true (mở) / false (thu) do anh bấm
const PROJECTS_OPEN_KEY = "ccdesk.v2.projectsOpen"; // mục "Dự án" ở sidebar: mặc định thu gọn, nhớ lựa chọn của anh
const OPEN_BY_DEFAULT = 5; // 5 dự án dùng gần nhất mở sẵn, còn lại thu gọn
const ROWS_PER_GROUP = 5;
const STATUS_RANK: SessionStatus[] = ["ask", "run", "error"];

const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
const label = "px-2 pb-1 pt-2 text-caption font-semibold uppercase tracking-wide text-ph-text-secondary";

/** Bắt đầu phiên mới ở một thư mục, không qua hộp chọn thư mục. */
function startIn(cwd: string) {
  useApp.getState().newSession(cwd);
  requestAnimationFrame(() => document.querySelector<HTMLTextAreaElement>('[aria-label="Nhập yêu cầu"]')?.focus());
}

function RecentProjects({ cwds }: { cwds: string[] }) {
  if (!cwds.length) return null;
  return (
    <div className="px-2 pb-1" data-testid="recent-projects">
      <div className="pb-1.5 text-micro font-semibold uppercase tracking-wider text-ph-text-secondary">Dự án gần đây</div>
      <div className="grid grid-cols-2 gap-1.5">
        {cwds.map((cwd) => (
          <button
            key={cwd}
            type="button"
            data-project-chip={cwd}
            aria-label={`Phiên mới trong ${projectName(cwd)}`}
            title={`Phiên mới trong ${cwd}`}
            onClick={() => startIn(cwd)}
            className="flex min-w-0 items-center gap-1.5 rounded-lg border bg-ph-surface-base py-0.5 pl-0.5 pr-2.5 text-body3 font-medium text-foreground transition-colors hover:border-ph-border-strong hover:bg-ph-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <ProjectAvatar cwd={cwd} small />
            <span className="truncate">{projectName(cwd)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

interface RailBtnProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon: ReactNode;
  label: string;
  selected?: boolean;
  /** Số đếm nhỏ ở góc (0 / undefined thì ẩn) */
  count?: number;
  tone?: "default" | "red" | "amber";
  /** Chấm trạng thái ở góc dưới (dự án đang chạy / chờ duyệt / lỗi) */
  status?: SessionStatus;
  tip?: string;
  /** Không bọc Tooltip (khi nút là trigger của menu) */
  bare?: boolean;
}

/** Nút icon của sidebar dạng rail: aria-label = nhãn của mục tương ứng ở dạng mở đủ; tooltip bên phải. */
const RailBtn = forwardRef<HTMLButtonElement, RailBtnProps>(function RailBtn(
  { icon, label, selected, count, tone = "default", status, tip, bare, className, ...props },
  ref,
) {
  const btn = (
    <button
      type="button"
      ref={ref}
      aria-label={label}
      aria-current={selected ? "page" : undefined}
      title={bare ? (tip ?? label) : undefined}
      className={cn(
        "relative flex size-control-md shrink-0 items-center justify-center rounded-lg text-ph-text-secondary transition-colors hover:bg-ph-text-primary/[0.04] hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4",
        selected && "bg-ph-text-primary/[0.07] text-foreground",
        className,
      )}
      {...props}
    >
      {icon}
      {count != null && count > 0 && (
        <span
          className={cn(
            "absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-micro font-semibold tabular-nums",
            tone === "red" ? "bg-ph-status-danger-solid text-white" : tone === "amber" ? "bg-ph-status-warning-solid text-white" : "bg-ph-surface-sunken text-ph-text-secondary ring-1 ring-ph-border-default",
          )}
          aria-hidden
        >
          {count > 99 ? "99+" : count}
        </span>
      )}
      {status && (
        <span className="absolute -bottom-0.5 -right-0.5 rounded-full bg-ph-surface-base p-px">
          <StatusDot status={status} />
        </span>
      )}
    </button>
  );
  if (bare) return btn;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{btn}</TooltipTrigger>
      <TooltipContent side="right">{tip ?? label}</TooltipContent>
    </Tooltip>
  );
});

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
      <div className="group/proj flex items-center gap-0.5 rounded-lg pr-1 hover:bg-ph-text-primary/[0.04]">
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
              className="rounded-md px-2 py-1 text-left text-caption2 font-medium text-ph-text-link hover:bg-ph-text-primary/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
  const mode = useApp((s) => s.sidebarMode);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const rail = desktop && mode === "rail";
  const drawer = useApp((s) => s.drawerOpen);
  const { openSession, setSearchHits, setPickerOpen, setDrawerOpen, setViewer, setSidebarMode } = useApp.getState();
  const statuses = useSessionStatuses();
  const route = useHashRoute();
  const viewerOpen = useApp((s) => s.viewer.open);
  const agent = useApp((s) => s.agentModels);
  const [navOpen, setNavOpen] = useState({ overview: true, projects: readJSON<boolean>(PROJECTS_OPEN_KEY, false), tools: true, sessions: true });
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

  const counts = useMemo(() => countByStatus(sessions, statuses, showBg), [sessions, statuses, showBg]);
  const model = agent?.default_model || (agent ? "theo claude" : "");
  const toggleNav = (k: keyof typeof navOpen) =>
    setNavOpen((o) => {
      const v = !o[k];
      if (k === "projects") writeJSON(PROJECTS_OPEN_KEY, v);
      return { ...o, [k]: v };
    });
  const go = (r: Parameters<typeof navigate>[0]) => {
    navigate(r);
    setDrawerOpen(false);
  };
  // Dashboard và Board là một trang: "Tổng quan" = trang không lọc trạng thái, "Phiên" = tab Danh sách, mục con = lọc theo cột
  const onPage = route.name === "dashboard";
  const statusNav = (status: BoardStatus) => onPage && route.status === status;
  const overviewNav = onPage && !route.status && route.view !== "list";
  const sessionsNav = onPage && !route.status && route.view === "list";
  const openFirstPending = () => {
    const sid = Object.keys(statuses).find((id) => statuses[id] === "ask");
    if (!sid) return toast.info("Không có yêu cầu quyền nào đang chờ");
    setDrawerOpen(false);
    void openSession(sid).catch((e: Error) => toast.error(e.message));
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

  const settingsMenu = (
  <DropdownMenuContent side="right" align="end" className="w-64">
                  <DropdownMenuLabel className="text-caption2 font-normal text-ph-text-secondary">
                    Model mặc định: <span className="font-medium text-foreground">{model || "—"}</span>
                  </DropdownMenuLabel>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <a href="/legacy" title="Mở giao diện cũ, chọn ⋯ → ⚙ Cài đặt AI">
                      <Settings /> Cài đặt AI, tài khoản, thông báo…
                    </a>
                  </DropdownMenuItem>
                </DropdownMenuContent>
  );
  const railGroups = useMemo(() => groups.slice(0, 8), [groups]);
  const collapse = () => (drawer ? setDrawerOpen(false) : setSidebarMode("rail"));
  return (
    <aside
      className={cn(
        "w-sidebar shrink-0 flex-col border-r bg-gradient-to-b from-ph-surface-sidebar-start to-ph-surface-sidebar-end",
        mode === "hidden" ? "hidden" : "hidden lg:flex",
        mode === "rail" && "lg:w-rail",
        drawer && "max-lg:fixed max-lg:inset-y-0 max-lg:left-0 max-lg:z-40 max-lg:flex max-lg:w-80 max-lg:shadow-xl",
      )}
      {...(drawer
        ? {
            role: "dialog",
            "aria-label": "Lịch sử phiên",
            onKeyDown: (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false),
          }
        : {})}
      data-sidebar-mode={rail ? "rail" : "open"}
    >
      {rail ? (
        <>
          <div className="flex h-header shrink-0 items-center justify-center border-b">
            <RailBtn
              icon={<ChevronsRight />}
              label="Mở rộng thanh bên"
              tip={`Mở rộng thanh bên (${IS_MAC ? "⌘" : "Ctrl+"}B)`}
              onClick={() => setSidebarMode("open")}
            />
          </div>
          <ScrollArea className="min-h-0 flex-1">
            <div className="flex flex-col items-center gap-1 px-2 py-3" data-testid="sidebar-rail">
              <RailBtn icon={<Plus />} label="Phiên mới" onClick={() => setPickerOpen(true)} />
              <RailBtn icon={<Search />} label="Tìm phiên" tip={`Tìm phiên (${IS_MAC ? "⌘" : "Ctrl+"}K)`} onClick={focusSessionSearch} />
              <div className="my-1 h-px w-6 bg-ph-border-default" aria-hidden />
              <RailBtn icon={<LayoutDashboard />} label="Tổng quan" selected={overviewNav} onClick={() => go({ name: "dashboard" })} />
              <RailBtn icon={<ListChecks />} label="Phiên" selected={sessionsNav} onClick={() => go({ name: "dashboard", view: "list" })} />
              <RailBtn icon={<LoaderCircle />} label="Đang chạy" count={counts.run} selected={statusNav("run")} onClick={() => go({ name: "dashboard", status: "run" })} />
              <RailBtn icon={<ShieldAlert />} label="Chờ duyệt" count={counts.ask} tone="amber" selected={statusNav("ask")} onClick={() => go({ name: "dashboard", status: "ask" })} />
              <RailBtn icon={<CheckCircle2 />} label="Xong" count={counts.done} selected={statusNav("done")} onClick={() => go({ name: "dashboard", status: "done" })} />
              <RailBtn icon={<CircleAlert />} label="Lỗi" count={counts.error} tone="red" selected={statusNav("error")} onClick={() => go({ name: "dashboard", status: "error" })} />
              {railGroups.length > 0 && <div className="my-1 h-px w-6 bg-ph-border-default" aria-hidden />}
              {railGroups.map((g) => {
                const st = STATUS_RANK.find((x) => g.items.some((it) => statuses[it.id] === x));
                const name = projectName(g.cwd);
                return (
                  <RailBtn
                    key={g.cwd}
                    icon={<ProjectAvatar cwd={g.cwd} />}
                    label={`Mở phiên gần nhất của ${name}`}
                    tip={`${name} · ${g.items.length} phiên`}
                    status={st}
                    data-project={g.cwd}
                    onClick={() => g.items[0] && open(g.items[0].id)}
                  />
                );
              })}
            </div>
          </ScrollArea>
          <div className="flex flex-col items-center gap-1 px-2 py-3">
            <RailBtn
              icon={<Eye />}
              label="Xem file"
              selected={viewerOpen}
              aria-pressed={viewerOpen}
              onClick={() => setViewer({ open: !viewerOpen })}
            />
            <RailBtn
              icon={<Bell />}
              label="Thông báo"
              count={counts.ask}
              tone="red"
              tip="Phiên đang chờ anh cho phép; bấm để mở phiên đầu tiên"
              onClick={openFirstPending}
            />
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <RailBtn bare icon={<Settings />} label="Cài đặt" />
              </DropdownMenuTrigger>
              {settingsMenu}
            </DropdownMenu>
            <RailBtn icon={<CircleHelp />} label="Hướng dẫn" onClick={() => useApp.getState().setGuideOpen(true)} />
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="mt-1 flex" data-testid="user-block" tabIndex={0}>
                  <Avatar name={basename(CFG.home) || "Bạn"} colorClass="bg-ph-text-primary" size="lg" />
                </span>
              </TooltipTrigger>
              <TooltipContent side="right">{basename(CFG.home) || "Bạn"} · Máy này</TooltipContent>
            </Tooltip>
          </div>
        </>
      ) : (
      <>
      <div className="flex h-header shrink-0 items-center gap-2 border-b px-3">
        <a href="/" className="flex min-w-0 items-center gap-2 text-heading3 font-semibold text-foreground">
          <img src="/icon.svg" alt="" className="size-6" />
          <span className="truncate">CC Desk</span>
        </a>
        <span className="grow" />
        <Button
          variant="ghost"
          size="icon"
          className="size-control-sm text-ph-text-secondary"
          aria-label="Thu gọn thanh bên"
          title="Thu gọn thanh bên"
          onClick={collapse}
        >
          <ChevronsLeft />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          className="-ml-1 hidden size-control-sm text-ph-text-secondary lg:inline-flex"
          aria-label="Ẩn thanh bên"
          title={`Ẩn thanh bên hẳn (${IS_MAC ? "⌘" : "Ctrl+"}B: thu gọn / mở)`}
          onClick={() => setSidebarMode("hidden")}
        >
          <PanelLeftClose />
        </Button>
      </div>
      <div className="px-3 py-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ph-text-tertiary" />
          <Input
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Tìm phiên…"
            title="Tìm theo tiêu đề, thư mục hoặc nội dung hội thoại"
            className="h-control-md border-transparent bg-ph-surface-sunken pl-8 text-body3 shadow-none"
            aria-label="Tìm phiên"
          />
        </div>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className="flex flex-col gap-3 px-2 pb-3">
          {!f && (
            <NavGroup label="Tổng quan" open={navOpen.overview} onOpenChange={() => toggleNav("overview")}>
              <NavItem
                icon={<LayoutDashboard />}
                label="Tổng quan"
                selected={overviewNav}
                onClick={() => go({ name: "dashboard" })}
              />
              <NavItem
                icon={<ListChecks />}
                label="Phiên"
                selected={sessionsNav}
                expanded={navOpen.sessions}
                onToggle={() => toggleNav("sessions")}
                toggleLabel={navOpen.sessions ? "Thu gọn mục Phiên" : "Mở rộng mục Phiên"}
                onClick={() => go({ name: "dashboard", view: "list" })}
              />
              {navOpen.sessions &&
                (
                  [
                    ["run", "Đang chạy", counts.run, <LoaderCircle key="i" />],
                    ["ask", "Chờ duyệt", counts.ask, <ShieldAlert key="i" />],
                    ["done", "Xong", counts.done, <CheckCircle2 key="i" />],
                    ["error", "Lỗi", counts.error, <CircleAlert key="i" />],
                  ] as const
                ).map(([st, text, n, icon]) => (
                  <NavItem
                    key={st}
                    nested
                    icon={icon}
                    label={text}
                    count={n}
                    selected={statusNav(st)}
                    onClick={() => go({ name: "dashboard", status: st })}
                  />
                ))}
            </NavGroup>
          )}
          <NavGroup label="Dự án" count={list.length} open={f ? true : navOpen.projects} onOpenChange={() => toggleNav("projects")} data-testid="projects-section">
            {!f && (
              <Button variant="outline" size="sm" className="mx-2 mb-1 w-auto" onClick={() => setPickerOpen(true)}>
                <Plus /> Phiên mới
              </Button>
            )}
            {!f && <RecentProjects cwds={recent} />}
            <div className="flex flex-col gap-0.5">
              {f ? (
                <>
                  <div className={label}>Kết quả tìm</div>
                  {list.map((s) => row(s))}
                </>
              ) : (
                groups.map((g, i) => (
                  <ProjectGroupView
                    key={g.cwd}
                    g={g}
                    open={isOpen(g, i)}
                    onToggle={() => toggle(g, i)}
                    statuses={statuses}
                    currentId={current.sessionId}
                    row={row}
                  />
                ))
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
              {!f && <AutoSessionsToggle hidden={hidden} />}
            </div>
          </NavGroup>
          {!f && (
            <NavGroup label="Công cụ" open={navOpen.tools} onOpenChange={() => toggleNav("tools")}>
              <NavItem
                icon={<Eye />}
                label="Xem file"
                selected={viewerOpen}
                aria-pressed={viewerOpen}
                onClick={() => {
                  setViewer({ open: !viewerOpen });
                  setDrawerOpen(false);
                }}
              />
              <NavItem
                icon={<Bell />}
                label="Thông báo"
                count={counts.ask}
                badge="red"
                title="Phiên đang chờ anh cho phép; bấm để mở phiên đầu tiên"
                onClick={openFirstPending}
              />
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <NavItem icon={<Settings />} label="Cài đặt" title="Cài đặt" />
                </DropdownMenuTrigger>
                {settingsMenu}
              </DropdownMenu>
            </NavGroup>
          )}
        </div>
      </ScrollArea>
      <SidebarFooter />
      </>
      )}
    </aside>
  );
}
