import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// Cỡ chữ tuỳ biến (paymenthub) phải vào nhóm font-size, không thì twMerge coi text-body2 là màu chữ
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        "text-title1", "text-title2", "text-title3", "text-heading1", "text-heading2", "text-heading3",
        "text-body1", "text-body2", "text-label1", "text-label2", "text-caption", "text-caption2",
        "text-body3", "text-micro",
      ],
      shadow: ["shadow-crm-card", "shadow-crm-lifted"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Đuôi file viết thường, không có dấu chấm ("" nếu không có). */
export const ext = (p: string) => {
  const m = /\.([^./]+)$/.exec(p || "");
  return m ? m[1].toLowerCase() : "";
};
export const basename = (p: string) => (p || "").split("/").filter(Boolean).pop() || p;

export function relTime(ms: number): string {
  const s = (Date.now() - ms) / 1000;
  if (s < 60) return "vừa xong";
  if (s < 3600) return `${Math.floor(s / 60)} phút`;
  if (s < 86400) return `${Math.floor(s / 3600)} giờ`;
  if (s < 86400 * 30) return `${Math.floor(s / 86400)} ngày`;
  return new Date(ms).toLocaleDateString("vi-VN");
}

export const cleanTitle = (t: string) =>
  (t || "").replace(/`|\*\*|^[#>\s]+/g, "").replace(/\s+/g, " ").trim();
/** Tiêu đề ngắn cho đầu phiên: dòng đầu, đường dẫn tuyệt đối (/a/b/c.md, ~/x) rút còn tên file. */
export const headerTitle = (t: string) => {
  const first = (t || "").split(/\r?\n/).find((l) => l.trim()) || "";
  return cleanTitle(first.replace(/(?:~|\/)[^\s/]*(?:\/[^\s/]+)+\/?/g, (m) => basename(m.replace(/\/$/, "")) || m));
};
/** Nhãn loại phiên tự động (server gắn kind). */
export const KIND_LABEL: Record<string, string> = { eval: "Đánh giá", worker: "Kiro", test: "Thử nghiệm" };
