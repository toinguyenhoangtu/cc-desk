import type { Route } from "@/lib/route";
const STATUS_TITLE = { run: "Đang chạy", ask: "Chờ duyệt", done: "Xong", error: "Lỗi" } as const;
/** Các đoạn breadcrumb sau "CC Desk". */
export function crumbs(r: Route): string[] {
  switch (r.name) {
    case "chat":
      return ["Trò chuyện"];
    case "dashboard":
      return r.status ? ["Tổng quan", "Phiên", STATUS_TITLE[r.status]] : ["Tổng quan"];
    case "design":
      return ["Design system"];
  }
}
