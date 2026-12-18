import { beforeEach, describe, expect, it } from "vitest";
import { navigate, parseHash, routeHref } from "./route";
describe("parseHash", () => {
  it("hash rỗng, '#/' hoặc lạ → chat", () => {
    for (const h of ["", "#", "#/", "#/khong-co", "#/chat", "#/dashboard/extra"]) expect(parseHash(h)).toEqual({ name: "chat" });
  });
  it("dashboard và design", () => {
    expect(parseHash("#/dashboard")).toEqual({ name: "dashboard" });
    expect(parseHash("#/design")).toEqual({ name: "design" });
    expect(parseHash("#/Dashboard/")).toEqual({ name: "dashboard" });
  });
  it("#/board là bí danh của dashboard, mặc định tab Board", () => {
    expect(parseHash("#/board")).toEqual({ name: "dashboard", view: "board" });
    expect(parseHash("#/board?status=ask&view=board")).toEqual({ name: "dashboard", status: "ask", view: "board" });
    expect(parseHash("#/board?view=list")).toEqual({ name: "dashboard", view: "list" });
    expect(parseHash("#/dashboard?status=run&view=list")).toEqual({ name: "dashboard", status: "run", view: "list" });
  });
  it("bỏ status/view không hợp lệ", () => {
    expect(parseHash("#/board?status=xyz&view=grid")).toEqual({ name: "dashboard", view: "board" });
    expect(parseHash("#/dashboard?status=xyz")).toEqual({ name: "dashboard" });
  });
});
describe("routeHref / navigate", () => {
  beforeEach(() => {
    window.location.hash = "";
  });
  it("routeHref khớp parseHash", () => {
    for (const r of [
      { name: "chat" },
      { name: "dashboard" },
      { name: "design" },
      { name: "dashboard", status: "error", view: "list" },
    ] as const) {
      expect(parseHash(routeHref(r))).toEqual(r);
    }
  });
  it("navigate đổi location.hash", () => {
    navigate({ name: "dashboard", status: "run" });
    expect(window.location.hash).toBe("#/dashboard?status=run");
    navigate({ name: "chat" });
    expect(window.location.hash).toBe("#/");
  });
});
