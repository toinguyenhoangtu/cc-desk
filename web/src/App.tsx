import { useEffect } from "react";
import { CircleHelp, Eye, History, PanelLeft } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Toaster } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { ChatPanel } from "@/features/chat/ChatPanel";
import { FolderPickerDialog } from "@/features/onboarding/FolderPickerDialog";
import { SessionSidebar } from "@/features/sessions/SessionSidebar";
import { startRunPolling } from "@/features/sessions/runStatus";
import { ViewerPanel } from "@/features/viewer/ViewerPanel";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";
const DESKTOP = "(min-width: 1024px)";
/** Trạng thái kết nối AI bằng lời thường; chi tiết kỹ thuật (9router, host, model) trong tooltip. */
function AiStatusChip() {
  const agent = useApp((s) => s.agentModels);
  if (!agent) return null;
  const [variant, label, detail] = agent.error
    ? (["destructive", "Lỗi kết nối AI", `9router: không lấy được danh sách model · ${agent.error}`] as const)
    : !agent.via_router
      ? (["warning", "Chưa kết nối AI", "Chạy CC Desk bằng lệnh ccdesk hoặc đặt ANTHROPIC_BASE_URL"] as const)
      : ([
          "success",
          "AI sẵn sàng",
          `9router · ${agent.base_url.replace(/^https?:\/\//, "")} · ${agent.models.length} model · mặc định ${agent.default_model || "(theo claude)"}`,
        ] as const);
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant={variant} className="h-7 cursor-default gap-1.5 px-3 text-caption2" tabIndex={0}>
          <span className="size-2 rounded-full bg-current" aria-hidden />
          {label}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{detail}</TooltipContent>
    </Tooltip>
  );
}
function Header() {
  const viewerOpen = useApp((s) => s.viewer.open);
  const collapsed = useApp((s) => s.sidebarCollapsed);
  const drawer = useApp((s) => s.drawerOpen);
  const { setGuideOpen, setViewer, setSidebarCollapsed, setDrawerOpen } = useApp.getState();
  const toggleSidebar = () =>
    window.matchMedia(DESKTOP).matches ? setSidebarCollapsed(!collapsed) : setDrawerOpen(!drawer);
  return (
    <header className="flex h-14 shrink-0 items-center gap-2 border-b bg-ph-surface-base px-3 md:gap-3 md:px-4">
      <Button variant="ghost" size="icon" aria-label="Lịch sử phiên" title="Lịch sử phiên" onClick={toggleSidebar}>
        <PanelLeft />
      </Button>
      <a href="/" className="flex items-center gap-2 text-heading3 font-semibold text-foreground">
        <img src="/icon.svg" alt="" className="size-6" />
        CC Desk
      </a>
      <AiStatusChip />
      <span className="grow" />
      <Button variant="ghost" size="sm" onClick={() => setGuideOpen(true)} aria-label="Hướng dẫn" title="Hướng dẫn">
        <CircleHelp /> <span className="hidden md:inline">Hướng dẫn</span>
      </Button>
      <Button variant="ghost" size="sm" asChild>
        <a href="/legacy" aria-label="Giao diện cũ" title="Giao diện cũ">
          <History /> <span className="hidden md:inline">Giao diện cũ</span>
        </a>
      </Button>
      <Button
        variant={viewerOpen ? "secondary" : "outline"}
        size="sm"
        aria-label="Trình xem file"
        title="Trình xem file"
        aria-pressed={viewerOpen}
        onClick={() => setViewer({ open: !viewerOpen })}
      >
        <Eye /> <span className="hidden md:inline">Xem file</span>
      </Button>
    </header>
  );
}
export default function App() {
  const { loadSessions, loadAgentModels, setDrawerOpen } = useApp.getState();
  const drawer = useApp((s) => s.drawerOpen);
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
  return (
    <TooltipProvider delayDuration={300}>
      <div className={cn("flex h-full flex-col")}>
        <Header />
        <div className="relative flex min-h-0 flex-1">
          <SessionSidebar />
          {drawer && (
            <div className="fixed inset-0 z-30 bg-black/30 lg:hidden" aria-hidden onClick={() => setDrawerOpen(false)} />
          )}
          <ChatPanel />
          <ViewerPanel />
        </div>
      </div>
      <FolderPickerDialog />
      <Toaster />
    </TooltipProvider>
  );
}
