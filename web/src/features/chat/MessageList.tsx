import { Wrench } from "lucide-react";
import { Markdown } from "@/components/Markdown";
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
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 py-6">
      {truncated && (
        <div className="text-center text-caption text-ph-text-tertiary">Chỉ hiện 500 tin gần nhất của phiên này.</div>
      )}
      {messages.map((m, i) => {
        if (m.role === "user")
          return (
            <div key={i} className="flex justify-end">
              <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-ph-action-secondary px-4 py-2.5 text-body2 text-foreground">
                {m.text}
              </div>
            </div>
          );
        if (m.role === "tool")
          return (
            <div key={i} className="flex items-center gap-2 px-1 text-caption2 text-ph-text-tertiary">
              <Wrench className="size-3.5 shrink-0" />
              <span className="font-medium text-ph-text-secondary">{m.name}</span>
              {m.summary && <span className="truncate">· {m.summary}</span>}
            </div>
          );
        return (
          <div key={i} className="rounded-2xl bg-ph-surface-base px-4 py-3 shadow-xs">
            <Markdown text={m.text || ""} />
          </div>
        );
      })}
      {children}
    </div>
  );
}
