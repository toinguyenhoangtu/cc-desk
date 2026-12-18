import { useEffect, useLayoutEffect, useRef } from "react";
import { AlertTriangle, Check, FolderOpen, Info, Loader2, X } from "lucide-react";
import { StatusChip } from "@/components/crm";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Composer } from "@/features/composer/Composer";
import { OnboardingGuide } from "@/features/onboarding/OnboardingGuide";
import { basename, cn, headerTitle } from "@/lib/utils";
import { useApp } from "@/store/app";
import { AiAvatar } from "./AiAvatar";
import { MessageList } from "./MessageList";
import { PermissionCard } from "./PermissionCard";
import { pendingPermissions, type Item } from "./runReducer";
import { answerPermission, stop, useRun, useRunStore } from "./useRun";

/** mcp__server__tool → "tool · server" */
function toolLabel(name: string) {
  const m = /^mcp__(.+?)__(.+)$/.exec(name);
  return m ? `${m[2]} · ${m[1].replace(/^claude_ai_/, "")}` : name;
}

/** Đường dẫn trong thư mục dự án → đường dẫn tương đối cho dễ đọc. */
function shortPath(summary: string, cwd: string) {
  const root = cwd.replace(/\/$/, "") + "/";
  return cwd && summary.startsWith(root) ? summary.slice(root.length) : summary;
}
function RunItem({ item, cwd }: { item: Item; cwd: string }) {
  switch (item.kind) {
    case "user":
      return (
        <div className="flex flex-col items-end gap-1">
          <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-lg bg-ph-action-secondary px-4 py-3 text-body1 text-foreground">
            {item.text}
          </div>
          {item.queue && <span className="text-caption text-ph-text-secondary">{item.queue}</span>}
        </div>
      );
    case "assistant":
      return (
        <div className="flex gap-3">
          <AiAvatar />
          <Markdown text={item.text} live={item.live} size="base" className="min-w-0 flex-1" />
        </div>
      );
    case "thinking":
      return (
        <details className="ml-10 rounded-lg border bg-ph-surface-sunken px-3 py-2 text-body2 text-ph-text-secondary">
          <summary className="cursor-pointer select-none">{item.done ? "∴ Đã suy nghĩ (bấm để xem)" : "∴ Đang suy nghĩ…"}</summary>
          <div className="mt-2 whitespace-pre-wrap">{item.text}</div>
        </details>
      );
    case "tool":
      return (
        <div
          className={cn(
            "ml-4 flex items-center gap-2 border-l-2 border-ph-border-divider py-1 pl-6 text-body2 text-ph-text-secondary",
            item.sub && "pl-12",
          )}
          title={item.summary}
          data-tool={item.name}
          data-status={item.status}
        >
          {item.status === "run" ? (
            <Loader2 className="size-4 shrink-0 animate-spin text-ph-text-brand" />
          ) : item.status === "ok" ? (
            <Check className="size-4 shrink-0 text-ph-status-success-text" />
          ) : (
            <X className="size-4 shrink-0 text-ph-status-danger-text" />
          )}
          <span className="shrink-0 font-medium text-foreground">{toolLabel(item.name)}</span>
          {item.summary && <span className="truncate font-mono text-caption2">{shortPath(item.summary, cwd)}</span>}
        </div>
      );
    case "note": {
      const Icon = item.level === "info" ? Info : AlertTriangle;
      return (
        <div
          className={cn(
            "flex items-start gap-2 rounded-lg px-3 py-2 text-body2",
            item.level === "info" && "bg-ph-surface-sunken text-ph-text-secondary",
            item.level === "warn" && "bg-ph-status-warning-subtle text-foreground",
            item.level === "err" && "bg-ph-status-danger-subtle text-ph-status-danger-text",
          )}
        >
          <Icon className="mt-0.5 size-4 shrink-0" />
          <span className="whitespace-pre-wrap break-words">{item.text}</span>
        </div>
      );
    }
    case "permission":
      return <PermissionCard item={item} />;
  }
}

export function ChatPanel() {
  const current = useApp((s) => s.current);
  const messages = useApp((s) => s.messages);
  const truncated = useApp((s) => s.truncated);
  const loading = useApp((s) => s.loadingSession);
  const guideOpen = useApp((s) => s.guideOpen);
  const setViewer = useApp((s) => s.setViewer);
  // tên đặt lại ở sidebar có ngay trong danh sách phiên (không đổi current để không ngắt lượt đang theo dõi)
  const listTitle = useApp((s) => s.sessions.find((x) => x.id === s.current.sessionId)?.title);
  const title = headerTitle(listTitle || current.title);
  const fullTitle = (listTitle || current.title || "").trim();
  const run = useRun();
  const showGuide = guideOpen || (!current.sessionId && messages.length === 0 && run.items.length === 0);
  const viewportRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  // chỉ tự cuộn khi đang ở cuối, để đọc lại phía trên không bị kéo xuống
  useEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    const onScroll = () => {
      stick.current = vp.scrollHeight - vp.scrollTop - vp.clientHeight < 120;
    };
    vp.addEventListener("scroll", onScroll, { passive: true });
    return () => vp.removeEventListener("scroll", onScroll);
  }, []);
  useLayoutEffect(() => {
    stick.current = true; // mở phiên / bắt đầu lượt mới: xuống cuối
  }, [messages, run.t0]);
  useLayoutEffect(() => {
    const vp = viewportRef.current;
    if (!vp) return;
    // hướng dẫn đọc từ trên xuống: không kéo xuống cuối
    if (showGuide) vp.scrollTop = 0;
    else if (stick.current) vp.scrollTop = vp.scrollHeight;
  }, [messages, run.items, showGuide]);

  // Esc toàn trang: thẻ quyền đang chờ → từ chối; không thì dừng lượt chạy
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      const r = useRunStore.getState().run;
      if (!r.running) return;
      if (document.querySelector('[role="dialog"], [role="alertdialog"], [data-radix-popper-content-wrapper]')) return;
      e.preventDefault();
      const card = pendingPermissions(r)[0];
      if (card) void answerPermission(card.requestId, "deny");
      else stop();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-ph-surface-base" data-testid="chat-main">
      {(current.sessionId || current.cwd) && !showGuide && (
        <div className="h-header shrink-0 border-b bg-ph-surface-base px-page">
        <div className="mx-auto flex h-full w-full max-w-chat items-center gap-3">
          <span className="min-w-0 truncate text-label1 font-semibold text-foreground" title={fullTitle || undefined}>
            {title || "Phiên mới"}
          </span>
          <Button
            variant="ghost"
            size="sm"
            className="shrink-0 gap-2 px-2 font-normal text-ph-text-secondary"
            title={`${current.cwd} · bấm để xem file`}
            onClick={() => setViewer({ open: true, dir: current.cwd, tab: "tree" })}
          >
            <FolderOpen className="size-4" /> <span className="max-w-48 truncate">{basename(current.cwd)}</span>
          </Button>
          {run.running && (
            <StatusChip status={pendingPermissions(run).length ? "ask" : "run"} className="shrink-0" />
          )}
          {loading && <Loader2 className="size-4 animate-spin text-ph-text-tertiary" />}
        </div>
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1 bg-ph-surface-base" viewportRef={viewportRef}>
        {showGuide ? (
          <OnboardingGuide />
        ) : (
          <MessageList messages={messages} truncated={truncated}>
            {run.items.map((it) => (
              <RunItem key={it.key} item={it} cwd={current.cwd} />
            ))}
          </MessageList>
        )}
      </ScrollArea>
      <Composer />
    </main>
  );
}
