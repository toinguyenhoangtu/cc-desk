import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/kbd";
import { cn } from "@/lib/utils";
import type { Item } from "./runReducer";
import { answerPermission, type Decision } from "./useRun";

type PermItem = Extract<Item, { kind: "permission" }>;
interface Detail {
  head?: string;
  code?: string;
  note?: string;
  diff?: ["del" | "add" | "", string][];
}

/** Nội dung thẻ theo tool (giống permDetail của giao diện cũ). */
function permDetail(name: string | undefined, input: Record<string, unknown> = {}): Detail {
  const str = (v: unknown) => String(v ?? "");
  if (name === "Bash") return { code: str(input.command), note: input.description ? str(input.description) : undefined };
  if (name === "Write") {
    const lines = str(input.content).split("\n");
    return { head: str(input.file_path), code: lines.slice(0, 40).join("\n") + (lines.length > 40 ? "\n…" : "") };
  }
  if (name === "Edit" || name === "MultiEdit") {
    const edits = (name === "Edit" ? [input] : (input.edits as Record<string, unknown>[]) || []).slice(0, 6);
    const diff = edits.flatMap((x) => [
      ...str(x.old_string).split("\n").slice(0, 12).map((l) => ["del", "- " + l] as ["del", string]),
      ...str(x.new_string).split("\n").slice(0, 12).map((l) => ["add", "+ " + l] as ["add", string]),
      ["", ""] as ["", string],
    ]);
    return { head: str(input.file_path), diff };
  }
  if (name === "WebFetch" || name === "WebSearch")
    return { code: str(input.url || input.query), note: input.prompt ? str(input.prompt) : undefined };
  return { code: JSON.stringify(input, null, 2).slice(0, 1500) };
}

export function PermissionCard({ item }: { item: PermItem }) {
  const req = item.request;
  const name = req.display_name || req.tool_name || "tool";
  const d = permDetail(req.tool_name, req.input);
  const rules = (req.permission_suggestions || [])
    .filter((x) => x.type === "addRules")
    .flatMap((x) => (x.rules || []).map((r) => r.toolName + (r.ruleContent ? `(${r.ruleContent})` : "")));
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const allowRef = useRef<HTMLButtonElement>(null);
  const pending = item.state === "pending";

  useEffect(() => {
    if (pending) allowRef.current?.focus({ preventScroll: true });
  }, [pending]);

  const answer = async (decision: Decision) => {
    if (!pending || busy) return;
    setBusy(true);
    const ok = await answerPermission(item.requestId, decision, decision === "deny" ? message.trim() : "");
    if (!ok) setBusy(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!pending) return;
    if ((e.target as HTMLElement).tagName === "INPUT") {
      if (e.key === "Enter") {
        e.preventDefault();
        void answer("deny");
      }
      return;
    }
    const k = ({ "1": "allow", "2": rules.length ? "always" : null, "3": "deny" } as Record<string, Decision | null>)[e.key];
    if (k) {
      e.preventDefault();
      void answer(k);
    }
  };

  return (
    <div
      data-perm={item.requestId}
      data-state={item.state}
      onKeyDown={onKeyDown}
      className={cn(
        "rounded-xl border bg-ph-surface-base p-4 shadow-sm",
        pending ? "border-ph-status-warning-border ring-2 ring-ph-status-warning-border/20" : "opacity-80",
      )}
    >
      <div className="text-body2 text-foreground">
        🔐 {item.sub ? "Subagent" : "AI"} muốn dùng <b>{name}</b>
        {d.head && (
          <>
            {" · "}
            <code className="rounded bg-ph-surface-sunken px-1 font-mono text-caption2">{d.head}</code>
          </>
        )}
        {item.outcome && <span className="text-ph-text-tertiary"> · {item.outcome}</span>}
        {(req.description || d.note) && <div className="mt-1 text-caption2 text-ph-text-tertiary">{req.description || d.note}</div>}
      </div>
      {(d.diff || d.code) && (
        <pre className="mt-3 max-h-72 overflow-auto rounded-lg bg-ph-surface-inverse p-3 font-mono text-caption2 text-ph-text-inverse">
          {d.diff
            ? d.diff.map(([k, l], i) => (
                <div key={i} className={cn(k === "del" && "text-ph-status-danger-subtle", k === "add" && "text-ph-status-success-subtle")}>
                  {l || " "}
                </div>
              ))
            : d.code}
        </pre>
      )}
      {pending && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <Button ref={allowRef} size="sm" disabled={busy} onClick={() => void answer("allow")}>
            Cho phép <Kbd className="border-white/40 bg-white/20 text-white">1</Kbd>
          </Button>
          {rules.length > 0 && (
            <Button size="sm" variant="secondary" disabled={busy} onClick={() => void answer("always")}>
              Luôn cho phép <Kbd>2</Kbd>
            </Button>
          )}
          <Input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Từ chối kèm chỉ dẫn (tuỳ chọn)…"
            className="h-8 min-w-40 flex-1 text-caption2"
          />
          <Button size="sm" variant="destructive" disabled={busy} onClick={() => void answer("deny")}>
            Từ chối <Kbd className="border-white/40 bg-white/20 text-white">3 · Esc</Kbd>
          </Button>
        </div>
      )}
      {pending && rules.length > 0 && (
        <div className="mt-2 text-caption text-ph-text-tertiary">
          "Luôn cho phép" lưu quy tắc <code>{rules.join(", ")}</code> vào .claude/settings.local.json của dự án
        </div>
      )}
    </div>
  );
}
