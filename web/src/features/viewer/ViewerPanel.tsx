import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type PointerEvent as ReactPointerEvent } from "react";
import {
  ArrowUp, File, FileCode, FileJson, FileSpreadsheet, FileText, Film, Folder, Globe, Image, Music, RefreshCw, X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SegmentedTabs } from "@/components/crm";
import { getJSON, postJSON } from "@/lib/api";
import { DESKTOP_QUERY, useMediaQuery } from "@/lib/useMediaQuery";
import { basename, cn, ext, relTime } from "@/lib/utils";
import { useApp, type ViewerTab } from "@/store/app";
import type { DirListing } from "@/types/api";
import { FilePreview } from "./FilePreview";
const ICONS: Record<string, LucideIcon> = {
  md: FileText, markdown: FileText, mdx: FileText, txt: FileText,
  html: Globe, htm: Globe,
  svg: Image, png: Image, jpg: Image, jpeg: Image, gif: Image, webp: Image, bmp: Image, ico: Image,
  xlsx: FileSpreadsheet, xls: FileSpreadsheet, xlsm: FileSpreadsheet, xlsb: FileSpreadsheet, ods: FileSpreadsheet, csv: FileSpreadsheet, tsv: FileSpreadsheet,
  json: FileJson,
  pdf: FileText,
  mp4: Film, webm: Film, mov: Film,
  wav: Music, mp3: Music, m4a: Music, ogg: Music,
  ts: FileCode, tsx: FileCode, js: FileCode, jsx: FileCode, py: FileCode, cs: FileCode, go: FileCode, java: FileCode, sh: FileCode,
};
const W_KEY = "ccdesk.viewerW";
const W_MIN = 320; // px: dưới mức này danh sách + xem trước khó dùng
const CHAT_MIN = 416; // px chừa lại cho cột chat khi kéo rộng viewer
const W_STEP = 24;
const readW = () => {
  try {
    const n = Number(localStorage.getItem(W_KEY));
    return Number.isFinite(n) && n >= W_MIN ? n : null;
  } catch {
    return null;
  }
};
/** Đường dẫn ngắn: tương đối với thư mục phiên; ngoài thư mục phiên thì 2 đoạn cuối. Đầy đủ nằm ở tooltip / khi bấm vào ô. */
function shortPath(p: string, cwd: string) {
  const norm = p.replace(/\/+$/, "");
  const root = cwd.replace(/\/+$/, "");
  if (root && norm === root) return `${basename(root) || "/"} (thư mục phiên)`;
  if (root && norm.startsWith(root + "/")) return norm.slice(root.length + 1);
  const parts = norm.split("/").filter(Boolean);
  return parts.length > 2 ? `…/${parts.slice(-2).join("/")}` : norm;
}
const iconFor = (p: string) => ICONS[ext(p)] || File;
type Stat = Record<string, { exists: boolean; mtime?: number }>;
function Row({
  icon: Icon, name, meta, sub, title, active, onClick, dir,
}: { icon: LucideIcon; name: string; meta?: string; sub?: string; title?: string; active?: boolean; onClick: () => void; dir?: boolean }) {
  return (
    <button
      type="button"
      title={title}
      onClick={onClick}
      data-entry={name}
      className={cn(
        "flex w-full items-center gap-2 rounded-md px-3 py-2 text-left text-body2 hover:bg-ph-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
        active && "bg-ph-surface-subtle text-ph-text-brand",
      )}
    >
      <Icon className={cn("size-4 shrink-0", dir ? "text-ph-text-brand" : "text-ph-text-tertiary")} />
      {sub ? (
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="truncate">{name}</span>
          <span className="truncate text-caption2 text-ph-text-secondary">{sub}</span>
        </span>
      ) : (
        <span className="truncate">{name}</span>
      )}
      {meta && <span className="ml-auto shrink-0 truncate pl-2 text-caption2 text-ph-text-secondary">{meta}</span>}
    </button>
  );
}
/** Trình xem file: cây thư mục + "File AI đã sửa", xem trước file đang chọn. */
export function ViewerPanel() {
  const viewer = useApp((s) => s.viewer);
  const cwd = useApp((s) => s.current.cwd);
  const setViewer = useApp((s) => s.setViewer);
  const [listing, setListing] = useState<DirListing | null>(null);
  const [pathInput, setPathInput] = useState(viewer.dir);
  const [meta, setMeta] = useState<Stat>({});
  const [reloadKey, setReloadKey] = useState(0);
  const loadedDir = useRef("");
  const [pathFocus, setPathFocus] = useState(false);
  const asideRef = useRef<HTMLElement>(null);
  const [width, setWidth] = useState<number | null>(readW);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const clampW = (w: number) => {
    const parent = asideRef.current?.parentElement?.clientWidth ?? 1200;
    return Math.round(Math.max(W_MIN, Math.min(w, parent - CHAT_MIN)));
  };
  const saveW = (w: number | null) => {
    try {
      if (w == null) localStorage.removeItem(W_KEY);
      else localStorage.setItem(W_KEY, String(w));
    } catch {
      /* localStorage bị chặn: chỉ mất việc nhớ độ rộng */
    }
  };
  const onDragStart = (e: ReactPointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    let last: number | null = null;
    const move = (ev: PointerEvent) => {
      const right = asideRef.current?.getBoundingClientRect().right ?? ev.clientX;
      last = clampW(right - ev.clientX);
      setWidth(last);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      if (last != null) saveW(last);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  const resetW = () => {
    setWidth(null);
    saveW(null);
  };
  const onHandleKey = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    e.preventDefault();
    const cur = asideRef.current?.getBoundingClientRect().width ?? W_MIN;
    const w = clampW(cur + (e.key === "ArrowLeft" ? W_STEP : -W_STEP));
    setWidth(w);
    saveW(w);
  };
  const openDir = useCallback(
    async (p: string, quiet = false) => {
      try {
        const d = await getJSON<DirListing>(`/api/ls?path=${encodeURIComponent(p)}`);
        loadedDir.current = d.path;
        setListing(d);
        setPathInput(d.path);
        if (d.path !== useApp.getState().viewer.dir) setViewer({ dir: d.path });
      } catch (e) {
        if (!quiet) toast.error((e as Error).message);
      }
    },
    [setViewer],
  );
  // file có thể bị xoá/đổi tên bằng Bash chứ không chỉ Write/Edit → hỏi lại /api/stat
  const refreshTouched = useCallback(async () => {
    const touched = useApp.getState().viewer.touched;
    if (!touched.length) return 0;
    try {
      const st = await postJSON<Stat>("/api/stat", { paths: touched });
      setMeta((m) => ({ ...m, ...st }));
      const keep = touched.filter((p) => st[p]?.exists);
      const now = useApp.getState().viewer.touched;
      if (keep.length !== touched.length) setViewer({ touched: now.filter((p) => !touched.includes(p) || st[p]?.exists) });
      return touched.length - keep.length;
    } catch {
      return 0; // server cũ chưa có /api/stat
    }
  }, [setViewer]);
  const refreshAll = useCallback(() => {
    const v = useApp.getState().viewer;
    if (v.tab === "tree" && v.dir) void openDir(v.dir, true);
    void refreshTouched();
  }, [openDir, refreshTouched]);
  // mở / đổi thư mục (mở phiên, tạo phiên mới, bấm vào thư mục)
  useEffect(() => {
    if (viewer.open && viewer.dir && viewer.dir !== loadedDir.current) void openDir(viewer.dir, true);
  }, [viewer.open, viewer.dir, openDir]);
  useEffect(() => {
    if (viewer.open && viewer.tab === "touched") void refreshTouched();
  }, [viewer.open, viewer.tab, viewer.touched.length, refreshTouched]);
  // làm mới khi quay lại cửa sổ và mỗi 30 s khi đang hiện
  useEffect(() => {
    if (!viewer.open) return;
    let t: ReturnType<typeof setTimeout> | undefined;
    const soon = () => {
      clearTimeout(t);
      t = setTimeout(refreshAll, 500);
    };
    const onVis = () => !document.hidden && soon();
    window.addEventListener("focus", soon);
    document.addEventListener("visibilitychange", onVis);
    const iv = setInterval(() => !document.hidden && refreshAll(), 30000);
    return () => {
      clearTimeout(t);
      clearInterval(iv);
      window.removeEventListener("focus", soon);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [viewer.open, refreshAll]);
  // AI vừa sửa file: đang mở đúng file đó → tải lại; file nằm trong thư mục đang xem → làm mới danh sách
  const lastSeq = useRef(viewer.touchSeq);
  useEffect(() => {
    if (viewer.touchSeq === lastSeq.current) return;
    lastSeq.current = viewer.touchSeq;
    const fp = viewer.touched[0];
    if (!fp) return;
    if (fp === viewer.file) setReloadKey((k) => k + 1);
    else if (viewer.dir && fp.startsWith(viewer.dir.replace(/\/$/, "") + "/")) void openDir(viewer.dir, true);
  }, [viewer.touchSeq, viewer.touched, viewer.file, viewer.dir, openDir]);
  const onGone = useCallback(
    (p: string) => {
      const v = useApp.getState().viewer;
      if (v.touched.includes(p)) setViewer({ touched: v.touched.filter((x) => x !== p) });
    },
    [setViewer],
  );
  // Màn hẹp: viewer là ngăn kéo có nền mờ; Esc đóng ngăn kéo (không bị coi là "từ chối quyền" của ChatPanel)
  useEffect(() => {
    if (!viewer.open || desktop) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      if (document.querySelector('[role="alertdialog"], [data-radix-popper-content-wrapper]')) return;
      e.preventDefault();
      e.stopPropagation();
      setViewer({ open: false });
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  }, [viewer.open, desktop, setViewer]);
  if (!viewer.open) return null;
  const base = (listing?.path || viewer.dir).replace(/\/$/, "");
  const rel = (p: string) => (cwd && p.startsWith(cwd + "/") ? p.slice(cwd.length + 1) : p);
  const openFile = (p: string) => {
    if (p === viewer.file) setReloadKey((k) => k + 1);
    else setViewer({ file: p });
  };
  const shown = shortPath(pathInput, cwd);
  return (
    <>
      {!desktop && (
        <div
          className="fixed inset-x-0 bottom-0 top-header z-30 bg-black/30"
          aria-hidden
          data-testid="viewer-backdrop"
          onClick={() => setViewer({ open: false })}
        />
      )}
    <aside
      ref={asideRef}
      style={width ? ({ "--viewer-w": `${width}px` } as CSSProperties) : undefined}
      {...(desktop ? {} : { role: "dialog", "aria-label": "Trình xem file" })}
      className="fixed inset-y-0 right-0 top-header z-40 flex w-[min(92vw,28rem)] shrink-0 flex-col border-l bg-ph-surface-base shadow-crm-lifted lg:relative lg:inset-auto lg:z-auto lg:w-[var(--viewer-w,clamp(22rem,44%,40rem))] lg:min-w-[20rem] lg:max-w-[calc(100%-26rem)] lg:shadow-none"
      data-testid="viewer"
    >
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Kéo để đổi độ rộng trình xem (bấm đúp để đặt lại)"
        title="Kéo để đổi độ rộng · bấm đúp để đặt lại"
        tabIndex={0}
        data-testid="viewer-resize"
        onPointerDown={onDragStart}
        onDoubleClick={resetW}
        onKeyDown={onHandleKey}
        className="absolute inset-y-0 -left-1 z-10 hidden w-2 cursor-col-resize touch-none after:absolute after:inset-y-0 after:left-1/2 after:w-0.5 after:-translate-x-1/2 after:transition-colors hover:after:bg-ph-border-focus/50 focus-visible:outline-none focus-visible:after:bg-ph-border-focus active:after:bg-ph-border-focus lg:block"
      />
      <div className="flex h-header shrink-0 items-center gap-2 border-b px-card">
        <h2 className="grow text-label1 font-semibold">Trình xem file</h2>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          title="Làm mới"
          aria-label="Làm mới"
          onClick={async () => {
            void openDir(viewer.dir || cwd);
            const gone = await refreshTouched();
            if (viewer.file) setReloadKey((k) => k + 1);
            if (gone) toast(`Đã bỏ ${gone} file không còn tồn tại khỏi danh sách`);
          }}
        >
          <RefreshCw />
        </Button>
        <Button type="button" variant="ghost" size="icon" title="Đóng trình xem" aria-label="Đóng trình xem" onClick={() => setViewer({ open: false })}>
          <X />
        </Button>
      </div>
      <div className="flex shrink-0 flex-col gap-3 px-card pb-3 pt-3">
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            if (pathInput.trim()) void openDir(pathInput.trim());
          }}
        >
          <Input
            value={pathFocus ? pathInput : shown}
            onChange={(e) => setPathInput(e.target.value)}
            onFocus={(e) => {
              setPathFocus(true);
              const t = e.currentTarget;
              requestAnimationFrame(() => t.select());
            }}
            onBlur={() => setPathFocus(false)}
            aria-label="Đường dẫn trình xem"
            title={pathInput}
            className="h-control-sm font-mono text-caption2"
          />
          <Button type="button" variant="outline" size="sm" disabled={!listing?.parent} onClick={() => listing && openDir(listing.parent)} title="Lên thư mục cha">
            <ArrowUp /> Lên
          </Button>
        </form>
        <SegmentedTabs
          value={viewer.tab}
          onValueChange={(t) => setViewer({ tab: t as ViewerTab })}
          items={[
            { value: "tree", label: "Thư mục" },
            { value: "touched", label: `File AI đã sửa${viewer.touched.length ? ` (${viewer.touched.length})` : ""}` },
          ]}
        />
      </div>
      {/* Danh sách vừa nội dung (tối đa 40% chiều cao, cuộn nếu dài); xem trước chiếm phần còn lại */}
      <div className={cn("min-h-0 overflow-y-auto border-t", viewer.file ? "max-h-[40%] shrink-0" : "flex-1")}>
        <div className="flex flex-col px-1 py-2" data-testid={`viewer-list-${viewer.tab}`}>
          {viewer.tab === "touched" ? (
            viewer.touched.length ? (
              viewer.touched.map((p) => {
                const m = meta[p]?.mtime;
                return (
                  <Row
                    key={p}
                    icon={iconFor(p)}
                    name={basename(p)}
                    title={p}
                    sub={`${m ? relTime(m * 1000) + " · " : ""}${rel(p)}`}
                    active={p === viewer.file}
                    onClick={() => openFile(p)}
                  />
                );
              })
            ) : (
              <div className="px-3 py-2 text-body2 text-ph-text-secondary">AI chưa ghi/sửa file nào trong phiên này</div>
            )
          ) : listing ? (
            listing.entries.length ? (
              listing.entries.map((e) => {
                const p = `${base}/${e.name}`;
                return e.dir ? (
                  <Row key={e.name} icon={Folder} dir name={e.name} onClick={() => openDir(p)} />
                ) : (
                  <Row
                    key={e.name}
                    icon={iconFor(e.name)}
                    name={e.name}
                    meta={relTime(e.mtime * 1000)}
                    active={p === viewer.file}
                    onClick={() => openFile(p)}
                  />
                );
              })
            ) : (
              <div className="px-3 py-2 text-body2 text-ph-text-secondary">Thư mục trống</div>
            )
          ) : (
            <div className="px-3 py-2 text-body2 text-ph-text-secondary">Đang tải…</div>
          )}
        </div>
      </div>
      {viewer.file && <FilePreview path={viewer.file} reloadKey={reloadKey} onGone={onGone} />}
    </aside>
    </>
  );
}
