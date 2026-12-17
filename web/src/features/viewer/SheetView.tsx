import { useEffect, useMemo, useState } from "react";
import DOMPurify from "dompurify";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
type XLSXMod = typeof import("xlsx");
type WorkBook = import("xlsx").WorkBook;
let xlsxReady: Promise<XLSXMod> | null = null;
const loadXlsx = () => (xlsxReady ??= import("xlsx"));
/** Bảng tính (xlsx/xls/ods/csv/tsv): SheetJS nạp khi cần, HTML của sheet đi qua DOMPurify. */
export function SheetView({
  url,
  onText,
  onGone,
}: {
  url: string;
  onText: (text: string) => void;
  onGone: () => void;
}) {
  const [state, setState] = useState<{ x: XLSXMod; wb: WorkBook } | null>(null);
  const [error, setError] = useState("");
  const [idx, setIdx] = useState(0);
  useEffect(() => {
    let cancelled = false;
    setState(null);
    setError("");
    setIdx(0);
    (async () => {
      const [x, r] = await Promise.all([loadXlsx(), fetch(url)]);
      if (r.status === 404) {
        if (!cancelled) onGone();
        return;
      }
      if (!r.ok) throw new Error(`Lỗi ${r.status}`);
      const wb = x.read(await r.arrayBuffer(), { type: "array", codepage: 65001 });
      if (cancelled) return;
      setState({ x, wb });
      onText(wb.SheetNames.map((n) => `# ${n}\n` + x.utils.sheet_to_csv(wb.Sheets[n])).join("\n\n"));
    })().catch((e: Error) => !cancelled && setError(e.message));
    return () => {
      cancelled = true;
    };
    // onText/onGone đổi theo mỗi lần render của cha: chỉ đọc lại khi url đổi
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  const html = useMemo(() => {
    if (!state) return "";
    const name = state.wb.SheetNames[idx];
    return name ? DOMPurify.sanitize(state.x.utils.sheet_to_html(state.wb.Sheets[name])) : "";
  }, [state, idx]);
  if (error) return <div className="m-4 rounded-xl bg-ph-status-danger-subtle px-3 py-2 text-caption2 text-ph-status-danger-text">{error}</div>;
  if (!state)
    return (
      <div className="flex items-center gap-2 p-4 text-body2 text-ph-text-secondary">
        <Loader2 className="size-4 animate-spin" /> Đang đọc bảng tính…
      </div>
    );
  return (
    <div className="flex min-h-0 flex-col">
      {state.wb.SheetNames.length > 1 && (
        <div className="flex flex-wrap gap-1 border-b px-3 py-2">
          {state.wb.SheetNames.map((n, i) => (
            <button
              key={n}
              type="button"
              onClick={() => setIdx(i)}
              className={cn(
                "rounded-full px-3 py-1 text-caption2",
                i === idx ? "bg-ph-action-secondary text-ph-action-on-secondary" : "text-ph-text-secondary hover:bg-ph-surface-sunken",
              )}
            >
              {n}
            </button>
          ))}
        </div>
      )}
      <div
        className="overflow-auto p-3 text-caption2 [&_td]:border [&_td]:border-ph-border-default [&_td]:px-2 [&_td]:py-1 [&_table]:border-collapse"
        dangerouslySetInnerHTML={{ __html: html }}
      />
    </div>
  );
}
