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
  it("board với status và view hợp lệ", () => {
    expect(parseHash("#/board")).toEqual({ name: "board" });
    expect(parseHash("#/board?status=ask&view=board")).toEqual({ name: "board", status: "ask", view: "board" });
    expect(parseHash("#/board?view=list")).toEqual({ name: "board", view: "list" });
  });
  it("bỏ status/view không hợp lệ", () => {
    expect(parseHash("#/board?status=xyz&view=grid")).toEqual({ name: "board" });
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
      { name: "board" },
      { name: "board", status: "error", view: "list" },
    ] as const) {
      expect(parseHash(routeHref(r))).toEqual(r);
    }
  });
  it("navigate đổi location.hash", () => {
    navigate({ name: "board", status: "run" });
    expect(window.location.hash).toBe("#/board?status=run");
    navigate({ name: "chat" });
    expect(window.location.hash).toBe("#/");
  });
});
