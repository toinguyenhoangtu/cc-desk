import { useEffect, useMemo, useRef, useState } from "react";
import { Bot, CalendarDays, Check, CheckCircle2, CircleAlert, Flag, ListFilter, Link2, LoaderCircle, MoreVertical, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CRM_STATUS_LABEL, CRM_STATUS_STYLE, KanbanCard, KanbanColumn, SegmentedTabs, StatusChip } from "@/components/crm";
import { ProjectAvatar } from "@/features/sessions/SessionRow";
import { projectColor, projectName } from "@/features/sessions/projects";
import { useRunStatus, useSessionStatuses } from "@/features/sessions/runStatus";
import { navigate, type BoardStatus, type BoardView, type Route } from "@/lib/route";
import { cleanTitle, cn, relTime } from "@/lib/utils";
import { useApp } from "@/store/app";
import { BOARD_ORDER, buildColumns, type BoardColumn, type BoardItem } from "./boardData";
const ICON: Record<BoardStatus, typeof Bot> = { run: LoaderCircle, ask: ShieldAlert, done: CheckCircle2, error: CircleAlert };
const EMPTY: Record<BoardStatus, string> = {
  run: "Không có phiên nào đang chạy.",
  ask: "Không có phiên nào chờ anh duyệt.",
  done: "Chưa có phiên nào.",
  error: "Không có phiên nào bị lỗi.",
};
function useOpen() {
  return (id: string) => {
    void useApp.getState().openSession(id);
    navigate({ name: "chat" });
  };
}
/** "kr/claude-haiku-4.5" → "claude-haiku-4.5" */
const shortModel = (m: string) => m.slice(m.lastIndexOf("/") + 1);
const fmtDate = (sec: number) =>
  new Date(sec * 1000).toLocaleString("vi-VN", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });
/** Cờ trạng thái (thay cờ ưu tiên của mẫu: phiên không có dữ liệu ưu tiên). */
function StatusFlag({ status }: { status: BoardStatus }) {
  return (
    <span className="inline-flex shrink-0 items-center gap-1 text-caption2 font-medium text-foreground" data-testid="card-status">
      <Flag className={cn("size-3.5 fill-current", CRM_STATUS_STYLE[status].text)} aria-hidden />
      {CRM_STATUS_LABEL[status]}
    </span>
  );
}
function Card({ it, onOpen }: { it: BoardItem; onOpen: (id: string) => void }) {
  const s = it.session;
  const title = cleanTitle(s.title) || s.id;
  return (
    <KanbanCard onClick={() => onOpen(s.id)} aria-label={title} data-session-id={s.id} data-status={it.status}>
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex min-w-0 items-center gap-1 rounded-md bg-ph-surface-sunken px-1.5 py-0.5 font-mono text-caption2 text-ph-text-secondary" title={`Mã phiên ${s.id}`}>
          <Link2 className="size-3 shrink-0" aria-hidden />
          <span className="truncate">{s.id.slice(0, 6)}</span>
        </span>
        <StatusFlag status={it.status} />
      </div>
      <span className="line-clamp-2 text-body2 font-semibold text-foreground">{title}</span>
      <span className="flex min-w-0 items-center gap-1.5 text-body3 text-ph-text-secondary" title={s.cwd}>
        <ProjectAvatar cwd={s.cwd} small />
        <span className="truncate">{projectName(s.cwd)}</span>
      </span>
      <span className="inline-flex max-w-full items-center gap-1 self-start rounded-md bg-ph-surface-sunken px-1.5 py-0.5 text-caption2 text-ph-text-secondary">
        <CalendarDays className="size-3 shrink-0" aria-hidden />
        <span className="truncate">Cập nhật: {fmtDate(s.mtime)}</span>
      </span>
      <div className="flex items-center gap-2 border-t pt-2 text-caption2 text-ph-text-secondary">
        {it.model && <span className="min-w-0 truncate" title={it.model}>{shortModel(it.model)}</span>}
        <span className="ml-auto shrink-0">{relTime(s.mtime * 1000)}</span>
      </div>
    </KanbanCard>
  );
}
function ColumnMenu() {
  const showBg = useApp((s) => s.showBg);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon" className="size-6" aria-label="Tuỳ chọn cột">
          <MoreVertical />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => useApp.getState().setShowBg(!showBg)}>
          <Bot />
          {showBg ? "Ẩn phiên tự động" : "Hiện phiên tự động"}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
function BoardColumnView({ col, highlight, onOpen, onExpand }: { col: BoardColumn; highlight: boolean; onOpen: (id: string) => void; onExpand: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (highlight) ref.current?.scrollIntoView?.({ block: "nearest", inline: "center", behavior: "smooth" });
  }, [highlight]);
  const Icon = ICON[col.status];
  const hidden = col.total - col.items.length;
  return (
    <div ref={ref} className={cn("flex min-w-[12.5rem] flex-1 basis-0 rounded-lg", highlight && "ring-2 ring-ring ring-offset-4")} data-board-column={col.status}>
      <KanbanColumn
        title={CRM_STATUS_LABEL[col.status]}
        count={col.total}
        status={col.status}
        icon={<Icon />}
        menu={<ColumnMenu />}
        className="w-full"
        footer={
          hidden > 0 ? (
            <Button variant="ghost" size="sm" onClick={onExpand}>
              Xem thêm {hidden} phiên
            </Button>
          ) : undefined
        }
      >
        {col.items.length === 0 ? (
          <p className="rounded-lg border border-dashed px-2 py-4 text-center text-body3 text-ph-text-secondary">{EMPTY[col.status]}</p>
        ) : (
          col.items.map((it) => <Card key={it.session.id} it={it} onOpen={onOpen} />)
        )}
      </KanbanColumn>
    </div>
  );
}
function ListView({ cols, onOpen }: { cols: BoardColumn[]; onOpen: (id: string) => void }) {
  const rows = cols.flatMap((c) => c.items);
  if (rows.length === 0) return <p className="py-10 text-center text-body2 text-ph-text-secondary">Chưa có phiên nào. Bấm “Phiên mới” để bắt đầu.</p>;
  const showModel = rows.some((r) => r.model);
  return (
    <div className="overflow-x-auto rounded-lg border bg-ph-surface-base shadow-crm-card">
      <table className="w-full min-w-[36rem] text-left text-body2">
        <thead className="border-b text-caption2 uppercase text-ph-text-secondary">
          <tr>
            <th className="px-3 py-2 font-medium">Phiên</th>
            <th className="px-3 py-2 font-medium">Dự án</th>
            <th className="px-3 py-2 font-medium">Trạng thái</th>
            {showModel && <th className="px-3 py-2 font-medium">Model</th>}
            <th className="px-3 py-2 font-medium">Thời gian</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((it) => {
            const s = it.session;
            return (
              <tr
                key={s.id}
                tabIndex={0}
                role="button"
                data-session-id={s.id}
                data-status={it.status}
                onClick={() => onOpen(s.id)}
                onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onOpen(s.id))}
                className="cursor-pointer border-b last:border-0 hover:bg-ph-text-primary/[0.03] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
              >
                <td className="max-w-[24rem] px-3 py-2">
                  <span className="flex items-center gap-2">
                    <ProjectAvatar cwd={s.cwd} small />
                    <span className="truncate font-medium text-foreground">{cleanTitle(s.title) || s.id}</span>
                  </span>
                </td>
                <td className="px-3 py-2 text-ph-text-secondary">
                  <span className="inline-flex items-center gap-1.5">
                    <span className={cn("size-2 rounded-full", projectColor(s.cwd))} aria-hidden />
                    {projectName(s.cwd)}
                  </span>
                </td>
                <td className="px-3 py-2">
                  <StatusChip status={it.status} />
                </td>
                {showModel && <td className="px-3 py-2 text-ph-text-secondary">{it.model ?? ""}</td>}
                <td className="whitespace-nowrap px-3 py-2 text-ph-text-secondary">{relTime(s.mtime * 1000)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
interface Filter {
  project: string | null;
  status: BoardStatus | null;
}
function FilterMenu({ filter, onChange, projects }: { filter: Filter; onChange: (f: Filter) => void; projects: string[] }) {
  const active = (filter.project ? 1 : 0) + (filter.status ? 1 : 0);
  const Tick = ({ on }: { on: boolean }) => <Check className={cn("ml-auto size-3.5", !on && "invisible")} aria-hidden />;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" aria-label="Bộ lọc" data-testid="board-filter">
          <ListFilter /> Bộ lọc{active > 0 && <span className="rounded-full bg-ph-action-secondary px-1.5 text-micro font-semibold text-ph-action-on-secondary">{active}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="max-h-80 w-60 overflow-auto">
        <DropdownMenuLabel>Trạng thái</DropdownMenuLabel>
        <DropdownMenuItem onSelect={() => onChange({ ...filter, status: null })}>Tất cả <Tick on={!filter.status} /></DropdownMenuItem>
        {BOARD_ORDER.map((st) => (
          <DropdownMenuItem key={st} onSelect={() => onChange({ ...filter, status: st })}>
            {CRM_STATUS_LABEL[st]} <Tick on={filter.status === st} />
          </DropdownMenuItem>
        ))}
        {projects.length > 0 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel>Dự án</DropdownMenuLabel>
            <DropdownMenuItem onSelect={() => onChange({ ...filter, project: null })}>Tất cả <Tick on={!filter.project} /></DropdownMenuItem>
            {projects.map((cwd) => (
              <DropdownMenuItem key={cwd} onSelect={() => onChange({ ...filter, project: cwd })} title={cwd}>
                <span className={cn("size-2 shrink-0 rounded-full", projectColor(cwd))} aria-hidden />
                <span className="truncate">{projectName(cwd)}</span>
                <Tick on={filter.project === cwd} />
              </DropdownMenuItem>
            ))}
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
/** Phần dưới của trang Tổng quan: tab Danh sách | Board bên trái, Bộ lọc bên phải, rồi bảng Board hoặc danh sách. */
export function BoardSection({ route }: { route: Extract<Route, { name: "dashboard" }> }) {
  const sessions = useApp((s) => s.sessions);
  const showBg = useApp((s) => s.showBg);
  const runs = useRunStatus((s) => s.runs);
  const statuses = useSessionStatuses();
  const open = useOpen();
  const [expandDone, setExpandDone] = useState(false);
  const [filter, setFilter] = useState<Filter>({ project: null, status: null });
  const view: BoardView = route.view ?? "board";
  const projects = useMemo(
    () => [...new Set(sessions.filter((s) => showBg || !s.kind).map((s) => s.cwd).filter(Boolean))].sort((a, b) => projectName(a).localeCompare(projectName(b))),
    [sessions, showBg],
  );
  // dự án đã chọn không còn trong danh sách (xoá hết phiên) thì bỏ lọc
  const project = filter.project && projects.includes(filter.project) ? filter.project : null;
  const filtered = project ? sessions.filter((s) => s.cwd === project) : sessions;
  const all = buildColumns(filtered, statuses, runs, showBg, view === "list" || expandDone);
  const cols = filter.status ? all.filter((c) => c.status === filter.status) : all;
  const total = cols.reduce((a, c) => a + c.total, 0);
  const go = (v: string) => navigate({ name: "dashboard", view: v as BoardView, ...(route.status && { status: route.status }) });
  return (
    <section className="flex flex-col gap-4" aria-label="Phiên làm việc" data-board-status={route.status}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <SegmentedTabs
          value={view}
          onValueChange={go}
          items={[
            { value: "list", label: "Danh sách" },
            { value: "board", label: "Board" },
          ]}
        />
        <FilterMenu filter={{ project, status: filter.status }} onChange={setFilter} projects={projects} />
      </div>
      {view === "list" ? (
        <ListView cols={cols} onOpen={open} />
      ) : total === 0 && !filter.status && !project ? (
        <p className="py-10 text-center text-body2 text-ph-text-secondary">Chưa có phiên nào. Bấm “Phiên mới” để bắt đầu.</p>
      ) : (
        <div className="flex gap-4 overflow-x-auto pb-2 max-md:snap-x">
          {cols.map((c) => (
            <BoardColumnView key={c.status} col={c} highlight={route.status === c.status} onOpen={open} onExpand={() => setExpandDone(true)} />
          ))}
        </div>
      )}
    </section>
  );
}
