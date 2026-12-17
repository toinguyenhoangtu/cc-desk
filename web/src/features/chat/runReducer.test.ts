import { describe, expect, it } from "vitest";
import { initialRunState, pendingPermissions, runReducer, type RunAction, type RunState } from "./runReducer";

const run = (events: RunAction[], s: RunState = initialRunState()) => events.reduce(runReducer, s);
const begin: RunAction = { type: "local/begin", now: 1000, sessionId: null };

describe("runReducer", () => {
  it("run sets runId/from; every other event counts toward from", () => {
    const s = run([begin, { type: "run", run_id: "r1", from: 5 }, { type: "system", subtype: "status" }, { type: "ccd_note", text: "x" }]);
    expect(s.runId).toBe("r1");
    expect(s.from).toBe(7);
  });

  it("system/init sets sessionId and model", () => {
    const s = run([begin, { type: "system", subtype: "init", session_id: "sess-1", model: "kr/claude-sonnet-5.5" }]);
    expect(s.sessionId).toBe("sess-1");
    expect(s.model).toBe("kr/claude-sonnet-5.5");
  });

  it("init from a subagent is ignored", () => {
    const s = run([begin, { type: "system", subtype: "init", session_id: "sub", model: "x", parent_tool_use_id: "t1" }]);
    expect(s.sessionId).toBeNull();
    expect(s.model).toBe("");
  });

  it("text deltas then assistant final produce one assistant item", () => {
    const s = run([
      begin,
      { type: "stream_event", event: { type: "message_start" } },
      { type: "stream_event", event: { type: "content_block_start", index: 0, content_block: { type: "text" } } },
      { type: "stream_event", event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "Xin " } } },
      { type: "stream_event", event: { type: "content_block_delta", index: 0, delta: { type: "text_delta", text: "chào" } } },
    ]);
    const live = s.items.filter((i) => i.kind === "assistant");
    expect(live).toHaveLength(1);
    expect(live[0]).toMatchObject({ text: "Xin chào", live: true });
    const f = runReducer(s, { type: "assistant", message: { content: [{ type: "text", text: "Xin chào!" }] } });
    const items = f.items.filter((i) => i.kind === "assistant");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ text: "Xin chào!", live: false });
  });

  it("assistant text without streaming adds an item", () => {
    const s = run([begin, { type: "assistant", message: { content: [{ type: "text", text: "OK" }] } }]);
    expect(s.items).toEqual([expect.objectContaining({ kind: "assistant", text: "OK", live: false })]);
  });

  it("tool_use + tool_result ok / fail", () => {
    const s = run([
      begin,
      { type: "assistant", message: { content: [{ type: "tool_use", id: "t1", name: "Bash", input: { command: "ls -la" } }] } },
      { type: "assistant", message: { content: [{ type: "tool_use", id: "t2", name: "Read", input: { file_path: "/x/a.ts" } }] } },
      { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t1" }] } },
      { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "t2", is_error: true, content: "không có file" }] } },
    ]);
    const tools = s.items.filter((i) => i.kind === "tool");
    expect(tools).toEqual([
      expect.objectContaining({ id: "t1", name: "Bash", summary: "ls -la", status: "ok" }),
      expect.objectContaining({ id: "t2", summary: "/x/a.ts", status: "fail" }),
    ]);
    expect(s.items.at(-1)).toMatchObject({ kind: "note", level: "warn", text: "⚠ không có file" });
  });

  it("streamed tool_use gets its summary from input_json_delta and is updated by the final assistant", () => {
    const s = run([
      begin,
      { type: "stream_event", event: { type: "content_block_start", index: 1, content_block: { type: "tool_use", id: "t9", name: "Grep" } } },
      { type: "stream_event", event: { type: "content_block_delta", index: 1, delta: { type: "input_json_delta", partial_json: '{"pattern": "foo' } } },
    ]);
    expect(s.items[0]).toMatchObject({ kind: "tool", id: "t9", summary: "foo", status: "run" });
    expect(s.activity).toBe("Đang tìm: foo");
    const f = runReducer(s, { type: "assistant", message: { content: [{ type: "tool_use", id: "t9", name: "Grep", input: { pattern: "foobar" } }] } });
    expect(f.items.filter((i) => i.kind === "tool")).toHaveLength(1);
    expect(f.items[0]).toMatchObject({ summary: "foobar" });
  });

  it("Write tool result adds the touched path; failed write does not", () => {
    const s = run([
      begin,
      { type: "assistant", message: { content: [{ type: "tool_use", id: "w1", name: "Write", input: { file_path: "/p/hello.md", content: "# Xin chào" } }] } },
      { type: "assistant", message: { content: [{ type: "tool_use", id: "w2", name: "Edit", input: { file_path: "/p/bad.md" } }] } },
      { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "w1" }] } },
      { type: "user", message: { content: [{ type: "tool_result", tool_use_id: "w2", is_error: true, content: [{ text: "lỗi" }] }] } },
    ]);
    expect(s.touched).toEqual(["/p/hello.md"]);
    expect(s.pendingWrites).toEqual({});
  });

  it("subagent events only add indented tool lines", () => {
    const s = run([
      begin,
      { type: "assistant", parent_tool_use_id: "task1", message: { content: [{ type: "text", text: "sub text" }, { type: "tool_use", id: "s1", name: "Read", input: { file_path: "/a" } }] } },
    ]);
    expect(s.items).toEqual([expect.objectContaining({ kind: "tool", id: "s1", sub: true })]);
  });

  it("control_request → pending permission, ccd_answered → done", () => {
    const req = { subtype: "can_use_tool", tool_name: "Bash", input: { command: "rm x" } };
    let s = run([begin, { type: "control_request", request_id: "q1", request: req }]);
    expect(pendingPermissions(s)).toHaveLength(1);
    expect(s.items[0]).toMatchObject({ kind: "permission", requestId: "q1", state: "pending" });
    expect(s.activity).toBe("⏸ Chờ anh cho phép: Bash");
    s = runReducer(s, { type: "ccd_answered", request_id: "q1", decision: "allow", via: "web" });
    expect(pendingPermissions(s)).toHaveLength(0);
    expect(s.items[0]).toMatchObject({ state: "done", outcome: "đã trả lời ở tab khác: ✓ cho phép" });
  });

  it("local answer marks the card done and a later ccd_answered keeps that outcome", () => {
    let s = run([begin, { type: "control_request", request_id: "q1", request: { subtype: "can_use_tool", tool_name: "Write" } }]);
    s = run([{ type: "local/perm", requestId: "q1", outcome: "✓ Đã cho phép" }, { type: "ccd_answered", request_id: "q1", decision: "allow" }], s);
    expect(s.items[0]).toMatchObject({ state: "done", outcome: "✓ Đã cho phép" });
  });

  it("control_cancel_request and run end close pending cards", () => {
    let s = run([
      begin,
      { type: "control_request", request_id: "a", request: { subtype: "can_use_tool", tool_name: "Bash" } },
      { type: "control_request", request_id: "b", request: { subtype: "can_use_tool", tool_name: "Bash" } },
      { type: "control_cancel_request", request_id: "a" },
    ]);
    expect(s.items[0]).toMatchObject({ state: "done", outcome: "Claude đã huỷ câu hỏi này" });
    s = runReducer(s, { type: "local/end" });
    expect(s.items[1]).toMatchObject({ state: "done", outcome: "lượt chạy đã kết thúc" });
    expect(s.running).toBe(false);
  });

  it("exit 143 → 'Đã dừng.' and finalizes live text/tools on end", () => {
    let s = run([
      begin,
      { type: "stream_event", event: { type: "content_block_start", index: 0, content_block: { type: "text" } } },
      { type: "assistant", message: { content: [{ type: "tool_use", id: "t1", name: "Bash", input: { command: "sleep 99" } }] } },
      { type: "exit", code: 143 },
    ]);
    expect(s.exited).toBe(true);
    expect(s.items.at(-1)).toMatchObject({ kind: "note", text: "Đã dừng." });
    s = runReducer(s, { type: "local/end" });
    expect(s.items.find((i) => i.kind === "assistant")).toMatchObject({ live: false });
    expect(s.items.find((i) => i.kind === "tool")).toMatchObject({ status: "fail" });
  });

  it("exit with non-zero code and stderr adds an error note", () => {
    const s = run([begin, { type: "exit", code: 1, stderr: "boom" }]);
    expect(s.items.at(-1)).toMatchObject({ kind: "note", level: "err", text: "boom" });
  });

  it("result builds the status line", () => {
    const s = run([begin, { type: "result", session_id: "s9", duration_ms: 2500, num_turns: 3, usage: { output_tokens: 1500 }, total_cost_usd: 0.0123 }]);
    expect(s.status).toBe("Xong · 2.5s · 3 lượt · ↓ 1.5k tokens · $0.012");
    expect(s.sessionId).toBe("s9");
  });

  it("failed: result lỗi, thoát lỗi không có result, lỗi gửi; dừng tay và lượt mới thì không", () => {
    expect(run([begin, { type: "result", is_error: true, result: "x" }]).failed).toBe(true);
    expect(run([begin, { type: "result" }, { type: "exit", code: 1 }]).failed).toBe(false);
    expect(run([begin, { type: "exit", code: 1 }]).failed).toBe(true);
    expect(run([begin, { type: "exit", code: 143 }]).failed).toBe(false);
    expect(run([begin, { type: "local/note", level: "err", text: "Lỗi: mất mạng" }]).failed).toBe(true);
    expect(run([begin, { type: "result", is_error: true }, begin]).failed).toBe(false);
  });
  it("ccd_continue sets next and local/next switches run id", () => {
    let s = run([begin, { type: "run", run_id: "r1" }, { type: "ccd_continue", run_id: "r2", account: "b" }, { type: "exit", code: 0 }]);
    expect(s.next).toBe("r2");
    s = runReducer(s, { type: "local/next" });
    expect(s).toMatchObject({ runId: "r2", from: 0, exited: false, next: null });
  });

  it("inject: my queued bubble gets the id, ack marks it received", () => {
    let s = run([begin, { type: "local/user", text: "thêm", mine: true }, { type: "local/injected", text: "thêm", id: "i1" }]);
    s = run([{ type: "ccd_inject", id: "i1", text: "thêm" }, { type: "ccd_inject_ack", id: "i1" }], s);
    const users = s.items.filter((i) => i.kind === "user");
    expect(users).toHaveLength(1);
    expect(users[0]).toMatchObject({ injId: "i1", ok: true, queue: "✓ claude đã nhận" });
  });
});
