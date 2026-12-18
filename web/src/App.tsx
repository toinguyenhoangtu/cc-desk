import { useEffect } from "react";
import { toast } from "sonner";
import { Toaster } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ChatPanel } from "@/features/chat/ChatPanel";
import { DashboardPage } from "@/features/dashboard/DashboardPage";
import { DesignShowcase } from "@/features/design/DesignShowcase";
import { FolderPickerDialog } from "@/features/onboarding/FolderPickerDialog";
import { SessionSidebar } from "@/features/sessions/SessionSidebar";
import { focusSessionSearch } from "@/features/sessions/focusSearch";
import { startRunPolling } from "@/features/sessions/runStatus";
import { TopBar } from "@/features/shell/TopBar";
import { ViewerPanel } from "@/features/viewer/ViewerPanel";
import { navigate, parseHash, useHashRoute } from "@/lib/route";
import { useApp } from "@/store/app";
const DESKTOP = "(min-width: 1024px)";
export default function App() {
  const { loadSessions, loadAgentModels, setDrawerOpen } = useApp.getState();
  const drawer = useApp((s) => s.drawerOpen);
  const route = useHashRoute();
  useEffect(() => {
    loadSessions().catch((e: Error) => toast.error(e.message));
    loadAgentModels().catch((e: Error) => toast.error(e.message));
  }, [loadSessions, loadAgentModels]);
  // trạng thái lượt chạy cho sidebar (kể cả lượt ở tab khác / Telegram / Hermes)
  useEffect(() => startRunPolling(), []);
  // mở rộng cửa sổ thành màn desktop: ngăn kéo không còn cần
  useEffect(() => {
    const mq = window.matchMedia(DESKTOP);
    const on = () => mq.matches && setDrawerOpen(false);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, [setDrawerOpen]);
  // mở phiên / tạo phiên mới từ trang khác (Dashboard, Board, Design) thì quay về màn trò chuyện
  useEffect(
    () =>
      useApp.subscribe((s, prev) => {
        if (s.current !== prev.current && parseHash(window.location.hash).name !== "chat") navigate({ name: "chat" });
      }),
    [],
  );
  // ⌘K / Ctrl+K: tìm phiên
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "k") {
        e.preventDefault();
        focusSessionSearch();
      }
      // ⌘B / Ctrl+B: sidebar mở đủ ⇄ rail (màn hẹp: mở/đóng ngăn kéo)
      if ((e.metaKey || e.ctrlKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        const st = useApp.getState();
        if (window.matchMedia(DESKTOP).matches) st.toggleSidebar();
        else st.setDrawerOpen(!st.drawerOpen);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  return (
    <TooltipProvider delayDuration={300}>
      <div className="flex h-full">
        <SessionSidebar />
        {drawer && (
          <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" aria-hidden onClick={() => setDrawerOpen(false)} />
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <TopBar />
          <div className="relative flex min-h-0 flex-1">
            {route.name === "chat" && <ChatPanel />}
            {route.name === "dashboard" && (
              <main className="min-w-0 flex-1 overflow-auto">
                <DashboardPage route={route} />
              </main>
            )}
            {route.name === "design" && (
              <main className="flex min-h-0 min-w-0 flex-1 flex-col">
                <DesignShowcase />
              </main>
            )}
            <ViewerPanel />
          </div>
        </div>
      </div>
      <FolderPickerDialog />
      <Toaster />
    </TooltipProvider>
  );
}
