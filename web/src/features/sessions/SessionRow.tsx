import { useEffect, useRef, useState } from "react";
import { CircleAlert, FolderOpen, Pencil, ShieldAlert, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { KIND_LABEL, cleanTitle, cn, headerTitle, relTime } from "@/lib/utils";
import type { SessionSummary } from "@/types/api";
import { STATUS_LABEL, projectColor, projectInitial, projectName, type SessionStatus } from "./projects";

export function ProjectAvatar({ cwd, small }: { cwd: string; small?: boolean }) {
  return (
    <span
      aria-hidden
      data-avatar={projectInitial(cwd)}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center font-semibold text-white",
        cwd ? projectColor(cwd) : "bg-ph-text-tertiary",
        small ? "size-5 rounded-full text-caption" : "size-6 rounded-md text-caption",
      )}
    >
      {projectInitial(cwd)}
    </span>
  );
}

/** Chấm trạng thái: đang chạy (xanh, nhấp nháy) · chờ cho phép (khiên cam) · lỗi (đỏ). Không có trạng thái = ô trống giữ thẳng hàng. */
export function StatusDot({ status }: { status?: SessionStatus }) {
  const box = "flex size-3.5 shrink-0 items-center justify-center";
  if (!status) return <span className={box} aria-hidden />;
  const label = STATUS_LABEL[status];
  return (
    <span className={box} role="img" aria-label={label} title={label} data-status-dot={status}>
      {status === "run" ? (
        <span className="relative flex size-2.5">
          <span className="absolute inline-flex size-full rounded-full bg-ph-status-success-solid opacity-60 motion-safe:animate-ping" />
          <span className="relative inline-flex size-2.5 rounded-full bg-ph-status-success-solid" />
        </span>
      ) : status === "ask" ? (
        <ShieldAlert className="size-3.5 text-ph-status-warning-solid" />
      ) : (
        <CircleAlert className="size-3.5 text-ph-status-danger-solid" />
      )}
    </span>
  );
}

const STATUS_TEXT: Record<SessionStatus, [string, string]> = {
  run: ["Đang chạy", "text-ph-status-success-text"],
  ask: ["Chờ duyệt", "text-ph-status-warning-text"],
  error: ["Lỗi", "text-ph-status-danger-text"],
};

function Highlight({ text, q }: { text: string; q: string }) {
  const i = q ? text.toLowerCase().indexOf(q) : -1;
  if (i < 0) return <>{text}</>;
  return (
    <>
      {text.slice(0, i)}
      <mark className="rounded bg-ph-status-warning-subtle px-0.5 text-foreground">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

function RenameInput({ initial, onDone }: { initial: string; onDone: (title: string | null) => void }) {
  const [v, setV] = useState(initial);
  const ref = useRef<HTMLInputElement>(null);
  const done = useRef(false);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  const finish = (t: string | null) => {
    if (done.current) return;
    done.current = true;
    onDone(t);
  };
  return (
    <input
      ref={ref}
      value={v}
      maxLength={140}
      aria-label="Tên phiên"
      onChange={(e) => setV(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === "Enter") finish(v);
        if (e.key === "Escape") {
          e.stopPropagation(); // Esc không đóng ngăn kéo
          finish(null);
        }
      }}
      onBlur={() => finish(v)}
      className="h-8 min-w-0 flex-1 rounded-md border border-ph-border-focus bg-ph-surface-input px-2 text-body2 text-foreground outline-none ring-2 ring-ring/20"
    />
  );
}

export interface SessionRowProps {
  s: SessionSummary;
  q: string;
  active: boolean;
  status?: SessionStatus;
  /** Kết quả tìm: hiện thêm dự án + đoạn khớp */
  search?: boolean;
  editing: boolean;
  onOpen: () => void;
  onStartRename: () => void;
  onRename: (title: string | null) => void;
  onOpenFolder: () => void;
  onDelete: () => void;
}

const iconBtn =
  "inline-flex size-7 items-center justify-center rounded-md text-ph-text-secondary hover:bg-ph-surface-base hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40 [&_svg]:size-4";

export function SessionRow(p: SessionRowProps) {
  const { s, q, active, status, search, editing } = p;
  const title = cleanTitle(s.title) || s.id;
  const shownTitle = headerTitle(s.title) || title; // đường dẫn tuyệt đối trong lời nhắc thô → tên file
  const busy = status === "run" || status === "ask";
  const [txt, txtCls] = status ? STATUS_TEXT[status] : [relTime(s.mtime * 1000), "text-ph-text-secondary"];
  return (
    <div
      data-session-id={s.id}
      data-cwd={s.cwd}
      data-status={status}
      aria-current={active || undefined}
      className={cn(
        "group/row relative flex min-h-9 items-center rounded-lg transition-colors",
        active ? "bg-accent" : "hover:bg-ph-surface-sunken focus-within:bg-ph-surface-sunken",
      )}
    >
      {editing ? (
        <div className="flex min-w-0 flex-1 items-center gap-2 py-0.5 pl-2 pr-1">
          <StatusDot status={status} />
          <RenameInput initial={title} onDone={p.onRename} />
        </div>
      ) : (
        <>
          <button
            type="button"
            onClick={p.onOpen}
            title={title}
            className="flex min-w-0 flex-1 items-start gap-2 rounded-lg py-2 pl-2 pr-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <span className="flex h-5 items-center">
              <StatusDot status={status} />
            </span>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className={cn("truncate text-body2", active ? "font-semibold text-ph-text-brand" : "font-medium text-foreground")}>
                {shownTitle}
              </span>
              {search && s.snippet && (
                <span className="line-clamp-2 text-caption2 text-ph-text-secondary">
                  <Highlight text={s.snippet} q={q} />
                </span>
              )}
              {(search || s.kind) && (
                <span className="flex min-w-0 items-center gap-1.5 text-caption2 text-ph-text-secondary">
                  {search && (
                    <>
                      <ProjectAvatar cwd={s.cwd} small />
                      <span className="truncate" title={s.cwd}>
                        {projectName(s.cwd)}
                      </span>
                    </>
                  )}
                  {s.kind && (
                    <Badge variant="warning" className="shrink-0">
                      {KIND_LABEL[s.kind] ?? s.kind}
                    </Badge>
                  )}
                  {search && s.hits ? <span className="shrink-0">{s.hits} chỗ</span> : null}
                </span>
              )}
            </span>
            <span
              className={cn(
                "shrink-0 pt-px text-caption2",
                txtCls,
                status && "font-medium",
                // chỗ của nút thao tác khi rê chuột / đang chọn
                "group-hover/row:invisible group-focus-within/row:invisible",
                active && "invisible",
              )}
            >
              {txt}
            </span>
          </button>
          <div
            className={cn(
              "absolute right-1 top-1.5 items-center gap-0.5 rounded-md pl-1",
              active ? "flex bg-accent" : "hidden bg-ph-surface-sunken group-focus-within/row:flex group-hover/row:flex",
            )}
          >
            <button type="button" className={iconBtn} aria-label="Đổi tên phiên" title="Đổi tên" onClick={p.onStartRename}>
              <Pencil />
            </button>
            <button
              type="button"
              className={iconBtn}
              aria-label="Mở thư mục"
              title={`Mở thư mục trong trình xem file · ${s.cwd}`}
              disabled={!s.cwd}
              onClick={p.onOpenFolder}
            >
              <FolderOpen />
            </button>
            <button
              type="button"
              className={cn(iconBtn, busy ? "cursor-not-allowed opacity-40" : "hover:text-ph-status-danger-text")}
              aria-label="Xoá phiên"
              title={busy ? "Phiên đang chạy, đợi chạy xong rồi xoá" : "Chuyển vào Thùng rác (có Hoàn tác)"}
              aria-disabled={busy || undefined}
              onClick={p.onDelete}
            >
              <Trash2 />
            </button>
          </div>
        </>
      )}
    </div>
  );
}
