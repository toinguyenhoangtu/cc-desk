// Bộ xử lý sự kiện lượt chạy (thuần): cùng ngữ nghĩa với onEvent / onStream của giao diện cũ (index.html).
// Sự kiện server đến từ NDJSON của /api/run và /api/run/attach; hành động "local/*" do giao diện phát ra.
import type { PermRequest } from "@/types/api";

export type { PermRequest };

export type NoteLevel = "info" | "warn" | "err";
export type ToolStatus = "run" | "ok" | "fail";


export type Item =
  | { kind: "user"; key: string; text: string; injId?: string; mine?: boolean; ok?: boolean; queue?: string }
  | { kind: "assistant"; key: string; text: string; live: boolean }
  | { kind: "thinking"; key: string; text: string; done: boolean }
  | { kind: "tool"; key: string; id: string; name: string; summary: string; status: ToolStatus; sub: boolean }
  | { kind: "note"; key: string; level: NoteLevel; text: string }
  | {
      kind: "permission";
      key: string;
      requestId: string;
      request: PermRequest;
      sub: boolean;
      state: "pending" | "done";
      outcome?: string;
    };

type Block =
  | { type: "text"; key: string }
  | { type: "thinking"; key: string | null }
  | { type: "tool"; key: string; id: string; name: string; json: string };

export interface RunState {
  items: Item[];
  seq: number;
  running: boolean;
  runId: string | null;
  sessionId: string | null;
  model: string;
  from: number;
  exited: boolean;
  next: string | null;
  status: string;
  activity: string;
  t0: number;
  outTok: number;
  msgTok: number;
  est: number;
  blocks: Record<number, Block>;
  pendingWrites: Record<string, string>;
  touched: string[];
  acked: string[];
  /** Lượt này hỏng (result báo lỗi, claude thoát lỗi, không gửi được lên server). Dừng tay không tính. */
  failed: boolean;
}

interface ContentBlock {
  type: string;
  id?: string;
  name?: string;
  text?: string;
  input?: Record<string, unknown>;
  tool_use_id?: string;
  is_error?: boolean;
  content?: unknown;
}
interface StreamEvent {
  type: string;
  index?: number;
  content_block?: ContentBlock;
  delta?: { type?: string; text?: string; thinking?: string; partial_json?: string };
  usage?: { output_tokens?: number };
}
export interface ServerEvent {
  type: string;
  subtype?: string;
  parent_tool_use_id?: string | null;
  run_id?: string;
  from?: number;
  session_id?: string;
  model?: string;
  status?: string;
  compact_metadata?: { pre_tokens?: number; post_tokens?: number };
  event?: StreamEvent;
  message?: { content?: ContentBlock[] };
  request_id?: string;
  request?: PermRequest;
  decision?: string;
  via?: string;
  text?: string;
  level?: string;
  id?: string;
  account?: string;
  path?: string;
  is_error?: boolean;
  result?: string;
  duration_ms?: number;
  num_turns?: number;
  usage?: { output_tokens?: number };
  total_cost_usd?: number;
  permission_denials?: { tool_name: string }[];
  code?: number | null;
  stderr?: string;
}

export type LocalAction =
  | { type: "local/begin"; now: number; sessionId: string | null; runId?: string | null }
  | { type: "local/next" }
  | { type: "local/end" }
  | { type: "local/detach" }
  | { type: "local/reset" }
  | { type: "local/user"; text: string; mine?: boolean }
  | { type: "local/note"; level: NoteLevel; text: string }
  | { type: "local/raw"; text: string }
  | { type: "local/ask"; requestId: string; request: PermRequest }
  | { type: "local/perm"; requestId: string; outcome: string; deny?: boolean }
  | { type: "local/injected"; text: string; id: string }
  | { type: "local/inject-failed"; text: string }
  | { type: "local/activity"; text: string };

export type RunAction = ServerEvent | LocalAction;

export function initialRunState(): RunState {
  return {
    items: [], seq: 0, running: false, runId: null, sessionId: null, model: "", from: 0, exited: false,
    next: null, status: "", activity: "", t0: 0, outTok: 0, msgTok: 0, est: 0, blocks: {},
    pendingWrites: {}, touched: [], acked: [], failed: false,
  };
}

const EDIT_TOOLS = ["Write", "Edit", "MultiEdit", "NotebookEdit"];
const ACT_VERB: Record<string, string> = {
  Read: "Đang đọc", Write: "Đang ghi", Edit: "Đang sửa", MultiEdit: "Đang sửa", Bash: "Đang chạy",
  Grep: "Đang tìm", Glob: "Đang tìm file", WebFetch: "Đang tải", WebSearch: "Đang tìm web",
  Task: "Subagent", Agent: "Subagent", TodoWrite: "Cập nhật todo",
};
export const actOf = (name: string, sum: string) => `${ACT_VERB[name] || name}${sum ? ": " + sum : "…"}`;

export function toolSummary(i?: Record<string, unknown>): string {
  const o = i || {};
  const v = o.file_path || o.notebook_path || o.command || o.pattern || o.url || o.query || o.path || o.description || o.prompt || "";
  return String(v).replace(/\s+/g, " ").slice(0, 160);
}

export const fmtTok = (n: number) => (n >= 1000 ? (n / 1000).toFixed(1) + "k" : String(n));

// ---- tiện ích bất biến
type DistOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
function push(s: RunState, item: DistOmit<Item, "key">): RunState {
  const key = `k${s.seq}`;
  return { ...s, seq: s.seq + 1, items: [...s.items, { ...item, key } as Item] };
}
function patch(s: RunState, pred: (it: Item) => boolean, fn: (it: Item) => Item): RunState {
  let hit = false;
  const items = s.items.map((it) => {
    if (hit || !pred(it)) return it;
    hit = true;
    return fn(it);
  });
  return hit ? { ...s, items } : s;
}
function patchAll(s: RunState, pred: (it: Item) => boolean, fn: (it: Item) => Item): RunState {
  if (!s.items.some(pred)) return s;
  return { ...s, items: s.items.map((it) => (pred(it) ? fn(it) : it)) };
}
const note = (s: RunState, level: NoteLevel, text: string) => push(s, { kind: "note", level, text });
const estTok = (s: RunState, t: string): RunState => {
  const est = s.est + t.length / 3.5;
  return { ...s, est, msgTok: Math.max(s.msgTok, Math.round(est)) };
};
const isPendingPerm = (id: string) => (it: Item) => it.kind === "permission" && it.requestId === id && it.state === "pending";
const doneWith = (outcome: string) => (it: Item) => ({ ...it, state: "done", outcome }) as Item;

/** Bị dừng / chuyển lượt: giữ phần chữ đã nhận, tool đang chạy coi như hỏng. */
function finalizeLive(s: RunState): RunState {
  let r = patchAll(s, (it) => it.kind === "assistant" && it.live, (it) => ({ ...it, live: false }) as Item);
  r = patchAll(r, (it) => it.kind === "tool" && it.status === "run", (it) => ({ ...it, status: "fail" }) as Item);
  return r;
}

function addPermission(s: RunState, requestId: string, request: PermRequest): RunState {
  if (s.items.some((it) => it.kind === "permission" && it.requestId === requestId)) return s;
  const name = request.display_name || request.tool_name || "tool";
  const r = push(s, { kind: "permission", requestId, request, sub: !!request.agent_id, state: "pending" });
  return { ...r, activity: `⏸ Chờ anh cho phép: ${name}` };
}

function onStream(s: RunState, se: StreamEvent, sub: boolean): RunState {
  if (sub) {
    if (se.type === "content_block_start" && se.content_block?.type === "tool_use")
      return { ...s, activity: `Subagent → ${se.content_block.name}…` };
    return s;
  }
  const k = se.index ?? 0;
  switch (se.type) {
    case "message_start":
      return { ...s, outTok: s.outTok + s.msgTok, msgTok: 0, est: 0, blocks: {}, activity: "Đang suy nghĩ…" };
    case "content_block_start": {
      const b = se.content_block || { type: "" };
      if (b.type === "text") {
        const r = push(s, { kind: "assistant", text: "", live: true });
        return { ...r, blocks: { ...r.blocks, [k]: { type: "text", key: `k${s.seq}` } }, activity: "Đang viết…" };
      }
      if (b.type === "thinking") return { ...s, blocks: { ...s.blocks, [k]: { type: "thinking", key: null } }, activity: "Đang suy nghĩ…" };
      if (b.type === "tool_use") {
        const id = b.id || "", name = b.name || "tool";
        const r = push(s, { kind: "tool", id, name, summary: "", status: "run", sub: false });
        return { ...r, blocks: { ...r.blocks, [k]: { type: "tool", key: `k${s.seq}`, id, name, json: "" } }, activity: `Chuẩn bị ${name}…` };
      }
      return s;
    }
    case "content_block_delta": {
      const bl = s.blocks[k], dl = se.delta || {};
      if (!bl) return s;
      if (dl.type === "text_delta" && bl.type === "text") {
        const t = dl.text || "";
        return estTok(patch(s, (it) => it.key === bl.key, (it) => ({ ...it, text: (it as { text: string }).text + t }) as Item), t);
      }
      if (dl.type === "thinking_delta" && dl.thinking && bl.type === "thinking") {
        let r = s, key = bl.key;
        if (!key) {
          key = `k${s.seq}`;
          r = push(s, { kind: "thinking", text: "", done: false });
          r = { ...r, blocks: { ...r.blocks, [k]: { type: "thinking", key } } };
        }
        const t = dl.thinking;
        return estTok(patch(r, (it) => it.key === key, (it) => ({ ...it, text: (it as { text: string }).text + t }) as Item), t);
      }
      if (dl.type === "input_json_delta" && bl.type === "tool") {
        const json = bl.json + (dl.partial_json || "");
        let r = estTok({ ...s, blocks: { ...s.blocks, [k]: { ...bl, json } } }, dl.partial_json || "");
        const m = /"(?:file_path|command|pattern|url|query|path|description)"\s*:\s*"((?:[^"\\]|\\.)*)/.exec(json);
        if (m) {
          const sm = m[1].replace(/\\n/g, " ").replace(/\\(.)/g, "$1").slice(0, 160);
          r = patch(r, (it) => it.key === bl.key, (it) => ({ ...it, summary: sm }) as Item);
          r = { ...r, activity: actOf(bl.name, sm) };
        }
        return r;
      }
      return s;
    }
    case "content_block_stop": {
      const bl = s.blocks[k];
      if (bl?.type === "thinking" && bl.key) return patch(s, (it) => it.key === bl.key, (it) => ({ ...it, done: true }) as Item);
      return s;
    }
    case "message_delta":
      return se.usage?.output_tokens ? { ...s, msgTok: se.usage.output_tokens } : s;
  }
  return s;
}

function resultText(c: unknown): string {
  return Array.isArray(c) ? c.map((x: { text?: string }) => x?.text || "").join(" ") : String(c || "");
}

function onServer(s0: RunState, ev: ServerEvent): RunState {
  const sub = !!ev.parent_tool_use_id;
  let s = ev.type === "run" ? s0 : { ...s0, from: s0.from + 1 };
  switch (ev.type) {
    case "run":
      return { ...s, runId: ev.run_id || s.runId, from: ev.from || 0 };
    case "ccd_answered": {
      const id = ev.request_id || "";
      if (!s.items.some(isPendingPerm(id))) return s;
      const what = ev.decision === "deny" ? "✗ từ chối" + (ev.message ? `: ${ev.message}` : "") : ev.decision === "always" ? "✓ luôn cho phép" : "✓ cho phép";
      const outcome = (ev.via === "telegram" ? "đã trả lời qua Telegram: " : "đã trả lời ở tab khác: ") + what;
      s = patch(s, isPendingPerm(id), doneWith(outcome));
      return { ...s, activity: ev.decision === "deny" ? "Đang suy nghĩ…" : "Đang chạy…" };
    }
    case "ccd_note":
      return note(s, ev.level === "err" ? "err" : "warn", ev.text || "");
    case "ccd_inject": {
      const id = ev.id || "", text = ev.text || "";
      if (s.items.some((it) => it.kind === "user" && it.injId === id)) return s;
      const ok = s.acked.includes(id);
      const queue = ok ? "✓ claude đã nhận" : "⏳ đã xếp hàng · claude nhận sau bước đang chạy";
      const mine = (it: Item) => it.kind === "user" && !!it.mine && it.text === text;
      if (s.items.some(mine)) return patch(s, mine, (it) => ({ ...it, injId: id, mine: false, ok, queue }) as Item);
      return push(s, { kind: "user", text, injId: id, ok, queue });
    }
    case "ccd_inject_ack": {
      const id = ev.id || "";
      s = { ...s, acked: [...s.acked, id], activity: "Đang suy nghĩ…" };
      return patch(s, (it) => it.kind === "user" && it.injId === id, (it) => ({ ...it, ok: true, queue: "✓ claude đã nhận" }) as Item);
    }
    case "ccd_continue":
      s = { ...s, next: ev.run_id || null };
      return note(s, "warn", `🔁 Sắp hết hạn mức: đã chuyển sang tài khoản ${ev.account || ""} và chạy tiếp phiên này.`);
    case "ccd_handoff":
      return note(s, "warn", `📝 Bản bàn giao: ${ev.path || ""}`);
    case "system":
      if (ev.subtype === "status" && ev.status === "compacting") return { ...s, activity: "🗜 Đang nén ngữ cảnh (phiên dài mất 1–2 phút)…" };
      if (ev.subtype === "compact_boundary" && !sub) {
        const m = ev.compact_metadata || {};
        return note(s, "info", `🗜 Đã nén ngữ cảnh${m.pre_tokens ? `: ${fmtTok(m.pre_tokens)} → ${fmtTok(m.post_tokens || 0)} token` : ""}`);
      }
      if (ev.subtype === "init" && !sub)
        return { ...s, sessionId: ev.session_id || s.sessionId, model: ev.model || s.model, activity: "Đang suy nghĩ… · " + (ev.model || "") };
      return s;
    case "stream_event":
      return onStream(s, ev.event || { type: "" }, sub);
    case "assistant":
      for (const b of ev.message?.content || []) {
        if (b.type === "text" && (b.text || "").trim()) {
          if (sub) continue;
          const text = b.text || "";
          const live = (it: Item) => it.kind === "assistant" && it.live;
          s = s.items.some(live)
            ? patch(s, live, (it) => ({ ...it, text, live: false }) as Item)
            : push(s, { kind: "assistant", text, live: false });
        } else if (b.type === "tool_use") {
          const id = b.id || "", name = b.name || "tool", sm = toolSummary(b.input);
          const mine = (it: Item) => it.kind === "tool" && it.id === id;
          s = s.items.some(mine)
            ? patch(s, mine, (it) => ({ ...it, summary: sm }) as Item)
            : push(s, { kind: "tool", id, name, summary: sm, status: "run", sub });
          s = { ...s, activity: (sub ? "Subagent → " : "") + actOf(name, sm) };
          const fp = (b.input?.file_path || b.input?.notebook_path) as string | undefined;
          if (fp && EDIT_TOOLS.includes(name)) s = { ...s, pendingWrites: { ...s.pendingWrites, [id]: fp } };
        }
      }
      return s;
    case "user":
      for (const b of ev.message?.content || []) {
        if (b.type !== "tool_result") continue;
        const id = b.tool_use_id || "";
        s = patch(s, (it) => it.kind === "tool" && it.id === id, (it) => ({ ...it, status: b.is_error ? "fail" : "ok" }) as Item);
        const fp = s.pendingWrites[id];
        if (fp) {
          const pendingWrites = { ...s.pendingWrites };
          delete pendingWrites[id];
          s = { ...s, pendingWrites };
        }
        if (b.is_error && !sub) s = note(s, "warn", "⚠ " + resultText(b.content).slice(0, 400));
        else if (fp && !b.is_error) s = { ...s, touched: [fp, ...s.touched.filter((x) => x !== fp)] };
      }
      return sub ? s : { ...s, activity: "Đang suy nghĩ…" };
    case "result": {
      s = { ...s, sessionId: ev.session_id || s.sessionId, outTok: s.outTok + s.msgTok, msgTok: 0 };
      const status =
        `${ev.is_error ? "Lỗi" : "Xong"} · ${((ev.duration_ms || 0) / 1000).toFixed(1)}s · ${ev.num_turns || 0} lượt` +
        (ev.usage?.output_tokens ? ` · ↓ ${fmtTok(ev.usage.output_tokens)} tokens` : "") +
        (ev.total_cost_usd ? ` · $${ev.total_cost_usd.toFixed(3)}` : "");
      s = { ...s, status, failed: !!ev.is_error };
      if (ev.is_error && ev.result) s = note(s, "err", ev.result);
      if (ev.permission_denials?.length)
        s = note(s, "warn",
          "Bị chặn quyền: " + [...new Set(ev.permission_denials.map((p) => p.tool_name))].join(", ") +
            " → đổi chế độ quyền hoặc thêm allowed_tools trong config.json");
      return s;
    }
    case "control_request":
      return ev.request?.subtype === "can_use_tool" ? addPermission(s, ev.request_id || "", ev.request) : s;
    case "control_cancel_request":
      return patch(s, isPendingPerm(ev.request_id || ""), doneWith("Claude đã huỷ câu hỏi này"));
    case "exit":
      s = { ...s, exited: true };
      if (ev.code === 143 || ev.code === -15) return note(s, "warn", "Đã dừng.");
      if (ev.code !== 0 && ev.code != null && !s.status) s = { ...s, failed: true }; // thoát lỗi mà không có result
      if (ev.code !== 0 && ev.code != null && ev.stderr) return note(s, "err", ev.stderr);
      return s;
  }
  return s;
}

function onLocal(s: RunState, a: LocalAction): RunState {
  switch (a.type) {
    case "local/begin":
      return {
        ...s, running: true, t0: a.now, outTok: 0, msgTok: 0, est: 0, blocks: {}, acked: [], status: "",
        activity: "Đang khởi động claude…", from: 0, exited: false, next: null, failed: false,
        sessionId: a.sessionId, runId: a.runId ?? null,
      };
    case "local/next":
      return { ...finalizeLive(s), runId: s.next, from: 0, exited: false, next: null, failed: false };
    case "local/end": {
      let r = patchAll(s, (it) => it.kind === "permission" && it.state === "pending", doneWith("lượt chạy đã kết thúc"));
      r = patchAll(r, (it) => it.kind === "user" && !!it.injId && !it.ok, (it) => ({ ...it, queue: "⚠ claude chưa nhận tin này, gửi lại nếu cần" }) as Item);
      return { ...finalizeLive(r), running: false, runId: null, activity: "" };
    }
    case "local/detach":
      return { ...finalizeLive(s), running: false, runId: null, activity: "" };
    case "local/reset":
      return initialRunState();
    case "local/user":
      return push(s, a.mine
        ? { kind: "user", text: a.text, mine: true, queue: "⏳ đã xếp hàng · claude nhận sau bước đang chạy" }
        : { kind: "user", text: a.text });
    case "local/note":
      return note(a.level === "err" && s.running ? { ...s, failed: true } : s, a.level, a.text);
    case "local/raw":
      return note({ ...s, from: s.from + 1 }, "info", a.text);
    case "local/ask":
      return addPermission(s, a.requestId, a.request);
    case "local/perm":
      return { ...patch(s, isPendingPerm(a.requestId), doneWith(a.outcome)), activity: a.deny ? "Đang suy nghĩ…" : "Đang chạy…" };
    case "local/injected": {
      const mine = (it: Item) => it.kind === "user" && !!it.mine && it.text === a.text;
      const ok = s.acked.includes(a.id);
      return patch(s, mine, (it) => ({ ...it, mine: false, injId: a.id, ok, queue: ok ? "✓ claude đã nhận" : (it as { queue?: string }).queue }) as Item);
    }
    case "local/inject-failed": {
      const mine = (it: Item) => it.kind === "user" && !!it.mine && it.text === a.text;
      return patch(s, mine, (it) => ({ ...it, mine: false, queue: "⚠ Lượt chạy đã kết thúc, tin này chưa được gửi" }) as Item);
    }
    case "local/activity":
      return { ...s, activity: a.text };
  }
}

export function runReducer(s: RunState, a: RunAction): RunState {
  return a.type.startsWith("local/") ? onLocal(s, a as LocalAction) : onServer(s, a as ServerEvent);
}

export const pendingPermissions = (s: RunState) =>
  s.items.filter((it): it is Extract<Item, { kind: "permission" }> => it.kind === "permission" && it.state === "pending");
