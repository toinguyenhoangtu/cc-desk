import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowUp, Folder, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { CFG, getJSON } from "@/lib/api";
import { basename } from "@/lib/utils";
import { useApp } from "@/store/app";
import type { DirListing } from "@/types/api";

export function FolderPickerDialog() {
  const open = useApp((s) => s.pickerOpen);
  const sessions = useApp((s) => s.sessions);
  const cwd = useApp((s) => s.current.cwd);
  const { setPickerOpen, newSession } = useApp.getState();
  const [path, setPath] = useState("");
  const [listing, setListing] = useState<DirListing | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const load = useCallback(async (p: string) => {
    setLoading(true);
    setError("");
    try {
      const d = await getJSON<DirListing>(`/api/ls?path=${encodeURIComponent(p)}`);
      setListing(d);
      setPath(d.path);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) void load(cwd || CFG.home);
  }, [open, cwd, load]);

  const recent = useMemo(() => {
    const out: string[] = [];
    for (const s of sessions) {
      if (s.kind || !s.cwd || out.includes(s.cwd)) continue;
      out.push(s.cwd);
      if (out.length >= 8) break;
    }
    return out;
  }, [sessions]);

  const dirs = listing?.entries.filter((e) => e.dir) ?? [];
  const confirm = () => {
    const target = listing?.path || path.trim();
    if (!target) return;
    newSession(target);
    setPickerOpen(false);
  };

  return (
    <Dialog open={open} onOpenChange={setPickerOpen}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>Chọn thư mục dự án</DialogTitle>
          <DialogDescription>AI sẽ làm việc trong thư mục này: đọc, sửa file và chạy lệnh ở đây.</DialogDescription>
        </DialogHeader>

        <form
          className="flex gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            void load(path.trim());
          }}
        >
          <Input value={path} onChange={(e) => setPath(e.target.value)} aria-label="Đường dẫn thư mục" className="font-mono text-caption2" />
          <Button type="button" variant="outline" disabled={!listing || loading} onClick={() => listing && load(listing.parent)}>
            <ArrowUp /> Lên thư mục cha
          </Button>
        </form>
        {error && <p className="text-caption2 text-ph-status-danger-text">{error}</p>}

        {recent.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-caption font-semibold text-ph-text-tertiary">Thư mục gần đây</span>
            <div className="flex flex-wrap gap-1.5">
              {recent.map((r) => (
                <Button key={r} type="button" size="sm" variant="secondary" title={r} onClick={() => load(r)}>
                  {basename(r)}
                </Button>
              ))}
            </div>
          </div>
        )}

        <ScrollArea className="h-64 rounded-lg border">
          <div className="flex flex-col p-1">
            {loading && (
              <div className="flex items-center gap-2 px-3 py-2 text-body2 text-ph-text-tertiary">
                <Loader2 className="size-4 animate-spin" /> Đang tải…
              </div>
            )}
            {!loading && listing && !dirs.length && (
              <div className="px-3 py-2 text-body2 text-ph-text-tertiary">Không có thư mục con.</div>
            )}
            {!loading &&
              dirs.map((d) => (
                <button
                  key={d.name}
                  type="button"
                  onClick={() => load(`${listing!.path.replace(/\/$/, "")}/${d.name}`)}
                  className="flex items-center gap-2 rounded-md px-3 py-1.5 text-left text-body2 hover:bg-ph-surface-sunken focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Folder className="size-4 shrink-0 text-ph-text-brand" />
                  <span className="truncate">{d.name}</span>
                </button>
              ))}
          </div>
        </ScrollArea>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => setPickerOpen(false)}>
            Huỷ
          </Button>
          <Button type="button" onClick={confirm} disabled={!listing || loading}>
            Dùng thư mục này
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
