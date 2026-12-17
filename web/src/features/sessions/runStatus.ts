// Trạng thái lượt chạy của từng phiên cho sidebar: hỏi server định kỳ + lượt tab này đang theo dõi.
import { create } from "zustand";
import { getJSON } from "@/lib/api";
import { useRunStore } from "@/features/chat/useRun";
import { pendingPermissions } from "@/features/chat/runReducer";
import { useApp } from "@/store/app";
import type { ActiveRun } from "@/types/api";
import { sessionStatuses, type SessionStatus } from "./projects";

interface RunStatusState {
  runs: ActiveRun[];
  /** session_id → thời điểm (ms) lượt trong tab này kết thúc lỗi */
  localErr: Record<string, number>;
}

export const useRunStatus = create<RunStatusState>(() => ({ runs: [], localErr: {} }));

const POLL_MS = 4000;
let busyKey = "";

export async function pollRuns() {
  // recent=1: server mới trả cả lượt vừa xong (để biết lỗi); server cũ bỏ qua tham số, chỉ trả lượt đang chạy
  const runs = await getJSON<ActiveRun[]>("/api/runs?recent=1");
  useRunStatus.setState({ runs });
  // có phiên vừa bắt đầu / vừa chạy xong ở tab khác → tải lại danh sách (tiêu đề, thời gian, phiên mới)
  const key = runs
    .filter((r) => r.running && r.session_id)
    .map((r) => r.session_id)
    .sort()
    .join(",");
  if (key !== busyKey) {
    const first = busyKey === "" && key === "";
    busyKey = key;
    if (!first) useApp.getState().loadSessions().catch(() => {});
  }
}

/** Hỏi /api/runs mỗi 4 giây khi tab đang hiện. Trả hàm dừng. */
export function startRunPolling(): () => void {
  let timer: ReturnType<typeof setInterval> | undefined;
  const tick = () => {
    if (document.visibilityState === "visible") pollRuns().catch(() => {});
  };
  const onVis = () => document.visibilityState === "visible" && tick();
  tick();
  timer = setInterval(tick, POLL_MS);
  document.addEventListener("visibilitychange", onVis);
  return () => {
    clearInterval(timer);
    timer = undefined;
    document.removeEventListener("visibilitychange", onVis);
  };
}

// lượt của tab này: bắt đầu → bỏ cờ lỗi cũ; kết thúc lỗi → đánh dấu; đổi trạng thái → hỏi server ngay
useRunStore.subscribe((s, prev) => {
  const a = s.run;
  const b = prev.run;
  if (a.running === b.running) return;
  const sid = a.sessionId || b.sessionId;
  if (sid) {
    const localErr = { ...useRunStatus.getState().localErr };
    if (a.running) delete localErr[sid];
    else if (a.failed) localErr[sid] = Date.now();
    useRunStatus.setState({ localErr });
  }
  pollRuns().catch(() => {});
});

/** session_id → trạng thái (chỉ phiên đang chạy / chờ quyền / vừa lỗi). */
export function useSessionStatuses(): Record<string, SessionStatus> {
  const runs = useRunStatus((s) => s.runs);
  const localErr = useRunStatus((s) => s.localErr);
  const sessionId = useRunStore((s) => s.run.sessionId);
  const running = useRunStore((s) => s.run.running);
  const pending = useRunStore((s) => pendingPermissions(s.run).length);
  return sessionStatuses(runs, { sessionId, running, pending }, localErr);
}
