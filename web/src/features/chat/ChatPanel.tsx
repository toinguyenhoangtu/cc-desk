import { useEffect, useLayoutEffect, useRef } from "react";
import { AlertTriangle, Check, FolderOpen, Info, Loader2, X } from "lucide-react";
import { Markdown } from "@/components/Markdown";
import { Badge } from "@/components/ui/badge";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Composer } from "@/features/composer/Composer";
import { OnboardingGuide } from "@/features/onboarding/OnboardingGuide";
import { basename, cleanTitle, cn } from "@/lib/utils";
import { useApp } from "@/store/app";
import { MessageList } from "./MessageList";
import { PermissionCard } from "./PermissionCard";
import { pendingPermissions, type Item } from "./runReducer";
import { answerPermission, stop, useRun, useRunStore } from "./useRun";

/** mcp__server__tool → "tool · server" */
function toolLabel(name: string) {
  const m = /^mcp__(.+?)__(.+)$/.exec(name);
  return m ? `${m[2]} · ${m[1].replace(/^claude_ai_/, "")}` : name;
}

function RunItem({ item }: { item: Item }) {
  switch (item.kind) {
    case "user":
      return (
        <div className="flex flex-col items-end gap-1">
          <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-ph-action-secondary px-4 py-2.5 text-body2 text-foreground">
            {item.text}
          </div>
          {item.queue && <span className="text-caption text-ph-text-tertiary">{item.queue}</span>}
        </div>
      );
    case "assistant":
      return (
        <div className={cn("rounded-2xl bg-ph-surface-base px-4 py-3 shadow-xs", item.live && "ring-1 ring-ph-border-focus/20")}>
          <Markdown text={item.text} live={item.live} />
        </div>
      );
    case "thinking":
      return (
        <details className="rounded-xl bg-ph-surface-sunken px-3 py-2 text-caption2 text-ph-text-tertiary">
          <summary className="cursor-pointer select-none">{item.done ? "∴ Đã suy nghĩ (bấm để xem)" : "∴ Đang suy nghĩ…"}</summary>
          <div className="mt-2 whitespace-pre-wrap">{item.text}</div>
        </details>
      );
    case "tool":
      return (
        <div
          className={cn("flex items-center gap-2 px-1 text-caption2 text-ph-text-tertiary", item.sub && "pl-7")}
          title={item.summary}
          data-tool={item.name}
          data-status={item.status}
        >
          {item.status === "run" ? (
            <Loader2 className="size-3.5 shrink-0 animate-spin text-ph-text-brand" />
          ) : item.status === "ok" ? (
            <Check className="size-3.5 shrink-0 text-ph-status-success-text" />
          ) : (
            <X className="size-3.5 shrink-0 text-ph-status-danger-text" />
          )}
          <span className="shrink-0 font-medium text-ph-text-secondary">{toolLabel(item.name)}</span>
          {item.summary && <span className="truncate">· {item.summary}</span>}
        </div>
      );
    case "note": {
      const Icon = item.level === "info" ? Info : AlertTriangle;
      return (
        <div
          className={cn(
            "flex items-start gap-2 rounded-xl px-3 py-2 text-caption2",
            item.level === "info" && "bg-ph-surface-sunken text-ph-text-secondary",
            item.level === "warn" && "bg-ph-status-warning-subtle text-foreground",
            item.level === "err" && "bg-ph-status-danger-subtle text-ph-status-danger-text",
          )}
        >
          <Icon className="mt-0.5 size-3.5 shrink-0" />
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
    <main className="flex min-w-0 flex-1 flex-col">
      {(current.sessionId || current.cwd) && !showGuide && (
        <div className="flex h-11 shrink-0 items-center gap-2 border-b bg-ph-surface-base px-4">
          <span className="truncate text-label2 font-medium text-foreground">{cleanTitle(current.title) || "Phiên mới"}</span>
          <Badge variant="muted" title={current.cwd} className="shrink-0">
            <FolderOpen className="size-3" /> {basename(current.cwd)}
          </Badge>
          {loading && <Loader2 className="size-4 animate-spin text-ph-text-tertiary" />}
        </div>
      )}
      <ScrollArea className="min-h-0 flex-1" viewportRef={viewportRef}>
        {showGuide ? (
          <OnboardingGuide />
        ) : (
          <MessageList messages={messages} truncated={truncated}>
            {run.items.map((it) => (
              <RunItem key={it.key} item={it} />
            ))}
          </MessageList>
        )}
      </ScrollArea>
      <Composer />
    </main>
  );
}
