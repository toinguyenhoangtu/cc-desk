// Điều khiển lượt chạy claude: gửi, theo dõi stream (tự nối lại), dừng, gửi thêm, trả lời quyền, theo dõi lượt đang chạy.
// Lượt chạy sống ở server, không phụ thuộc tab (giống follow / attachActive của giao diện cũ).
import { create } from "zustand";
import { toast } from "sonner";
import { CFG, getJSON, getStream, postJSON, postStream } from "@/lib/api";
import { HttpError, readNdjson } from "@/lib/ndjson";
import { useApp } from "@/store/app";
import type { ActiveRun } from "@/types/api";
import { initialRunState, pendingPermissions, runReducer, type RunAction, type RunState } from "./runReducer";

interface RunStore {
  run: RunState;
  /** Chữ cần trả lại ô nhập (tin gửi thêm không tới được lượt đã kết thúc). */
  draft: string | null;
}
export const useRunStore = create<RunStore>(() => ({ run: initialRunState(), draft: null }));
export const useRun = () => useRunStore((s) => s.run);

const st = () => useRunStore.getState().run;
const TITLE0 = typeof document !== "undefined" ? document.title : "";
const errMsg = (e: unknown) => (e instanceof Error ? e.message : String(e));
const isAbort = (e: unknown) => e instanceof DOMException && e.name === "AbortError";
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

// ---- hàng đợi sự kiện: gộp theo khung hình (rAF) để markdown đang stream không render lại từng token
let queue: RunAction[] = [];
let raf = 0;
let timer: ReturnType<typeof setTimeout> | undefined;
let syncing = false;

function schedule() {
  if (raf || timer) return;
  raf = requestAnimationFrame(flush);
  timer = setTimeout(flush, 250); // tab ẩn không có rAF: vẫn cập nhật (tiêu đề 🔐, trạng thái)
}
export function flush() {
  cancelAnimationFrame(raf);
  clearTimeout(timer);
  raf = 0;
  timer = undefined;
  if (!queue.length) return;
  const q = queue;
  queue = [];
  const prev = st();
  const next = q.reduce(runReducer, prev);
  useRunStore.setState({ run: next });
  afterUpdate(prev, next);
}
export function dispatch(a: RunAction, now = false) {
  queue.push(a);
  if (now) flush();
  else schedule();
}

function afterUpdate(prev: RunState, next: RunState) {
  const app = useApp.getState();
  if (next.touched !== prev.touched && next.touched.length) app.addTouched(next.touched);
  if (next.sessionId && next.sessionId !== prev.sessionId && next.sessionId !== app.current.sessionId) {
    syncing = true;
    try {
      app.setRunSession(next.sessionId);
    } finally {
      syncing = false;
    }
  }
  if (typeof document !== "undefined")
    document.title = pendingPermissions(next).length ? "🔐 Cần cho phép · " + TITLE0 : TITLE0;
}

// ---- theo dõi stream
let gen = 0;
let ctrl: AbortController | null = null;
function beginFollow() {
  ctrl?.abort();
  ctrl = new AbortController();
  return ++gen;
}

async function follow(first: Promise<Response>, g: number) {
  const onLine = (line: string) => {
    if (g !== gen) return;
    let ev: unknown;
    try {
      ev = JSON.parse(line);
    } catch {
      ev = null;
    }
    if (ev && typeof (ev as { type?: unknown }).type === "string") dispatch(ev as RunAction);
    else dispatch({ type: "local/raw", text: line });
  };
  let r = first;
  let fails = 0;
  for (;;) {
    try {
      await readNdjson(await r, onLine);
      fails = 0;
    } catch (e) {
      if (isAbort(e) || g !== gen) throw e;
      flush();
      if (e instanceof HttpError && e.status === 404) {
        dispatch({ type: "local/note", level: "warn", text: "Lượt chạy không còn trên server (server vừa khởi động lại?)." }, true);
        return;
      }
      // lỗi từ server (vd phiên đang chạy ở tab khác) / chưa bắt đầu được / mất kết nối quá lâu
      if (e instanceof HttpError || !st().runId || ++fails > 20) throw e;
    }
    if (g !== gen) return;
    flush();
    if (st().exited) {
      if (!st().next) return;
      dispatch({ type: "local/next" }, true); // server đổi tài khoản (ccd_continue): theo lượt mới
    } else await sleep(fails ? 1500 : 300);
    if (g !== gen) return;
    const s = st();
    r = getStream(`/api/run/attach?rid=${encodeURIComponent(s.runId || "")}&from=${s.from}`, { signal: ctrl?.signal });
  }
}

function endRun() {
  dispatch({ type: "local/end" }, true);
  useApp.getState().loadSessions().catch(() => {});
}

async function startRun(prompt: string) {
  const app = useApp.getState();
  const { cwd, sessionId } = app.current;
  const { mode, model } = app.prefs;
  if (app.guideOpen) app.setGuideOpen(false);
  const g = beginFollow();
  dispatch({ type: "local/user", text: prompt });
  dispatch({ type: "local/begin", now: Date.now(), sessionId }, true);
  try {
    await follow(postStream("/api/run", { prompt, session_id: sessionId, cwd, mode, model }, { signal: ctrl?.signal }), g);
  } catch (e) {
    if (g === gen && !isAbort(e)) dispatch({ type: "local/note", level: "err", text: "Lỗi: " + errMsg(e) }, true);
  }
  if (g === gen) endRun();
}

/** Model chọn được: id từ 9router, hoặc alias cũ khi chưa nối 9router. */
export function modelChoices(): string[] {
  const a = useApp.getState().agentModels;
  return a?.via_router ? a.models : ["sonnet", "opus", "haiku"];
}

const LOCAL_CMD = /^\/(clear|new|model)(?:\s+(.*))?$/s;

/** /clear, /new: phiên mới cùng thư mục · /model <id>: đổi model. Trả true nếu đã xử lý. */
function localCommand(prompt: string): boolean {
  const m = LOCAL_CMD.exec(prompt);
  if (!m) return false;
  const app = useApp.getState();
  if (m[1] === "clear" || m[1] === "new") {
    app.newSession(app.current.cwd);
    toast(`Phiên mới trong ${app.current.cwd}`);
    return true;
  }
  const v = (m[2] || "").trim().toLowerCase();
  const id = modelChoices().find((x) => x.toLowerCase() === v);
  if (!id) {
    toast(`Chọn model ở ô bên dưới, vd /model ${modelChoices()[0] || "opus"}`);
    return true;
  }
  app.setPrefs({ model: id });
  toast("Model: " + id);
  return true;
}

async function sendMore(text: string) {
  dispatch({ type: "local/user", text, mine: true }, true);
  const runId = st().runId;
  try {
    if (!runId) throw new Error("ended");
    const j = await postJSON<{ ok: boolean; id: string; ended: boolean }>("/api/inject", { run_id: runId, text });
    if (!j.ok) throw new Error("ended");
    dispatch({ type: "local/injected", text, id: j.id }, true);
  } catch {
    dispatch({ type: "local/inject-failed", text }, true);
    useRunStore.setState({ draft: text });
    toast.warning("Lượt chạy vừa kết thúc nên tin chưa được gửi · đã trả lại ô nhập, bấm Gửi để chạy lượt mới");
  }
}

/** Gửi từ ô nhập. Trả true khi ô nhập nên được xoá. */
export function submit(raw: string): boolean {
  const prompt = raw.trim();
  if (!prompt) return false;
  if (st().running) {
    if (LOCAL_CMD.test(prompt)) {
      toast("Lệnh / chạy sau khi lượt này xong");
      return false;
    }
    void sendMore(prompt);
    return true;
  }
  if (localCommand(prompt)) return true;
  if (!CFG.claude) {
    toast.error("Không tìm thấy lệnh claude trên máy");
    return false;
  }
  void startRun(prompt);
  return true;
}

export function stop() {
  const runId = st().runId;
  if (!runId) return;
  postJSON("/api/stop", { run_id: runId }).catch(() => {});
  dispatch({ type: "local/activity", text: "Đang dừng…" }, true);
}

export type Decision = "allow" | "always" | "deny";
export async function answerPermission(requestId: string, decision: Decision, message = ""): Promise<boolean> {
  try {
    const r = await postJSON<{ saved_rules?: number }>("/api/permission", {
      run_id: st().runId, request_id: requestId, decision, message,
    });
    const outcome =
      decision === "deny" ? "✗ Đã từ chối" + (message ? `: ${message}` : "")
        : decision === "always" ? `✓ Đã cho phép, ${r.saved_rules ? "đã lưu quy tắc" : "không có quy tắc để lưu"}`
          : "✓ Đã cho phép";
    dispatch({ type: "local/perm", requestId, outcome, deny: decision === "deny" }, true);
    return true;
  } catch (e) {
    const msg = errMsg(e);
    toast.error(msg);
    if (/kết thúc|đã trả lời/.test(msg)) dispatch({ type: "local/perm", requestId, outcome: "hết hiệu lực" }, true);
    return false;
  }
}

/** Chuyển sang phiên khác khi đang chạy: chỉ ngắt stream, lượt chạy vẫn tiếp tục trên server. */
function detach() {
  if (!st().running) return;
  gen++;
  ctrl?.abort();
  queue = [];
  dispatch({ type: "local/detach" }, true);
  toast("Lượt chạy vẫn tiếp tục trên server · mở lại phiên đó để theo dõi");
}

/** Mở phiên đang có lượt chạy (tải lại trang, tab cũ đã đóng, lượt do Hermes / Telegram giao): theo dõi tiếp. */
async function attachActive(sessionId: string) {
  const runs = await getJSON<ActiveRun[]>("/api/runs").catch(() => [] as ActiveRun[]);
  if (st().running || useApp.getState().current.sessionId !== sessionId) return;
  const j = runs.find((x) => x.session_id === sessionId);
  if (!j) return;
  const g = beginFollow();
  dispatch({
    type: "local/note", level: "info",
    text: j.source === "mcp" ? "↻ Lượt này do Hermes / Telegram giao, đang chạy…" : "↻ Lượt chạy vẫn đang tiếp tục, theo dõi tiếp…",
  });
  dispatch({ type: "local/begin", now: Date.now(), sessionId, runId: j.run_id });
  for (const a of j.asks || []) dispatch({ type: "local/ask", requestId: a.request_id, request: a.request });
  flush();
  // phần đã chạy nằm trong lịch sử phiên vừa tải; chỉ nhận sự kiện từ đây
  try {
    await follow(getStream(`/api/run/attach?rid=${encodeURIComponent(j.run_id)}&from=${j.events}`, { signal: ctrl?.signal }), g);
  } catch (e) {
    if (g === gen && !isAbort(e)) dispatch({ type: "local/note", level: "err", text: "Lỗi: " + errMsg(e) }, true);
  }
  if (g === gen) endRun();
}

// Đổi phiên (mở phiên khác, phiên mới, mở lại phiên): ngắt lượt đang theo dõi, xoá phần chạy, theo dõi lượt của phiên mới nếu có.
useApp.subscribe((s, prev) => {
  if (s.current === prev.current || syncing) return;
  detach();
  dispatch({ type: "local/reset" }, true);
  if (s.current.sessionId) void attachActive(s.current.sessionId);
});
