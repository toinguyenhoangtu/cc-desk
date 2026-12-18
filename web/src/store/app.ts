import { create } from "zustand";
import { CFG, getJSON } from "@/lib/api";
import type { AgentModels, SessionDetail, SessionMessage, SessionSummary } from "@/types/api";

export type PermMode = "acceptEdits" | "default" | "plan" | "bypassPermissions";
export interface Prefs {
  mode: PermMode;
  model: string;
}
export const DEFAULT_PREFS: Prefs = { mode: "acceptEdits", model: "" };

const PREFS_KEY = "ccdesk.v2.prefs";
const SHOW_BG_KEY = "ccdesk.v2.showBg";

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : (JSON.parse(v) as T);
  } catch {
    return fallback;
  }
}
export function writeJSON(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* localStorage bị chặn: bỏ qua, app vẫn chạy */
  }
}

/** Chế độ quyền + model nhớ theo từng thư mục dự án. */
export function getPrefs(cwd: string): Prefs {
  const all = readJSON<Record<string, Partial<Prefs>>>(PREFS_KEY, {});
  return { ...DEFAULT_PREFS, ...(all[cwd] || {}) };
}
export function savePrefs(cwd: string, p: Prefs) {
  const all = readJSON<Record<string, Prefs>>(PREFS_KEY, {});
  all[cwd] = p;
  writeJSON(PREFS_KEY, all);
}

export type SidebarMode = "open" | "rail" | "hidden";
const SIDEBAR_KEY = "ccdesk.v2.sidebar";
const readSidebarMode = (): SidebarMode => {
  const v = readJSON<string>(SIDEBAR_KEY, "open");
  return v === "rail" || v === "hidden" ? v : "open";
};
export type ViewerTab = "tree" | "touched";
export interface ViewerState {
  open: boolean;
  dir: string;
  file: string | null;
  tab: ViewerTab;
  touched: string[];
  /** Tăng mỗi lần AI ghi/sửa file (touched[0] là file vừa sửa) → viewer tải lại file đang mở. */
  touchSeq: number;
}

export interface Current {
  sessionId: string | null;
  cwd: string;
  title: string;
}

interface AppState {
  sessions: SessionSummary[];
  sessionsLoaded: boolean;
  searchHits: { q: string; hits: SessionSummary[] };
  current: Current;
  messages: SessionMessage[];
  truncated: boolean;
  loadingSession: boolean;
  viewer: ViewerState;
  agentModels: AgentModels | null;
  guideOpen: boolean;
  showBg: boolean;
  pickerOpen: boolean;
  /** Màn rộng (≥1024px): cột lịch sử phiên mở đủ / chỉ icon (rail) / ẩn hẳn; nhớ trong localStorage. */
  sidebarMode: SidebarMode;
  /** Màn hẹp: lịch sử phiên mở dạng ngăn kéo đè lên nội dung. */
  drawerOpen: boolean;
  /** Chế độ quyền + model của thư mục đang mở (nhớ theo cwd trong localStorage). */
  prefs: Prefs;

  loadSessions: () => Promise<void>;
  setSearchHits: (q: string, hits: SessionSummary[]) => void;
  openSession: (id: string) => Promise<void>;
  newSession: (cwd: string) => void;
  loadAgentModels: () => Promise<void>;
  setGuideOpen: (v: boolean) => void;
  setShowBg: (v: boolean) => void;
  setPickerOpen: (v: boolean) => void;
  setSidebarMode: (m: SidebarMode) => void;
  /** ⌘/Ctrl+B: mở đủ ⇄ rail (đang ẩn thì mở đủ). */
  toggleSidebar: () => void;
  setDrawerOpen: (v: boolean) => void;
  setViewer: (v: Partial<ViewerState>) => void;
  setPrefs: (p: Partial<Prefs>) => void;
  /** Lượt chạy mới báo session_id (system/init) → phiên hiện tại mang id đó. */
  setRunSession: (sessionId: string) => void;
  /** File AI vừa ghi/sửa → đầu danh sách "File AI đã sửa". */
  addTouched: (paths: string[]) => void;
}

export const useApp = create<AppState>((set, get) => ({
  sessions: [],
  sessionsLoaded: false,
  searchHits: { q: "", hits: [] },
  current: { sessionId: null, cwd: CFG.home, title: "" },
  messages: [],
  truncated: false,
  loadingSession: false,
  viewer: { open: false, dir: CFG.home, file: null, tab: "tree", touched: [], touchSeq: 0 },
  agentModels: null,
  guideOpen: false,
  showBg: readJSON<boolean>(SHOW_BG_KEY, false),
  pickerOpen: false,
  sidebarMode: readSidebarMode(),
  drawerOpen: false,
  prefs: getPrefs(CFG.home),

  loadSessions: async () => {
    const sessions = await getJSON<SessionSummary[]>("/api/sessions");
    set({ sessions, sessionsLoaded: true });
  },
  setSearchHits: (q, hits) => set({ searchHits: { q, hits } }),
  openSession: async (id) => {
    set({ loadingSession: true });
    try {
      const d = await getJSON<SessionDetail>(`/api/session?id=${encodeURIComponent(id)}`);
      set({
        current: { sessionId: d.id, cwd: d.cwd || get().current.cwd, title: d.title },
        messages: d.messages,
        truncated: d.truncated,
        guideOpen: false,
        drawerOpen: false,
        prefs: getPrefs(d.cwd || get().current.cwd),
        viewer: { ...get().viewer, dir: d.cwd || get().viewer.dir, file: null, touched: d.touched },
      });
    } finally {
      set({ loadingSession: false });
    }
  },
  newSession: (cwd) =>
    set({
      current: { sessionId: null, cwd, title: "" },
      messages: [],
      truncated: false,
      drawerOpen: false,
      prefs: getPrefs(cwd),
      viewer: { ...get().viewer, dir: cwd, file: null, touched: [] },
    }),
  loadAgentModels: async () => {
    const agentModels = await getJSON<AgentModels>("/api/agent-models");
    set({ agentModels });
  },
  setGuideOpen: (guideOpen) => set({ guideOpen }),
  setShowBg: (showBg) => {
    writeJSON(SHOW_BG_KEY, showBg);
    set({ showBg });
  },
  setPickerOpen: (pickerOpen) => set({ pickerOpen }),
  setSidebarMode: (sidebarMode) => {
    writeJSON(SIDEBAR_KEY, sidebarMode);
    set({ sidebarMode });
  },
  toggleSidebar: () => get().setSidebarMode(get().sidebarMode === "open" ? "rail" : "open"),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  setViewer: (v) => set({ viewer: { ...get().viewer, ...v } }),
  setPrefs: (p) => {
    const prefs = { ...get().prefs, ...p };
    savePrefs(get().current.cwd, prefs);
    set({ prefs });
  },
  setRunSession: (sessionId) => set({ current: { ...get().current, sessionId } }),
  addTouched: (paths) => {
    const v = get().viewer;
    set({
      viewer: { ...v, touched: [...paths, ...v.touched.filter((x) => !paths.includes(x))], touchSeq: v.touchSeq + 1 },
    });
  },
}));
