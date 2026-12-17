// Hàm thuần cho trang Tổng quan: chỉ tính từ dữ liệu thật (phiên, trạng thái lượt chạy, /api/stats). Không có số nào tự bịa.
import type { SessionSummary, StatsDay, StatsInfo } from "@/types/api";
import type { SessionStatus } from "@/features/sessions/projects";

export const pad2 = (n: number) => String(n).padStart(2, "0");
/** YYYY-MM-DD theo giờ máy của trình duyệt. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}
/** "2026-05-31" → "31/05" */
export const dayLabel = (key: string) => `${key.slice(8, 10)}/${key.slice(5, 7)}`;

/** Phiên do anh tạo (bỏ phiên tự động `kind`) có thay đổi từ 0h hôm nay. */
export function sessionsToday(sessions: SessionSummary[], now: Date): SessionSummary[] {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime() / 1000;
  return sessions.filter((s) => !s.kind && s.mtime >= start);
}

export interface StatusBreakdown {
  run: number;
  ask: number;
  error: number;
  /** phiên hôm nay không đang chạy / chờ quyền / lỗi */
  done: number;
}
export function statusBreakdown(today: SessionSummary[], statuses: Record<string, SessionStatus>): StatusBreakdown {
  const out: StatusBreakdown = { run: 0, ask: 0, error: 0, done: 0 };
  for (const s of today) out[statuses[s.id] ?? "done"]++;
  return out;
}

/** Số phiên mỗi ngày trong `days` ngày gần nhất (cũ → mới, phần tử cuối là hôm nay). Bỏ phiên tự động. */
export function sessionsPerDay(sessions: SessionSummary[], now: Date, days = 7): { key: string; count: number }[] {
  const out: { key: string; count: number }[] = [];
  const idx = new Map<string, number>();
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(new Date(now.getFullYear(), now.getMonth(), now.getDate() - i, 12));
    idx.set(key, out.length);
    out.push({ key, count: 0 });
  }
  for (const s of sessions) {
    if (s.kind) continue;
    const i = idx.get(dayKey(new Date(s.mtime * 1000)));
    if (i !== undefined) out[i].count++;
  }
  return out;
}

const hasData = (d: StatsDay) => d.kiro_cost > 0 || d.kiro_requests > 0;

export interface CostDelta {
  /** phần trăm so với trung bình; có thể âm */
  pct: number;
  /** chi phí trung bình mỗi ngày của (tối đa) 7 ngày đầy đủ trước hôm nay */
  mean: number;
}
/**
 * So chi phí hôm nay với trung bình mỗi ngày của tối đa 7 ngày đầy đủ trước đó (days: cũ → mới, phần tử cuối là hôm nay).
 * Trả null khi trước hôm nay có dưới 3 ngày có dữ liệu hoặc trung bình bằng 0: không đủ hai kỳ thật thì không hiện phần trăm.
 */
export function costDelta(days: StatsDay[], todayCost: number): CostDelta | null {
  const prior = days.slice(0, -1).slice(-7);
  if (prior.filter(hasData).length < 3) return null;
  const mean = prior.reduce((a, d) => a + d.kiro_cost, 0) / prior.length;
  if (!(mean > 0)) return null;
  return { pct: ((todayCost - mean) / mean) * 100, mean };
}

export function deltaText(pct: number): string {
  const r = Math.round(pct);
  return `${r > 0 ? "+" : ""}${r}%`;
}

/** Không có dòng dữ liệu Kiro nào trong cả khoảng ngày (hoặc không đọc được 9router). */
export function noCostData(stats: StatsInfo): boolean {
  return !stats.router || !stats.days.some(hasData);
}
export const noRuns = (stats: StatsInfo) => !stats.days.some((d) => d.runs > 0);
export const noApprovals = (stats: StatsInfo) => stats.approvals.allow + stats.approvals.deny === 0;

export const formatMoney = (n: number) => "$" + (n >= 100 ? Math.round(n).toString() : n.toFixed(2));
export const formatTokens = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${Math.round(n / 1e3)}K` : String(n));
