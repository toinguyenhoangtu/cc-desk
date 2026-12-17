// Logic thuần cho sidebar: nhóm phiên theo dự án (thư mục cwd), màu avatar, dự án gần đây, trạng thái lượt chạy.
import type { ActiveRun, SessionSummary } from "@/types/api";
import { basename } from "@/lib/utils";

/** Số màu avatar dự án (--ph-color-avatar-1..N trong tokens.css). */
export const AVATAR_COLORS = [
  "bg-ph-avatar-1", "bg-ph-avatar-2", "bg-ph-avatar-3", "bg-ph-avatar-4", "bg-ph-avatar-5", "bg-ph-avatar-6",
] as const;

/** Màu cố định theo đường dẫn dự án (FNV-1a): cùng thư mục luôn cùng màu, ở mọi tab và mọi lần tải. */
export function projectColor(cwd: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < cwd.length; i++) {
    h ^= cwd.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return AVATAR_COLORS[(h >>> 0) % AVATAR_COLORS.length];
}

export const projectName = (cwd: string) => (cwd ? basename(cwd.replace(/\/+$/, "")) || cwd : "Không rõ thư mục");

/** Chữ cái đầu của tên thư mục (bỏ dấu chấm / gạch đầu như ".kiro", "_tmp"). */
export function projectInitial(cwd: string): string {
  const m = /[\p{L}\p{N}]/u.exec(projectName(cwd));
  return m ? m[0].toLocaleUpperCase("vi") : "?";
}

export interface ProjectGroup {
  cwd: string;
  items: SessionSummary[];
  /** mtime (giây) của phiên mới nhất trong nhóm */
  latest: number;
}

/** Nhóm theo cwd; nhóm có phiên mới nhất lên đầu, trong nhóm phiên mới nhất lên đầu. */
export function groupByProject(list: SessionSummary[]): ProjectGroup[] {
  const by = new Map<string, ProjectGroup>();
  for (const s of list) {
    const g = by.get(s.cwd);
    if (g) {
      g.items.push(s);
      g.latest = Math.max(g.latest, s.mtime);
    } else by.set(s.cwd, { cwd: s.cwd, items: [s], latest: s.mtime });
  }
  const out = [...by.values()];
  for (const g of out) g.items.sort((a, b) => b.mtime - a.mtime);
  return out.sort((a, b) => b.latest - a.latest);
}

const RECENT_WINDOW_S = 14 * 86400;

/**
 * Dự án dùng nhiều gần đây: đếm số phiên trong 14 ngày qua, bằng nhau thì dự án mới dùng hơn lên trước.
 * Bỏ phiên tự động (kind) và phiên không có thư mục.
 */
export function recentProjects(sessions: SessionSummary[], limit = 4, now = Date.now() / 1000): string[] {
  const score = new Map<string, { n: number; latest: number }>();
  for (const s of sessions) {
    if (s.kind || !s.cwd) continue;
    const v = score.get(s.cwd) || { n: 0, latest: 0 };
    if (now - s.mtime <= RECENT_WINDOW_S) v.n++;
    v.latest = Math.max(v.latest, s.mtime);
    score.set(s.cwd, v);
  }
  return [...score.entries()]
    .sort(([, a], [, b]) => b.n - a.n || b.latest - a.latest)
    .slice(0, limit)
    .map(([cwd]) => cwd);
}

export type SessionStatus = "run" | "ask" | "error";

export interface LocalRun {
  sessionId: string | null;
  running: boolean;
  /** số câu xin quyền đang chờ trong tab này */
  pending: number;
}

/**
 * Trạng thái từng phiên, gộp từ:
 * - runs: GET /api/runs?recent=1 (lượt đang chạy ở mọi tab / Telegram / Hermes, và lượt vừa xong kèm cờ error);
 * - local: lượt tab này đang theo dõi (nhanh hơn chu kỳ hỏi server);
 * - localErr: phiên có lượt lỗi trong tab này → thời điểm lỗi (ms). Lượt mới hơn trên server thì bỏ cờ.
 */
export function sessionStatuses(
  runs: ActiveRun[],
  local: LocalRun,
  localErr: Record<string, number>,
): Record<string, SessionStatus> {
  const latest = new Map<string, ActiveRun>();
  for (const r of runs) {
    if (!r.session_id) continue;
    const prev = latest.get(r.session_id);
    if (!prev || (r.running && !prev.running) || (r.running === prev.running && (r.started ?? 0) > (prev.started ?? 0)))
      latest.set(r.session_id, r);
  }
  const out: Record<string, SessionStatus> = {};
  for (const [sid, r] of latest) {
    if (r.running) out[sid] = r.asks?.length ? "ask" : "run";
    else if (r.error) out[sid] = "error";
  }
  for (const [sid, t] of Object.entries(localErr)) {
    const r = latest.get(sid);
    if (!out[sid] && (!r || (r.started ?? 0) * 1000 <= t)) out[sid] = "error";
  }
  if (local.sessionId && local.running) out[local.sessionId] = local.pending ? "ask" : "run";
  return out;
}

export const STATUS_LABEL: Record<SessionStatus, string> = {
  run: "Đang chạy",
  ask: "Đang chờ anh cho phép",
  error: "Lượt chạy gần nhất bị lỗi",
};
