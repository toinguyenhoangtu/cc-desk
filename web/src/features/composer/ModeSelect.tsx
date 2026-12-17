import { ShieldCheck } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp, type PermMode } from "@/store/app";

const MODES: { value: PermMode; label: string }[] = [
  { value: "acceptEdits", label: "Tự sửa file · hỏi khi chạy lệnh" },
  { value: "default", label: "Hỏi mọi quyền (như terminal)" },
  { value: "plan", label: "Chỉ lập kế hoạch" },
  { value: "bypassPermissions", label: "Bỏ qua mọi quyền ⚠" },
];

/** Chế độ quyền của claude (--permission-mode), nhớ theo thư mục. */
export function ModeSelect({ disabled }: { disabled?: boolean }) {
  const mode = useApp((s) => s.prefs.mode);
  const setPrefs = useApp((s) => s.setPrefs);
  return (
    <Select value={mode} onValueChange={(v) => setPrefs({ mode: v as PermMode })} disabled={disabled}>
      <SelectTrigger className="h-8 w-auto max-w-64 gap-1.5 text-caption2" aria-label="Chế độ quyền" title="Chế độ quyền">
        <ShieldCheck className="size-3.5 shrink-0 text-ph-text-brand" />
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {MODES.map((m) => (
          <SelectItem key={m.value} value={m.value}>
            {m.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
