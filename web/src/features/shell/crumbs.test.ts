import { describe, expect, it } from "vitest";
import { crumbs } from "./crumbs";
describe("crumbs", () => {
  it("mỗi route có breadcrumb tiếng Việt", () => {
    expect(crumbs({ name: "chat" })).toEqual(["Trò chuyện"]);
    expect(crumbs({ name: "dashboard" })).toEqual(["Tổng quan"]);
    expect(crumbs({ name: "design" })).toEqual(["Design system"]);
    expect(crumbs({ name: "dashboard", status: "ask" })).toEqual(["Tổng quan", "Phiên", "Chờ duyệt"]);
  });
});
