import type { SessionSummary } from "@/types/api";
import type { SessionStatus } from "./projects";
export interface StatusCounts {
  run: number;
  ask: number;
  error: number;
  /** phiên của anh (không tính phiên tự động nếu showBg=false) không có trạng thái đang chạy / chờ / lỗi */
  done: number;
}
/** Đếm phiên theo trạng thái cho sidebar. "Xong" = mọi phiên hiển thị mà không đang chạy, chờ quyền hay lỗi. */
export function countByStatus(
  sessions: SessionSummary[],
  statuses: Record<string, SessionStatus>,
  showBg: boolean,
): StatusCounts {
  const out: StatusCounts = { run: 0, ask: 0, error: 0, done: 0 };
  for (const st of Object.values(statuses)) out[st]++;
  for (const s of sessions) if (!statuses[s.id] && (showBg || !s.kind)) out.done++;
  return out;
}
