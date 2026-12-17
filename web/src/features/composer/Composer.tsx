import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { File, Folder, FolderOpen, Loader2, Send, Square } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Textarea } from "@/components/ui/textarea";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CFG, getJSON } from "@/lib/api";
import { basename, cn } from "@/lib/utils";
import { useApp } from "@/store/app";
import type { Command } from "@/types/api";
import { fmtTok, pendingPermissions } from "@/features/chat/runReducer";
import { stop, submit, useRun, useRunStore } from "@/features/chat/useRun";
import { acToken, applyCompletion, filterCommands, type AcToken } from "./autocomplete";
import { ModeSelect } from "./ModeSelect";
import { ModelPicker } from "./ModelPicker";

type Ac =
  | { tok: AcToken; kind: "/"; items: Command[]; i: number; empty: string }
  | { tok: AcToken; kind: "@"; items: string[]; i: number };

// danh sách lệnh / skill theo thư mục, giữ 15 s (giống loadCommands của giao diện cũ)
const cmdCache: { cwd: string; at: number; cmds: Command[]; err: string } = { cwd: "", at: 0, cmds: [], err: "" };
async function loadCommands(cwd: string) {
  if (cmdCache.cwd === cwd && Date.now() - cmdCache.at < 15000) return cmdCache;
  try {
    cmdCache.cmds = await getJSON<Command[]>(`/api/commands?cwd=${encodeURIComponent(cwd)}`);
    cmdCache.err = "";
  } catch (e) {
    cmdCache.cmds = [];
    cmdCache.err = e instanceof Error ? e.message : String(e);
  }
  cmdCache.cwd = cwd;
  cmdCache.at = Date.now();
  return cmdCache;
}
const sleep = (ms: number) => new Promise((ok) => setTimeout(ok, ms));

function elapsed(t0: number, now: number) {
  const sec = Math.max(0, Math.floor((now - t0) / 1000));
  return `${sec >= 60 ? Math.floor(sec / 60) + "m " : ""}${sec % 60}s`;
}

/** Thư mục phiên sẽ chạy, ngay cạnh ô nhập; bấm để đổi. */
function FolderChip({ cwd }: { cwd: string }) {
  const picked = !!cwd && cwd !== CFG.home;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          aria-label="Thư mục dự án"
          className={cn("h-8 max-w-44 gap-1.5 font-normal", !picked && "border-ph-status-warning-border/60 text-ph-status-warning-text")}
          onClick={() => useApp.getState().setPickerOpen(true)}
        >
          <FolderOpen className={picked ? "text-ph-text-brand" : undefined} />
          <span className="truncate">{picked ? basename(cwd) : "Chọn thư mục"}</span>
        </Button>
      </TooltipTrigger>
      <TooltipContent>{picked ? `Thư mục dự án: ${cwd}` : `Chưa chọn thư mục · đang dùng ${cwd || "thư mục nhà"}`}</TooltipContent>
    </Tooltip>
  );
}
export function Composer() {
  const run = useRun();
  const cwd = useApp((s) => s.current.cwd);
  const draft = useRunStore((s) => s.draft);
  const [text, setText] = useState("");
  const [ac, setAc] = useState<Ac | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const taRef = useRef<HTMLTextAreaElement>(null);
  const acRef = useRef<HTMLDivElement>(null);
  const seq = useRef(0);
  const caretRef = useRef<number | null>(null);
  const pendingCount = pendingPermissions(run).length;

  // tự giãn chiều cao + đặt con trỏ sau khi chèn gợi ý
  useLayoutEffect(() => {
    const ta = taRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, window.innerHeight * 0.45) + "px";
    if (caretRef.current != null) {
      ta.setSelectionRange(caretRef.current, caretRef.current);
      caretRef.current = null;
    }
  }, [text]);

  useEffect(() => {
    if (!run.running) return;
    setNow(Date.now());
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [run.running]);

  useEffect(() => {
    if (draft == null) return;
    setText((t) => t || draft);
    useRunStore.setState({ draft: null });
  }, [draft]);

  // trả lời xong thẻ quyền cuối cùng → quay lại ô nhập
  const prevPending = useRef(0);
  useEffect(() => {
    if (prevPending.current && !pendingCount) taRef.current?.focus();
    prevPending.current = pendingCount;
  }, [pendingCount]);

  useEffect(() => {
    acRef.current?.querySelector('[data-on="true"]')?.scrollIntoView({ block: "nearest" });
  }, [ac?.i, ac?.items]);

  const acUpdate = async (value: string, caret: number) => {
    const tok = acToken(value, caret);
    const my = ++seq.current;
    if (!tok) return setAc(null);
    if (tok.kind === "/") {
      const c = await loadCommands(cwd);
      if (my !== seq.current) return;
      setAc({ tok, kind: "/", items: filterCommands(c.cmds, tok.q), i: 0, empty: c.err || "Không có lệnh / skill nào khớp" });
      return;
    }
    await sleep(120);
    if (my !== seq.current) return;
    let items: string[] = [];
    try {
      items = await getJSON<string[]>(`/api/files?cwd=${encodeURIComponent(cwd)}&q=${encodeURIComponent(tok.q)}`);
    } catch {
      items = [];
    }
    if (my !== seq.current) return;
    setAc(items.length ? { tok, kind: "@", items, i: 0 } : null);
  };
  const acClose = () => {
    seq.current++;
    setAc(null);
  };

  const accept = (j: number) => {
    const ta = taRef.current;
    if (!ac || !ta) return;
    const it = ac.items[j];
    if (it == null) return;
    const value = typeof it === "string" ? it : it.name;
    const r = applyCompletion(text, ta.selectionStart, ac.tok, value);
    caretRef.current = r.caret;
    setText(r.text);
    ta.focus();
    if (ac.kind === "@" && value.endsWith("/")) void acUpdate(r.text, r.caret); // vào thư mục: gợi ý tiếp bên trong
    else acClose();
  };

  const send = () => {
    if (submit(text)) {
      setText("");
      acClose();
    }
  };

  const onKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.nativeEvent.isComposing) return;
    if (ac) {
      const n = ac.items.length;
      if (n && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
        e.preventDefault();
        setAc({ ...ac, i: (ac.i + (e.key === "ArrowDown" ? 1 : -1) + n) % n } as Ac);
        return;
      }
      if (n && (e.key === "Tab" || (e.key === "Enter" && !e.metaKey && !e.ctrlKey && !e.shiftKey))) {
        e.preventDefault();
        accept(ac.i);
        return;
      }
      if (e.key === "Escape") {
        e.preventDefault(); // không để Esc toàn trang dừng lượt chạy
        acClose();
        return;
      }
    }
    if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
      e.preventDefault();
      send();
    }
  };

  const tok = run.outTok + run.msgTok;
  const picked = !!cwd && cwd !== CFG.home;
  return (
    <div className="shrink-0 bg-ph-surface-base px-4 pb-4 pt-2">
      <div className="mx-auto flex w-full max-w-3xl flex-col gap-1.5">
        <div className="relative rounded-lg border border-ph-border-strong bg-ph-surface-base shadow-crm-card transition-shadow focus-within:border-ph-border-focus focus-within:ring-2 focus-within:ring-ph-border-focus/15">
          {run.running && (
            <div className="flex items-center gap-2 border-b px-4 py-2 text-caption2 text-ph-text-secondary" data-testid="progress">
              <Loader2 className="size-3.5 shrink-0 animate-spin text-ph-text-brand" />
              <span className="truncate">{run.activity || "Đang chạy…"}</span>
              <span className="shrink-0">
                ({elapsed(run.t0, now)}
                {tok ? ` · ↓ ${fmtTok(tok)} tokens` : ""} · Esc để dừng)
              </span>
            </div>
          )}
          {ac && (
            <div
              ref={acRef}
              className="absolute bottom-full left-0 z-30 mb-2 max-h-72 w-full overflow-y-auto rounded-lg border bg-popover p-1 shadow-crm-lifted"
              onMouseDown={(e) => e.preventDefault()}
            >
              <div className="px-2 py-1 text-caption text-ph-text-secondary">
                {ac.kind === "/" ? "Lệnh / skill" : `File trong ${basename(cwd)}`} · ↑↓ chọn · Tab/Enter chèn · Esc đóng
              </div>
              {ac.items.length === 0 && ac.kind === "/" && (
                <div className="px-2 py-2 text-body2 text-ph-text-secondary">{ac.empty}</div>
              )}
              {ac.kind === "/"
                ? ac.items.map((c, j) => (
                    <div
                      key={c.name + c.src}
                      data-on={j === ac.i}
                      onMouseDown={() => accept(j)}
                      className={cn("flex cursor-pointer items-baseline gap-2 rounded-lg px-2 py-1.5", j === ac.i && "bg-accent")}
                    >
                      <b className="shrink-0 text-body2 font-semibold text-foreground">/{c.name}</b>
                      <span className="truncate text-caption2 text-ph-text-secondary">{c.desc}</span>
                      <span className="ml-auto shrink-0 text-caption text-ph-text-secondary">{c.src}</span>
                    </div>
                  ))
                : ac.items.map((p, j) => {
                    const dir = p.endsWith("/");
                    return (
                      <div
                        key={p}
                        data-on={j === ac.i}
                        onMouseDown={() => accept(j)}
                        className={cn("flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5", j === ac.i && "bg-accent")}
                      >
                        {dir ? <Folder className="size-4 shrink-0 text-ph-text-brand" /> : <File className="size-4 shrink-0 text-ph-text-tertiary" />}
                        <b className="shrink-0 text-body2 font-medium text-foreground">
                          {basename(p.replace(/\/$/, ""))}
                          {dir ? "/" : ""}
                        </b>
                        <span className="truncate text-caption2 text-ph-text-secondary">{p}</span>
                      </div>
                    );
                  })}
            </div>
          )}
          <Textarea
            ref={taRef}
            value={text}
            rows={2}
            placeholder={picked ? `Nhờ AI làm gì đó trong thư mục ${basename(cwd)}…` : "Chọn thư mục dự án rồi gõ yêu cầu…"}
            aria-label="Nhập yêu cầu"
            className="max-h-[45vh] min-h-[72px] resize-none rounded-lg border-0 px-4 pt-3 text-body1 shadow-none focus-visible:ring-0 focus-visible:ring-offset-0"
            onChange={(e) => {
              setText(e.target.value);
              void acUpdate(e.target.value, e.target.selectionStart);
            }}
            onClick={(e) => void acUpdate(e.currentTarget.value, e.currentTarget.selectionStart)}
            onKeyDown={onKeyDown}
            onBlur={() => setTimeout(() => document.activeElement !== taRef.current && acClose(), 150)}
          />
          <div className="flex flex-wrap items-center gap-1.5 px-2 pb-2">
            <FolderChip cwd={cwd} />
            <ModeSelect />
            <ModelPicker />
            <span className="ml-auto flex items-center gap-1.5">
              {run.running && (
                <Button variant="outline" size="icon" onClick={stop} title="Dừng (Esc)" aria-label="Dừng">
                  <Square className="fill-current" />
                </Button>
              )}
              <Button variant="dark" onClick={send} disabled={!text.trim()} title="⌘/Ctrl+Enter" className="h-9">
                <Send /> {run.running ? "Gửi thêm" : "Gửi"}
              </Button>
            </span>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 px-2 text-caption2 text-ph-text-secondary">
          <span className="hidden sm:inline">
            <Kbd>⌘/Ctrl</Kbd> + <Kbd>Enter</Kbd> gửi · <Kbd>@</Kbd> chèn file · <Kbd>/</Kbd> lệnh
          </span>
          {(run.status || run.model) && (
            <span className="flex flex-wrap gap-x-3 sm:ml-auto" data-testid="run-status">
              {run.status && <span>{run.status}</span>}
              {run.model && <span>Model: {run.model}</span>}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
