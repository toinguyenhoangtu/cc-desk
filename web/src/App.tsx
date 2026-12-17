import { useEffect } from "react";
import { AlertTriangle, CheckCircle2, CircleHelp, FolderOpen, History, Loader2, PanelRight } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Toaster } from "@/components/ui/sonner";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { MessageList } from "@/features/chat/MessageList";
import { FolderPickerDialog } from "@/features/onboarding/FolderPickerDialog";
import { OnboardingGuide } from "@/features/onboarding/OnboardingGuide";
import { SessionSidebar } from "@/features/sessions/SessionSidebar";
import { basename, cleanTitle, cn } from "@/lib/utils";
import { useApp } from "@/store/app";

function RouterChip() {
  const agent = useApp((s) => s.agentModels);
  if (!agent) return null;
  if (!agent.via_router)
    return (
      <Badge variant="warning" className="h-7 px-3">
        <AlertTriangle className="size-3.5" /> Chưa nối 9router
      </Badge>
    );
  const host = agent.base_url.replace(/^https?:\/\//, "");
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge variant={agent.error ? "destructive" : "success"} className="h-7 px-3">
          {agent.error ? <AlertTriangle className="size-3.5" /> : <CheckCircle2 className="size-3.5" />}
          9router {agent.error ? "lỗi" : "✓"} {host}
        </Badge>
      </TooltipTrigger>
      <TooltipContent>
        {agent.error
          ? `Không lấy được danh sách model: ${agent.error}`
          : `${agent.models.length} model · mặc định ${agent.default_model || "(theo claude)"}`}
      </TooltipContent>
    </Tooltip>
  );
}

function Header() {
  const viewerOpen = useApp((s) => s.viewer.open);
  const { setGuideOpen, setViewer } = useApp.getState();
  return (
    <header className="flex h-14 shrink-0 items-center gap-3 border-b bg-ph-surface-base px-4">
      <a href="/" className="flex items-center gap-2 text-heading3 font-semibold text-foreground">
        <img src="/icon.svg" alt="" className="size-6" />
        CC Desk
      </a>
      <RouterChip />
      <span className="grow" />
      <Button variant="ghost" size="sm" onClick={() => setGuideOpen(true)}>
        <CircleHelp /> Hướng dẫn
      </Button>
      <Button variant="ghost" size="sm" asChild>
        <a href="/legacy">
          <History /> Giao diện cũ
        </a>
      </Button>
      <Button
        variant={viewerOpen ? "secondary" : "ghost"}
        size="icon"
        aria-label="Trình xem file"
        title="Trình xem file"
        onClick={() => setViewer({ open: !viewerOpen })}
      >
        <PanelRight />
      </Button>
    </header>
  );
}

function ChatArea() {
  const current = useApp((s) => s.current);
  const messages = useApp((s) => s.messages);
  const truncated = useApp((s) => s.truncated);
  const loading = useApp((s) => s.loadingSession);
  const guideOpen = useApp((s) => s.guideOpen);
  const showGuide = guideOpen || (!current.sessionId && messages.length === 0);

  return (
    <main className="flex min-w-0 flex-1 flex-col">
      {(current.sessionId || current.cwd) && !showGuide && (
        <div className="flex h-11 shrink-0 items-center gap-2 border-b bg-ph-surface-base px-4">
          <span className="truncate text-label2 font-medium text-foreground">
            {cleanTitle(current.title) || "Phiên mới"}
          </span>
          <Badge variant="muted" title={current.cwd} className="shrink-0">
            <FolderOpen className="size-3" /> {basename(current.cwd)}
          </Badge>
          {loading && <Loader2 className="size-4 animate-spin text-ph-text-tertiary" />}
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1">
        {showGuide ? <OnboardingGuide /> : <MessageList messages={messages} truncated={truncated} />}
      </ScrollArea>
    </main>
  );
}

function ViewerSlot() {
  const viewer = useApp((s) => s.viewer);
  if (!viewer.open) return null;
  return (
    <aside className="flex w-[40%] max-w-[720px] shrink-0 flex-col border-l bg-ph-surface-base">
      <div className="flex h-11 items-center gap-2 border-b px-4 text-label2 font-medium">
        <FolderOpen className="size-4 text-ph-text-brand" />
        <span className="truncate font-mono text-caption2" title={viewer.dir}>
          {viewer.dir}
        </span>
      </div>
      <div className="p-4 text-body2 text-ph-text-tertiary">Trình xem file đang được xây dựng.</div>
    </aside>
  );
}

export default function App() {
  const { loadSessions, loadAgentModels } = useApp.getState();
  useEffect(() => {
    loadSessions().catch((e: Error) => toast.error(e.message));
    loadAgentModels().catch((e: Error) => toast.error(e.message));
  }, [loadSessions, loadAgentModels]);

  return (
    <TooltipProvider delayDuration={300}>
      <div className={cn("flex h-full flex-col")}>
        <Header />
        <div className="flex min-h-0 flex-1">
          <SessionSidebar />
          <ChatArea />
          <ViewerSlot />
        </div>
      </div>
      <FolderPickerDialog />
      <Toaster />
    </TooltipProvider>
  );
}
