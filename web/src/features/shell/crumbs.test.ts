import { describe, expect, it } from "vitest";
import { crumbs } from "./crumbs";
describe("crumbs", () => {
  it("mỗi route có breadcrumb tiếng Việt", () => {
    expect(crumbs({ name: "chat" })).toEqual(["Trò chuyện"]);
    expect(crumbs({ name: "dashboard" })).toEqual(["Dashboard"]);
    expect(crumbs({ name: "design" })).toEqual(["Design system"]);
    expect(crumbs({ name: "board" })).toEqual(["Phiên"]);
    expect(crumbs({ name: "board", status: "ask" })).toEqual(["Phiên", "Chờ duyệt"]);
  });
});
