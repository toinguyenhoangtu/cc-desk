import { describe, expect, it } from "vitest";
import type { ActiveRun, SessionSummary } from "@/types/api";
import { DONE_CAP, buildColumns } from "./boardData";
const s = (id: string, mtime: number, kind?: string): SessionSummary => ({ id, title: id, cwd: "/p", mtime, ...(kind && { kind }) });
const col = (cols: ReturnType<typeof buildColumns>, st: string) => cols.find((c) => c.status === st)!;
describe("buildColumns", () => {
  const list = [s("a", 1), s("b", 5), s("c", 3), s("d", 9), s("e", 2, "eval")];
  const statuses = { a: "run", b: "ask", c: "error" } as const;
  it("chia theo trạng thái, còn lại là Xong mới nhất trước", () => {
    const c = buildColumns(list, statuses, [], false);
    expect(c.map((x) => x.status)).toEqual(["run", "ask", "done", "error"]);
    expect(col(c, "run").items.map((i) => i.session.id)).toEqual(["a"]);
    expect(col(c, "ask").items.map((i) => i.session.id)).toEqual(["b"]);
    expect(col(c, "error").items.map((i) => i.session.id)).toEqual(["c"]);
    expect(col(c, "done").items.map((i) => i.session.id)).toEqual(["d"]);
  });
  it("phiên tự động chỉ hiện khi showBg", () => {
    expect(col(buildColumns(list, statuses, [], true), "done").items.map((i) => i.session.id)).toEqual(["d", "e"]);
  });
  it("cột Xong giới hạn 20, total vẫn đủ, mở rộng thì hiện hết", () => {
    const many = Array.from({ length: 25 }, (_, i) => s("x" + i, i));
    const c = col(buildColumns(many, {}, [], false), "done");
    expect(c.items).toHaveLength(DONE_CAP);
    expect(c.total).toBe(25);
    expect(c.items[0].session.id).toBe("x24");
    expect(col(buildColumns(many, {}, [], false, true), "done").items).toHaveLength(25);
  });
  it("model chỉ lấy khi lượt chạy khớp có model", () => {
    const runs = [
      { run_id: "1", session_id: "a", cwd: "/p", source: "ui", running: true, events: 0, asks: [], model: "kr/x" },
      { run_id: "2", session_id: "b", cwd: "/p", source: "ui", running: true, events: 0, asks: [] },
    ] as ActiveRun[];
    const c = buildColumns(list, statuses, runs, false);
    expect(col(c, "run").items[0].model).toBe("kr/x");
    expect("model" in col(c, "ask").items[0]).toBe(false);
  });
});
