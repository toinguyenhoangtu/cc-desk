import { useEffect, useRef, useState, type ReactNode } from "react";
import { Code2, Copy, Download, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Markdown } from "@/components/Markdown";
import { Button } from "@/components/ui/button";
import { postJSON, rawUrl } from "@/lib/api";
import { basename, ext } from "@/lib/utils";
import { SheetView } from "./SheetView";
const MD = ["md", "markdown", "mdx"];
const HTML = ["html", "htm"];
const IMG = ["png", "jpg", "jpeg", "gif", "webp", "bmp", "ico"];
const VIDEO = ["mp4", "webm", "mov"];
const AUDIO = ["wav", "mp3", "m4a", "ogg"];
const SHEET = ["xlsx", "xls", "xlsm", "xlsb", "ods", "csv", "tsv"];
const MAX_CODE = 800000;
type Kind = "md" | "mmd" | "html" | "svg" | "img" | "pdf" | "video" | "audio" | "sheet" | "code";
function kindOf(p: string): Kind {
  const x = ext(p);
  if (MD.includes(x)) return "md";
  if (x === "mmd") return "mmd";
  if (HTML.includes(x)) return "html";
  if (x === "svg") return "svg";
  if (IMG.includes(x)) return "img";
  if (x === "pdf") return "pdf";
  if (VIDEO.includes(x)) return "video";
  if (AUDIO.includes(x)) return "audio";
  if (SHEET.includes(x)) return "sheet";
  return "code";
}
// các loại cần đọc nội dung text (để hiển thị, xem nguồn hoặc copy)
const TEXT_KINDS: Kind[] = ["md", "mmd", "html", "svg", "code"];
type Status = { s: "loading" } | { s: "ok" } | { s: "gone" } | { s: "error"; msg: string };
class Gone extends Error {}
/** Xem một file theo đuôi (giống preview của giao diện cũ). html chạy trong iframe sandbox, svg qua <img>. */
export function FilePreview({ path, reloadKey, onGone }: { path: string; reloadKey: number; onGone: (p: string) => void }) {
  const kind = kindOf(path);
  const url = rawUrl(path);
  const [status, setStatus] = useState<Status>({ s: "loading" });
  const [text, setText] = useState("");
  const [srcMode, setSrcMode] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const gone = () => {
    setStatus({ s: "gone" });
    onGone(path);
  };
  useEffect(() => {
    setSrcMode(false);
  }, [path]);
  useEffect(() => {
    let cancelled = false;
    setStatus({ s: "loading" });
    setText("");
    (async () => {
      // ảnh/pdf/video không báo lỗi khi file mất → hỏi /api/stat trước
      const st = await postJSON<Record<string, { exists: boolean }>>("/api/stat", { paths: [path] }).catch(() => null);
      if (st && st[path] && !st[path].exists) throw new Gone();
      if (TEXT_KINDS.includes(kind)) {
        const r = await fetch(url);
        if (r.status === 404) throw new Gone();
        if (!r.ok) throw new Error(`Lỗi ${r.status}`);
        const t = await r.text();
        if (!cancelled) setText(t);
      }
      if (!cancelled) setStatus({ s: "ok" });
    })().catch((e: Error) => {
      if (cancelled) return;
      if (e instanceof Gone) gone();
      else setStatus({ s: "error", msg: e.message });
    });
    return () => {
      cancelled = true;
    };
    // gone/onGone đổi mỗi lần render: chỉ tải lại khi file hoặc reloadKey đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [path, reloadKey, kind, url]);
  const copy = () => {
    const t = text || bodyRef.current?.innerText || "";
    navigator.clipboard.writeText(t).then(
      () => toast.success("Đã copy"),
      () => toast.error("Không copy được"),
    );
  };
  let body: ReactNode;
  if (status.s === "loading")
    body = (
      <div className="flex items-center gap-2 p-4 text-body2 text-ph-text-secondary">
        <Loader2 className="size-4 animate-spin" /> Đang tải…
      </div>
    );
  else if (status.s === "gone")
    body = (
      <div className="m-4 whitespace-pre-wrap break-all rounded-lg bg-ph-status-warning-subtle px-3 py-2 text-caption2 text-foreground">
        File không còn tồn tại (đã bị xoá hoặc đổi tên):{"\n"}
        {path}
      </div>
    );
  else if (status.s === "error")
    body = <div className="m-4 rounded-lg bg-ph-status-danger-subtle px-3 py-2 text-caption2 text-ph-status-danger-text">{status.msg}</div>;
  else if (srcMode) body = <pre className="whitespace-pre-wrap break-words p-4 font-mono text-caption2">{text.slice(0, MAX_CODE)}</pre>;
  else
    switch (kind) {
      case "md":
        body = <Markdown text={text} className="p-card" />;
        break;
      case "mmd":
        body = <Markdown text={"```mermaid\n" + text + "\n```"} className="p-card" />;
        break;
      case "html":
        body = <iframe key={reloadKey} title={basename(path)} sandbox="allow-scripts allow-popups" src={url} className="size-full min-h-[60vh] border-0 bg-white" />;
        break;
      case "svg":
      case "img":
        body = (
          <div className="flex justify-center p-4">
            <img key={reloadKey} src={url} alt={basename(path)} className="max-h-[75vh] max-w-full object-contain" />
          </div>
        );
        break;
      case "pdf":
        body = <iframe key={reloadKey} title={basename(path)} src={url} className="size-full min-h-[70vh] border-0" />;
        break;
      case "video":
        body = (
          <div className="flex justify-center p-4">
            <video key={reloadKey} controls src={url} className="max-w-full" />
          </div>
        );
        break;
      case "audio":
        body = (
          <div className="p-4">
            <audio key={reloadKey} controls src={url} />
          </div>
        );
        break;
      case "sheet":
        body = <SheetView key={reloadKey} url={url} onText={setText} onGone={gone} />;
        break;
      default:
        body = <pre className="overflow-auto p-4 font-mono text-caption2">{text.slice(0, MAX_CODE)}</pre>;
    }
  return (
    <div className="flex min-h-0 flex-1 flex-col border-t" data-testid="file-preview" data-path={path}>
      <div className="flex min-h-control-lg shrink-0 flex-wrap items-center gap-x-2 gap-y-1 border-b px-3 py-1">
        <span className="min-w-0 flex-1 basis-40 break-all text-label2 font-semibold" title={path}>
          {basename(path)}
        </span>
        <div className="ml-auto flex items-center gap-1">
        <Button
          variant={srcMode ? "secondary" : "ghost"}
          size="sm"
          disabled={status.s !== "ok"}
          onClick={() => {
            if (!srcMode && !text) return toast("File này không có mã nguồn dạng text");
            setSrcMode(!srcMode);
          }}
        >
          <Code2 /> Nguồn
        </Button>
        <Button variant="ghost" size="sm" disabled={status.s !== "ok"} onClick={copy}>
          <Copy /> Copy
        </Button>
        <Button variant="ghost" size="sm" asChild>
          <a href={url} download={basename(path)}>
            <Download /> Tải
          </a>
        </Button>
        <Button variant="ghost" size="icon" asChild>
          <a href={url} target="_blank" rel="noopener noreferrer" title="Mở tab mới" aria-label="Mở tab mới">
            <ExternalLink />
          </a>
        </Button>
        </div>
      </div>
      <div ref={bodyRef} className="min-h-0 flex-1 overflow-auto" data-testid="file-body">
        {body}
      </div>
    </div>
  );
}
