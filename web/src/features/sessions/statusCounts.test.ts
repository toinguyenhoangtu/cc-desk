import { describe, expect, it } from "vitest";
import type { SessionSummary } from "@/types/api";
import { countByStatus } from "./statusCounts";
const S = (id: string, kind?: string): SessionSummary => ({ id, cwd: "/a", title: id, mtime: 1, size: 1, ...(kind ? { kind } : {}) }) as SessionSummary;
describe("countByStatus", () => {
  const sessions = [S("a"), S("b"), S("c"), S("d", "worker")];
  it("đếm theo trạng thái và coi phần còn lại là xong, ẩn phiên tự động", () => {
    expect(countByStatus(sessions, { a: "run", b: "ask" }, false)).toEqual({ run: 1, ask: 1, error: 0, done: 1 });
  });
  it("hiện phiên tự động khi bật showBg", () => {
    expect(countByStatus(sessions, {}, true).done).toBe(4);
  });
  it("trạng thái của phiên không có trong danh sách vẫn được đếm", () => {
    expect(countByStatus([], { x: "error" }, false)).toEqual({ run: 0, ask: 0, error: 1, done: 0 });
  });
});
