// Nhãn và màu dùng chung cho trạng thái phiên (run/ask/done/error).
export type CrmStatus = "run" | "ask" | "done" | "error";
export const CRM_STATUS_LABEL: Record<CrmStatus, string> = {
  run: "Đang chạy",
  ask: "Chờ duyệt",
  done: "Xong",
  error: "Lỗi",
};
/** Bảng class cho từng trạng thái (nền nhạt + chấm màu đặc; chữ giữ màu đậm để đủ tương phản). */
export const CRM_STATUS_STYLE: Record<CrmStatus, { bg: string; dot: string; bar: string; text: string }> = {
  run: { bg: "bg-ph-status-run-subtle", dot: "bg-ph-status-run", bar: "bg-ph-status-run", text: "text-ph-status-run" },
  ask: { bg: "bg-ph-status-ask-subtle", dot: "bg-ph-status-ask", bar: "bg-ph-status-ask", text: "text-ph-status-ask" },
  done: { bg: "bg-ph-status-done-subtle", dot: "bg-ph-status-done", bar: "bg-ph-status-done", text: "text-ph-status-done" },
  error: { bg: "bg-ph-status-error-subtle", dot: "bg-ph-status-error", bar: "bg-ph-status-error", text: "text-ph-status-error" },
};
