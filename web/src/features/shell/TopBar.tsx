import { ArrowLeft, CircleHelp, Eye, Folder, History, PanelLeft, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { focusSessionSearch } from "@/features/sessions/focusSearch";
import { useHashRoute } from "@/lib/route";
import { crumbs } from "./crumbs";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";
const DESKTOP = "(min-width: 1024px)";
const IS_MAC = typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
/** Trạng thái kết nối AI bằng lời thường; chi tiết kỹ thuật (9router, host, model) trong tooltip. */
export function AiStatusChip() {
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
        <Badge variant={variant} className="h-6 shrink-0 cursor-default gap-2 whitespace-nowrap px-3 text-body3 max-2xl:px-2" tabIndex={0}>
          <span className="size-1.5 rounded-full bg-current" aria-hidden />
          <span className="max-2xl:sr-only">{label}</span>
        </Badge>
      </TooltipTrigger>
      <TooltipContent>{detail}</TooltipContent>
    </Tooltip>
  );
}
export function TopBar() {
  const route = useHashRoute();
  const viewerOpen = useApp((s) => s.viewer.open);
  const hidden = useApp((s) => s.sidebarMode === "hidden");
  const drawer = useApp((s) => s.drawerOpen);
  const { setGuideOpen, setViewer, setSidebarMode, setDrawerOpen, setPickerOpen } = useApp.getState();
  const toggleSidebar = () =>
    window.matchMedia(DESKTOP).matches ? setSidebarMode("open") : setDrawerOpen(!drawer);
  const parts = crumbs(route);
  return (
    <header className="flex h-header shrink-0 items-center gap-2 border-b px-3 md:gap-3 md:px-page">
      {/* Màn rộng chỉ hiện khi cột bên đã ẩn hẳn; màn hẹp luôn hiện (mở ngăn kéo) */}
      <Button
        variant="ghost"
        size="icon"
        aria-label="Lịch sử phiên"
        title="Lịch sử phiên"
        className={cn(!hidden && "lg:hidden")}
        onClick={toggleSidebar}
      >
        <PanelLeft />
      </Button>
      <Button variant="ghost" size="icon" aria-label="Quay lại" title="Quay lại" onClick={() => window.history.back()}>
        <ArrowLeft />
      </Button>
      <nav aria-label="Vị trí" className="flex min-w-[7rem] shrink items-center gap-2 text-body2">
        <a href="#/" className="hidden shrink-0 text-ph-text-secondary hover:text-foreground sm:inline">
          CC Desk
        </a>
        {parts.map((p, i) => (
          <span key={p} className="flex min-w-0 items-center gap-2">
            <span className={cn("text-ph-text-tertiary", i === 0 && "hidden sm:inline")} aria-hidden>›</span>
            <Folder className="size-3.5 shrink-0 text-ph-text-tertiary" aria-hidden />
            <span
              className={cn("truncate", i === parts.length - 1 ? "font-semibold text-foreground" : "text-ph-text-secondary")}
              aria-current={i === parts.length - 1 ? "page" : undefined}
            >
              {p}
            </span>
          </span>
        ))}
      </nav>
      <span className="hidden shrink-0 md:inline-flex">
        <AiStatusChip />
      </span>
      <span className="grow" />
      <button
        type="button"
        aria-label={`Tìm kiếm (${IS_MAC ? "⌘" : "Ctrl "}K)`}
        onClick={focusSessionSearch}
        className="flex h-control-sm shrink-0 items-center gap-2 rounded-lg bg-ph-surface-sunken px-3 text-body3 text-ph-text-secondary transition-colors hover:bg-ph-text-primary/[0.07] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:w-40 2xl:w-56"
      >
        <Search className="size-4 shrink-0" aria-hidden />
        <span className="hidden flex-1 text-left md:inline">Tìm kiếm…</span>
        <Kbd className="hidden 2xl:inline-flex">{IS_MAC ? "⌘K" : "Ctrl K"}</Kbd>
      </button>
      <Button variant="ghost" size="sm" onClick={() => setGuideOpen(true)} aria-label="Hướng dẫn" title="Hướng dẫn">
        <CircleHelp /> <span className="hidden 2xl:inline">Hướng dẫn</span>
      </Button>
      <Button variant="ghost" size="sm" asChild className="hidden md:inline-flex">
        <a href="/legacy" aria-label="Giao diện cũ" title="Giao diện cũ">
          <History /> <span className="hidden 2xl:inline">Giao diện cũ</span>
        </a>
      </Button>
      <Button
        variant={viewerOpen ? "secondary" : "ghost"}
        size="sm"
        aria-label="Trình xem file"
        title="Trình xem file"
        aria-pressed={viewerOpen}
        onClick={() => setViewer({ open: !viewerOpen })}
      >
        <Eye /> <span className="hidden 2xl:inline">Xem file</span>
      </Button>
      <Button variant="dark" size="sm" onClick={() => setPickerOpen(true)}>
        <Plus /> Phiên mới
      </Button>
    </header>
  );
}
