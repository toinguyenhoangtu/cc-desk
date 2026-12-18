import { describe, expect, it } from "vitest";
import { KIND_LABEL, cleanTitle, cn, headerTitle } from "./utils";
describe("cleanTitle / KIND_LABEL", () => {
  it("bỏ markdown", () => expect(cleanTitle("## **Sửa** `app.ts`\n ngay")).toBe("Sửa app.ts ngay"));
  it("nhãn phiên kiểm thử", () => expect(KIND_LABEL.test).toBe("Thử nghiệm"));
});
describe("cn (twMerge với cỡ chữ và đổ bóng tuỳ biến)", () => {
  it("text-body3 là cỡ chữ, không bị coi là màu: giữ cả màu chữ", () => {
    expect(cn("text-body3 text-ph-text-secondary")).toBe("text-body3 text-ph-text-secondary");
    expect(cn("text-micro text-ph-text-secondary")).toBe("text-micro text-ph-text-secondary");
  });
  it("hai cỡ chữ thì lấy cỡ sau", () => {
    expect(cn("text-body2 text-body3")).toBe("text-body3");
    expect(cn("text-micro text-caption")).toBe("text-caption");
  });
  it("shadow-crm-lifted thay shadow-crm-card", () => {
    expect(cn("shadow-crm-card", "shadow-crm-lifted")).toBe("shadow-crm-lifted");
  });
});
describe("headerTitle", () => {
  it("rút đường dẫn tuyệt đối còn tên file", () =>
    expect(headerTitle("Tạo file /private/var/folders/zz/ab/T/x/notes.md ghi chú")).toBe("Tạo file notes.md ghi chú"));
  it("chỉ lấy dòng đầu", () => expect(headerTitle("Dòng 1\nDòng 2")).toBe("Dòng 1"));
  it("giữ nguyên tiêu đề thường", () => expect(headerTitle("Sửa lỗi QR / thanh toán")).toBe("Sửa lỗi QR / thanh toán"));
});
