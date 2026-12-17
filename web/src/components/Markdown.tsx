import { useEffect, useMemo, useRef } from "react";
import { renderMarkdown, renderMermaid } from "@/lib/markdown";
import { cn } from "@/lib/utils";

/** live: đang stream → chưa vẽ mermaid (khối còn dở). */
export function Markdown({ text, className, live }: { text: string; className?: string; live?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const html = useMemo(() => renderMarkdown(text), [text]);
  useEffect(() => {
    if (ref.current && !live) void renderMermaid(ref.current);
  }, [html, live]);
  return (
    <div
      ref={ref}
      className={cn(
        "prose prose-sm max-w-none break-words text-foreground prose-headings:text-foreground prose-a:text-ph-text-link prose-code:before:content-none prose-code:after:content-none prose-pre:bg-ph-surface-inverse prose-pre:text-ph-text-inverse",
        className,
      )}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}
