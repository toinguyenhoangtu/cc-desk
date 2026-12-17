import { describe, expect, it } from "vitest";
import { KIND_LABEL, cleanTitle, dayGroup } from "./utils";
describe("dayGroup", () => {
  const now = new Date(2026, 11, 17, 10, 0).getTime();
  it("cùng ngày", () => expect(dayGroup(new Date(2026, 11, 17, 0, 1).getTime(), now)).toBe("Hôm nay"));
  it("hôm qua 23:59", () => expect(dayGroup(new Date(2026, 11, 16, 23, 59).getTime(), now)).toBe("Hôm qua"));
  it("3 ngày", () => expect(dayGroup(new Date(2026, 11, 14, 12).getTime(), now)).toBe("7 ngày qua"));
  it("20 ngày", () => expect(dayGroup(new Date(2026, 10, 27, 12).getTime(), now)).toBe("30 ngày qua"));
  it("60 ngày", () => expect(dayGroup(new Date(2026, 9, 18, 12).getTime(), now)).toBe("Cũ hơn"));
});
describe("cleanTitle / KIND_LABEL", () => {
  it("bỏ markdown", () => expect(cleanTitle("## **Sửa** `app.ts`\n ngay")).toBe("Sửa app.ts ngay"));
  it("nhãn phiên kiểm thử", () => expect(KIND_LABEL.test).toBe("Thử nghiệm"));
});
