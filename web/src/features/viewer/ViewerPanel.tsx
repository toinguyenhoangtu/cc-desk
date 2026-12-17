import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUp, File, FileCode, FileJson, FileSpreadsheet, FileText, Film, Folder, Globe, Image, Music, RefreshCw, X,
  type LucideIcon,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getJSON, postJSON } from "@/lib/api";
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
const iconFor = (p: string) => ICONS[ext(p)] || File;
type Stat = Record<string, { exists: boolean; mtime?: number }>;
function Row({
  icon: Icon, name, meta, title, active, onClick, dir,
}: { icon: LucideIcon; name: string; meta?: string; title?: string; active?: boolean; onClick: () => void; dir?: boolean }) {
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
      <span className="truncate">{name}</span>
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
  if (!viewer.open) return null;
  const base = (listing?.path || viewer.dir).replace(/\/$/, "");
  const rel = (p: string) => (cwd && p.startsWith(cwd + "/") ? p.slice(cwd.length + 1) : p);
  const openFile = (p: string) => {
    if (p === viewer.file) setReloadKey((k) => k + 1);
    else setViewer({ file: p });
  };
  return (
    <aside
      className="fixed inset-y-0 right-0 top-14 z-40 flex w-[min(100%,560px)] shrink-0 flex-col border-l bg-ph-surface-base shadow-xl lg:static lg:z-auto lg:w-[36%] lg:min-w-[340px] lg:max-w-[640px] lg:shadow-none"
      data-testid="viewer"
    >
      <div className="flex shrink-0 items-center gap-1 px-4 pb-1 pt-3">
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
      <form
        className="flex shrink-0 items-center gap-1 px-4 pb-2"
        onSubmit={(e) => {
          e.preventDefault();
          if (pathInput.trim()) void openDir(pathInput.trim());
        }}
      >
        <Input
          value={pathInput}
          onChange={(e) => setPathInput(e.target.value)}
          aria-label="Đường dẫn trình xem"
          title={pathInput}
          className="h-8 font-mono text-caption2"
        />
        <Button type="button" variant="outline" size="sm" disabled={!listing?.parent} onClick={() => listing && openDir(listing.parent)} title="Lên thư mục cha">
          <ArrowUp /> Lên
        </Button>
      </form>
      <div className="shrink-0 border-b px-4 pb-2">
        <Tabs value={viewer.tab} onValueChange={(t) => setViewer({ tab: t as ViewerTab })}>
          <TabsList className="w-full">
            <TabsTrigger value="tree" className="flex-1">
              Thư mục
            </TabsTrigger>
            <TabsTrigger value="touched" className="flex-1">
              File AI đã sửa{viewer.touched.length ? ` (${viewer.touched.length})` : ""}
            </TabsTrigger>
          </TabsList>
        </Tabs>
      </div>
      <ScrollArea className={cn("min-h-0", viewer.file ? "h-[35%] shrink-0 border-b" : "flex-1")}>
        <div className="flex flex-col p-2" data-testid={`viewer-list-${viewer.tab}`}>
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
                    meta={`${m ? relTime(m * 1000) + " · " : ""}${rel(p)}`}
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
      </ScrollArea>
      {viewer.file && <FilePreview path={viewer.file} reloadKey={reloadKey} onGone={onGone} />}
    </aside>
  );
}
