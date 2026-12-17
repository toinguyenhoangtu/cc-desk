import { describe, expect, it } from "vitest";
import type { SessionSummary, StatsDay, StatsInfo } from "@/types/api";
import {
  costDelta, dayKey, dayLabel, deltaText, formatMoney, noApprovals, noCostData, noRuns, sessionsPerDay, sessionsToday, statusBreakdown,
} from "./dashboardData";

const NOW = new Date(2026, 4, 31, 15, 0, 0); // 31/05/2026 15:00 giờ máy
const at = (daysAgo: number, h = 10) => new Date(2026, 4, 31 - daysAgo, h, 0, 0).getTime() / 1000;
const sess = (id: string, mtime: number, kind?: string): SessionSummary => ({ id, title: id, cwd: "/p", mtime, ...(kind && { kind }) });
const day = (date: string, cost: number, requests = cost > 0 ? 1 : 0, runs = 0): StatsDay => ({
  date, kiro_cost: cost, kiro_requests: requests, kiro_prompt_tokens: 0, runs,
});

describe("sessionsToday", () => {
  it("lấy phiên từ 0h hôm nay, bỏ phiên tự động", () => {
    const list = [sess("a", at(0, 0)), sess("b", at(0, 9)), sess("c", at(1, 23)), sess("d", at(0, 9), "eval")];
    expect(sessionsToday(list, NOW).map((s) => s.id)).toEqual(["a", "b"]);
  });
});

describe("statusBreakdown", () => {
  it("phiên không có trạng thái tính là Xong", () => {
    const today = [sess("a", 1), sess("b", 1), sess("c", 1), sess("d", 1)];
    expect(statusBreakdown(today, { a: "run", b: "ask", zzz: "error" })).toEqual({ run: 1, ask: 1, error: 0, done: 2 });
  });
});

describe("sessionsPerDay", () => {
  it("7 ngày cũ → mới, đếm theo ngày địa phương, bỏ phiên tự động", () => {
    const list = [sess("a", at(0)), sess("b", at(0, 1)), sess("c", at(2)), sess("d", at(6)), sess("e", at(7)), sess("f", at(0), "worker")];
    const r = sessionsPerDay(list, NOW);
    expect(r).toHaveLength(7);
    expect(r[6]).toEqual({ key: "2026-05-31", count: 2 });
    expect(r[4].count).toBe(1);
    expect(r[0]).toEqual({ key: "2026-05-25", count: 1 });
    expect(r.reduce((a, d) => a + d.count, 0)).toBe(4);
  });
});

describe("costDelta", () => {
  const mk = (costs: number[]) => costs.map((c, i) => day(`2026-05-${pad(i + 1)}`, c));
  const pad = (n: number) => String(n).padStart(2, "0");
  it("so với trung bình 7 ngày đầy đủ trước hôm nay", () => {
    const d = costDelta(mk([9, 9, 1, 1, 1, 1, 1, 1, 1, 6]), 6);
    expect(d?.mean).toBeCloseTo(1, 5); // 7 ngày trước hôm nay: 1,1,1,1,1,1,1
    expect(d?.pct).toBeCloseTo(500, 5);
  });
  it("ngày không có dữ liệu vẫn tính vào trung bình khi đủ 3 ngày có dữ liệu", () => {
    const d = costDelta(mk([0, 0, 0, 0, 3, 3, 4, 2]), 5);
    expect(d?.mean).toBeCloseTo(10 / 7, 5);
  });
  it("null khi dưới 3 ngày trước đó có dữ liệu", () => {
    expect(costDelta(mk([0, 0, 0, 0, 0, 2, 2, 5]), 5)).toBeNull();
  });
  it("null khi trung bình bằng 0 hoặc chỉ có hôm nay", () => {
    expect(costDelta(mk([0, 0, 0, 0, 5]), 5)).toBeNull();
    expect(costDelta(mk([5]), 5)).toBeNull();
  });
});

describe("trạng thái rỗng", () => {
  const base: StatsInfo = { days: [day("2026-05-30", 0), day("2026-05-31", 0)], models: [], approvals: { allow: 0, deny: 0, top: [] }, router: { kiro_cost: 0, kiro_requests: 0 } };
  it("không có dữ liệu Kiro / lượt chạy / quyền", () => {
    expect(noCostData(base)).toBe(true);
    expect(noRuns(base)).toBe(true);
    expect(noApprovals(base)).toBe(true);
  });
  it("có dữ liệu thì không rỗng; router null luôn là rỗng", () => {
    const full: StatsInfo = { ...base, days: [day("2026-05-31", 1.5, 2, 3)], approvals: { allow: 1, deny: 0, top: [] } };
    expect(noCostData(full)).toBe(false);
    expect(noRuns(full)).toBe(false);
    expect(noApprovals(full)).toBe(false);
    expect(noCostData({ ...full, router: null })).toBe(true);
  });
});

describe("định dạng", () => {
  it("nhãn ngày, phần trăm, tiền", () => {
    expect(dayKey(new Date(2026, 0, 5))).toBe("2026-01-05");
    expect(dayLabel("2026-05-31")).toBe("31/05");
    expect(deltaText(12.4)).toBe("+12%");
    expect(deltaText(-30.6)).toBe("-31%");
    expect(formatMoney(2.5)).toBe("$2.50");
    expect(formatMoney(123.4)).toBe("$123");
  });
});
