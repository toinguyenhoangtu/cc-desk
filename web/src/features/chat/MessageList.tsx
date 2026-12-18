import { Wrench } from "lucide-react";
import { Markdown } from "@/components/Markdown";
import { AiAvatar } from "./AiAvatar";
import type { SessionMessage } from "@/types/api";

export function MessageList({
  messages,
  truncated,
  children,
}: {
  messages: SessionMessage[];
  truncated?: boolean;
  /** Phần của lượt đang chạy, nối sau lịch sử. */
  children?: React.ReactNode;
}) {
  return (
    <div className="px-page py-8">
    <div className="mx-auto flex w-full max-w-chat flex-col gap-6">
      {truncated && (
        <div className="text-center text-caption2 text-ph-text-secondary">Chỉ hiện 500 tin gần nhất của phiên này.</div>
      )}
      {messages.map((m, i) => {
        if (m.role === "user")
          return (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-lg bg-ph-action-secondary px-4 py-3 text-body1 text-foreground">
                {m.text}
              </div>
            </div>
          );
        if (m.role === "tool")
          return (
            <div key={i} className="ml-4 flex items-center gap-2 border-l-2 border-ph-border-divider py-1 pl-6 text-body2 text-ph-text-secondary">
              <Wrench className="size-4 shrink-0 text-ph-text-tertiary" />
              <span className="shrink-0 font-medium text-foreground">{m.name}</span>
              {m.summary && <span className="truncate font-mono text-caption2">{m.summary}</span>}
            </div>
          );
        return (
          <div key={i} className="flex gap-3">
            <AiAvatar />
            <Markdown text={m.text || ""} size="base" className="min-w-0 flex-1" />
          </div>
        );
      })}
      {children}
    </div>
    </div>
  );
}
