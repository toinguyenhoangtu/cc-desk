import { useEffect, useRef, useState } from "react";
import { ShieldAlert, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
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

/** Việc AI muốn làm, bằng lời thường (tên tool gốc vẫn hiện trong huy hiệu). */
const ACTION: Record<string, string> = {
  Bash: "chạy lệnh", Write: "tạo / ghi file", Edit: "sửa file", MultiEdit: "sửa file",
  WebFetch: "mở trang web", WebSearch: "tìm trên web",
};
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

  const who = item.sub ? "Subagent" : "AI";
  const title = `${who} muốn ${ACTION[req.tool_name || ""] ?? "dùng công cụ"}`;
  const desc = req.description || d.note;
  return (
    <div
      data-perm={item.requestId}
      data-state={item.state}
      onKeyDown={onKeyDown}
      className={cn(
        "ml-10 rounded-lg border bg-ph-surface-base",
        pending ? "border-ph-status-warning-border p-4 shadow-crm-lifted ring-4 ring-ph-status-warning-border/15" : "px-4 py-2.5 opacity-90",
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className={cn(
            "flex shrink-0 items-center justify-center rounded-full",
            pending ? "size-9 bg-ph-status-warning-subtle text-ph-status-warning-text" : "size-6 text-ph-text-secondary",
          )}
        >
          {pending ? <ShieldAlert className="size-5" /> : <ShieldCheck className="size-4" />}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className={cn("font-semibold text-foreground", pending ? "text-body1" : "text-body2")}>{title}</span>
            <Badge variant="muted" className="font-mono">
              {name}
            </Badge>
            {item.outcome && <span className="text-body2 text-ph-text-secondary">{item.outcome}</span>}
          </div>
          {pending && d.head && <code className="truncate font-mono text-caption2 text-foreground" title={d.head}>{d.head}</code>}
          {pending && desc && <p className="text-body2 text-ph-text-secondary">{desc}</p>}
        </div>
      </div>
      {pending && (d.diff || d.code) && (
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
        <>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Button ref={allowRef} disabled={busy} onClick={() => void answer("allow")}>
              Cho phép <Kbd className="border-white/40 bg-white/20 text-white">1</Kbd>
            </Button>
            {rules.length > 0 && (
              <Button variant="secondary" disabled={busy} onClick={() => void answer("always")}>
                Luôn cho phép <Kbd>2</Kbd>
              </Button>
            )}
            <Button
              variant="outline"
              disabled={busy}
              className="border-ph-status-danger-border/50 text-ph-status-danger-text hover:bg-ph-status-danger-subtle"
              onClick={() => void answer("deny")}
            >
              Từ chối <Kbd>3 · Esc</Kbd>
            </Button>
          </div>
          <Input
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Lý do từ chối / chỉ dẫn cho AI (tuỳ chọn, Enter để từ chối)…"
            aria-label="Lý do từ chối"
            className="mt-2 h-9 w-full text-body2"
          />
          {rules.length > 0 && (
            <div className="mt-2 text-caption2 text-ph-text-secondary">
              “Luôn cho phép” lưu quy tắc <code className="font-mono">{rules.join(", ")}</code> vào .claude/settings.local.json của dự án
            </div>
          )}
        </>
      )}
    </div>
  );
}
