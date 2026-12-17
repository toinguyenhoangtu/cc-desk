import { describe, expect, it } from "vitest";
import { KIND_LABEL, cleanTitle } from "./utils";
describe("cleanTitle / KIND_LABEL", () => {
  it("bỏ markdown", () => expect(cleanTitle("## **Sửa** `app.ts`\n ngay")).toBe("Sửa app.ts ngay"));
  it("nhãn phiên kiểm thử", () => expect(KIND_LABEL.test).toBe("Thử nghiệm"));
});
