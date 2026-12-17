import { useApp } from "@/store/app";
const DESKTOP = "(min-width: 1024px)";
/** Mở cột lịch sử phiên (thu gọn hoặc ngăn kéo) rồi đưa con trỏ vào ô "Tìm phiên". */
export function focusSessionSearch() {
  const { setSidebarCollapsed, setDrawerOpen } = useApp.getState();
  if (window.matchMedia(DESKTOP).matches) setSidebarCollapsed(false);
  else setDrawerOpen(true);
  setTimeout(() => document.querySelector<HTMLInputElement>('[aria-label="Tìm phiên"]')?.focus(), 60);
}
