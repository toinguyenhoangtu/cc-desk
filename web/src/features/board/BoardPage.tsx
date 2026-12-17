import { useEffect, useRef, useState } from "react";
import { Bot, CheckCircle2, CircleAlert, Folder, LoaderCircle, MoreVertical, ShieldAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { CRM_STATUS_LABEL, KanbanCard, KanbanColumn, PageHeader, SegmentedTabs, StatusChip } from "@/components/crm";
import { ProjectAvatar } from "@/features/sessions/SessionRow";
import { projectColor, projectName } from "@/features/sessions/projects";
import { useRunStatus, useSessionStatuses } from "@/features/sessions/runStatus";
import { navigate, type BoardStatus, type BoardView, type Route } from "@/lib/route";
import { cleanTitle, cn, relTime } from "@/lib/utils";
import { useApp } from "@/store/app";
import { buildColumns, type BoardColumn, type BoardItem } from "./boardData";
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
function Card({ it, onOpen }: { it: BoardItem; onOpen: (id: string) => void }) {
  const s = it.session;
  const title = cleanTitle(s.title) || s.id;
  return (
    <KanbanCard onClick={() => onOpen(s.id)} aria-label={title} data-session-id={s.id} data-status={it.status}>
      <div className="flex items-start gap-2">
        <ProjectAvatar cwd={s.cwd} />
        <span className="line-clamp-2 min-w-0 flex-1 text-body2 font-medium text-foreground">{title}</span>
      </div>
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-caption2 text-ph-text-secondary">
        <span className="inline-flex min-w-0 items-center gap-1 rounded-md bg-ph-surface-sunken px-1.5 py-0.5">
          <Folder className="size-3 shrink-0" />
          <span className="truncate">{projectName(s.cwd)}</span>
        </span>
        {it.model && <span className="truncate">{it.model}</span>}
        <span className="ml-auto">{relTime(s.mtime * 1000)}</span>
      </div>
      {it.status !== "done" && <StatusChip status={it.status} className="self-start" />}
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
    <div ref={ref} className={cn("flex min-w-[16rem] flex-1 rounded-lg", highlight && "ring-2 ring-ring")} data-board-column={col.status}>
      <KanbanColumn
        title={CRM_STATUS_LABEL[col.status]}
        count={col.total}
        status={col.status}
        className="w-full"
        footer={
          hidden > 0 ? (
            <Button variant="ghost" size="sm" onClick={onExpand}>
              Xem thêm {hidden} phiên
            </Button>
          ) : undefined
        }
      >
        <div className="-mt-1 flex items-center justify-between px-1">
          <Icon className="size-3.5 text-ph-text-tertiary" aria-hidden />
          <ColumnMenu />
        </div>
        {col.items.length === 0 ? (
          <p className="px-2 py-4 text-center text-body3 text-ph-text-secondary">{EMPTY[col.status]}</p>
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
export function BoardPage({ route }: { route: Extract<Route, { name: "board" }> }) {
  const sessions = useApp((s) => s.sessions);
  const showBg = useApp((s) => s.showBg);
  const runs = useRunStatus((s) => s.runs);
  const statuses = useSessionStatuses();
  const open = useOpen();
  const [expandDone, setExpandDone] = useState(false);
  const view: BoardView = route.view ?? "board";
  const cols = buildColumns(sessions, statuses, runs, showBg, view === "list" || expandDone);
  const total = cols.reduce((a, c) => a + c.total, 0);
  return (
    <div className="flex flex-col gap-4 p-4 md:p-6" data-board-status={route.status}>
      <PageHeader
        title="Phiên"
        description="Mọi phiên làm việc, xếp theo trạng thái hiện tại."
        actions={
          <SegmentedTabs
            value={view}
            onValueChange={(v) => navigate({ name: "board", view: v as BoardView, ...(route.status && { status: route.status }) })}
            items={[
              { value: "list", label: "Danh sách" },
              { value: "board", label: "Board" },
            ]}
          />
        }
      />
      {view === "list" ? (
        <ListView cols={cols} onOpen={open} />
      ) : total === 0 ? (
        <p className="py-10 text-center text-body2 text-ph-text-secondary">Chưa có phiên nào. Bấm “Phiên mới” để bắt đầu.</p>
      ) : (
        <div className="flex gap-3 overflow-x-auto pb-2 max-md:snap-x">
          {cols.map((c) => (
            <BoardColumnView key={c.status} col={c} highlight={route.status === c.status} onOpen={open} onExpand={() => setExpandDone(true)} />
          ))}
        </div>
      )}
    </div>
  );
}
