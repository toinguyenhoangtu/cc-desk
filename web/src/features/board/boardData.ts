// Logic thuần cho trang Phiên (Board): chia phiên vào 4 cột theo trạng thái suy ra từ lượt chạy.
import type { ActiveRun, SessionSummary } from "@/types/api";
import type { SessionStatus } from "@/features/sessions/projects";
import type { BoardStatus } from "@/lib/route";
export const BOARD_ORDER: BoardStatus[] = ["run", "ask", "done", "error"];
export const DONE_CAP = 20;
export interface BoardItem {
  session: SessionSummary;
  status: BoardStatus;
  /** Chỉ có khi một lượt chạy khớp phiên và server gửi model; không thì bỏ. */
  model?: string;
}
export interface BoardColumn {
  status: BoardStatus;
  /** Tổng số phiên trong cột (kể cả phần chưa hiện) */
  total: number;
  items: BoardItem[];
}
/** Lượt chạy mới nhất của từng phiên (ưu tiên lượt đang chạy). */
function latestRuns(runs: ActiveRun[]): Map<string, ActiveRun> {
  const m = new Map<string, ActiveRun>();
  for (const r of runs) {
    if (!r.session_id) continue;
    const p = m.get(r.session_id);
    if (!p || (r.running && !p.running) || (r.running === p.running && (r.started ?? 0) > (p.started ?? 0))) m.set(r.session_id, r);
  }
  return m;
}
export function buildColumns(
  sessions: SessionSummary[],
  statuses: Record<string, SessionStatus>,
  runs: ActiveRun[],
  showBg: boolean,
  expandDone = false,
): BoardColumn[] {
  const byRun = latestRuns(runs);
  const visible = sessions.filter((s) => showBg || !s.kind);
  const mk = (s: SessionSummary, status: BoardStatus): BoardItem => {
    const model = byRun.get(s.id)?.model;
    return { session: s, status, ...(model && { model }) };
  };
  const newest = (a: SessionSummary, b: SessionSummary) => b.mtime - a.mtime;
  const cols: Record<BoardStatus, BoardItem[]> = { run: [], ask: [], done: [], error: [] };
  for (const s of [...visible].sort(newest)) {
    const st = statuses[s.id];
    cols[st ?? "done"].push(mk(s, st ?? "done"));
  }
  return BOARD_ORDER.map((status) => {
    const all = cols[status];
    return {
      status,
      total: all.length,
      items: status === "done" && !expandDone ? all.slice(0, DONE_CAP) : all,
    };
  });
}
