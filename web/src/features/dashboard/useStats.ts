import { useEffect, useState } from "react";
import { getJSON, getStream } from "@/lib/api";
import type { StatsInfo, UsageInfo } from "@/types/api";

const POLL_MS = 60000;
export type StatsState =
  | { status: "loading" }
  | { status: "ok"; data: StatsInfo }
  /** server chạy bản app.py cũ, chưa có /api/stats */
  | { status: "old-server" }
  | { status: "error" };

/** Chạy `load` ngay và mỗi 60 giây khi tab đang hiện. */
function usePolling(load: (alive: () => boolean) => Promise<void>) {
  useEffect(() => {
    let on = true;
    const alive = () => on;
    void load(alive);
    const t = setInterval(() => document.visibilityState === "visible" && void load(alive), POLL_MS);
    return () => {
      on = false;
      clearInterval(t);
    };
  }, [load]);
}

const loadStats = (set: (s: StatsState) => void) => async (alive: () => boolean) => {
  try {
    const r = await getStream("/api/stats?days=14");
    if (!alive()) return;
    if (r.status === 404) return set({ status: "old-server" });
    if (!r.ok) return set({ status: "error" });
    set({ status: "ok", data: (await r.json()) as StatsInfo });
  } catch {
    if (alive()) set({ status: "error" });
  }
};

export function useStats(): { state: StatsState; reload: () => void } {
  const [state, setState] = useState<StatsState>({ status: "loading" });
  const [load] = useState(() => loadStats(setState));
  usePolling(load);
  return { state, reload: () => void load(() => true) };
}

/** Chi phí Kiro hôm nay từ /api/usage: undefined = đang tải, null = không đọc được. */
export function useKiroToday(): UsageInfo["kiro"] | null | undefined {
  const [kiro, setKiro] = useState<UsageInfo["kiro"] | null | undefined>(undefined);
  const [load] = useState(() => async (alive: () => boolean) => {
    try {
      const u = await getJSON<UsageInfo>("/api/usage");
      if (alive()) setKiro(u.kiro ?? null);
    } catch {
      if (alive()) setKiro(null);
    }
  });
  usePolling(load);
  return kiro;
}
