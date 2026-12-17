import { describe, expect, it } from "vitest";
import type { ActiveRun, SessionSummary } from "@/types/api";
import {
  AVATAR_COLORS, groupByProject, projectColor, projectInitial, projectName, recentProjects, sessionStatuses,
} from "./projects";

const S = (id: string, cwd: string, mtime: number, kind?: string): SessionSummary => ({ id, cwd, mtime, title: id, kind });
const R = (p: Partial<ActiveRun>): ActiveRun => ({
  run_id: "r", session_id: null, cwd: "/a", source: "web", running: false, events: 0, asks: [], ...p,
});

describe("avatar dự án", () => {
  it("màu cố định theo đường dẫn, nằm trong bảng màu", () => {
    expect(projectColor("/Users/x/cc-desk")).toBe(projectColor("/Users/x/cc-desk"));
    expect(AVATAR_COLORS).toContain(projectColor("/Users/x/cc-desk"));
    const many = new Set(["/a", "/b", "/c", "/d", "/e", "/f", "/g", "/h"].map(projectColor));
    expect(many.size).toBeGreaterThan(2);
  });
  it("chữ đầu bỏ dấu chấm / gạch", () => {
    expect(projectInitial("/w/.kiro")).toBe("K");
    expect(projectInitial("/w/rsa-web/")).toBe("R");
    expect(projectInitial("/w/đơn-hàng")).toBe("Đ");
    expect(projectInitial("")).toBe("K"); // "Không rõ thư mục"
  });
  it("tên dự án", () => {
    expect(projectName("/w/cc-desk/")).toBe("cc-desk");
    expect(projectName("")).toBe("Không rõ thư mục");
  });
});

describe("groupByProject", () => {
  it("nhóm mới nhất trước, trong nhóm mới nhất trước", () => {
    const g = groupByProject([S("1", "/a", 10), S("2", "/b", 30), S("3", "/a", 50), S("4", "/b", 20)]);
    expect(g.map((x) => x.cwd)).toEqual(["/a", "/b"]);
    expect(g[0].items.map((x) => x.id)).toEqual(["3", "1"]);
    expect(g[1].items.map((x) => x.id)).toEqual(["2", "4"]);
    expect(g[0].latest).toBe(50);
  });
});

describe("recentProjects", () => {
  const now = 100 * 86400;
  it("nhiều phiên trong 14 ngày lên trước, bằng nhau thì mới hơn trước, bỏ phiên tự động", () => {
    const ss = [
      S("1", "/a", now - 3600), S("2", "/b", now - 2 * 86400), S("3", "/b", now - 3 * 86400),
      S("4", "/c", now - 60, "eval"), S("5", "/c", now - 60, "eval"), S("6", "/c", now - 60, "eval"),
      S("7", "/d", now - 30 * 86400), S("8", "", now),
    ];
    expect(recentProjects(ss, 4, now)).toEqual(["/b", "/a", "/d"]);
    expect(recentProjects(ss, 1, now)).toEqual(["/b"]);
  });
});

describe("sessionStatuses", () => {
  const idle = { sessionId: null, running: false, pending: 0 };
  it("đang chạy / chờ quyền / lỗi từ server", () => {
    const st = sessionStatuses(
      [
        R({ session_id: "a", running: true }),
        R({ session_id: "b", running: true, asks: [{ request_id: "x", request: {} }] }),
        R({ session_id: "c", running: false, error: true }),
        R({ session_id: "d", running: false, error: false }),
        R({ session_id: null, running: true }),
      ],
      idle,
      {},
    );
    expect(st).toEqual({ a: "run", b: "ask", c: "error" });
  });
  it("lượt mới hơn thắng lượt cũ; lượt đang chạy thắng lượt đã xong", () => {
    expect(sessionStatuses([R({ session_id: "a", started: 1, error: true }), R({ session_id: "a", started: 2 })], idle, {})).toEqual({});
    expect(sessionStatuses([R({ session_id: "a", started: 5, error: true }), R({ session_id: "a", started: 2, running: true })], idle, {}))
      .toEqual({ a: "run" });
  });
  it("lỗi trong tab này, bỏ khi server có lượt mới hơn", () => {
    expect(sessionStatuses([], idle, { a: 5000 })).toEqual({ a: "error" });
    expect(sessionStatuses([R({ session_id: "a", started: 6 })], idle, { a: 5000 })).toEqual({});
    expect(sessionStatuses([R({ session_id: "a", started: 4 })], idle, { a: 5000 })).toEqual({ a: "error" });
  });
  it("lượt tab này đang theo dõi", () => {
    expect(sessionStatuses([], { sessionId: "a", running: true, pending: 0 }, {})).toEqual({ a: "run" });
    expect(sessionStatuses([], { sessionId: "a", running: true, pending: 2 }, { a: 1 })).toEqual({ a: "ask" });
  });
});
