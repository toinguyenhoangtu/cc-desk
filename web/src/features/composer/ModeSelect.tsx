import { ShieldCheck } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useApp, type PermMode } from "@/store/app";
const MODES: { value: PermMode; label: string; short: string; desc: string }[] = [
  { value: "acceptEdits", label: "Tự sửa file · hỏi khi chạy lệnh", short: "Tự sửa file", desc: "AI tự sửa file, hỏi trước khi chạy lệnh" },
  { value: "default", label: "Hỏi mọi quyền (như terminal)", short: "Hỏi mọi quyền", desc: "Hỏi trước mọi thao tác" },
  { value: "plan", label: "Chỉ lập kế hoạch", short: "Chỉ lập kế hoạch", desc: "Chỉ đọc và đề xuất, không sửa gì" },
  { value: "bypassPermissions", label: "Bỏ qua mọi quyền ⚠", short: "Bỏ qua mọi quyền ⚠", desc: "Không hỏi gì, chỉ dùng khi tin tưởng" },
];
/** Chế độ quyền của claude (--permission-mode), nhớ theo thư mục. */
export function ModeSelect({ disabled }: { disabled?: boolean }) {
  const mode = useApp((s) => s.prefs.mode);
  const setPrefs = useApp((s) => s.setPrefs);
  const cur = MODES.find((m) => m.value === mode) || MODES[0];
  return (
    <Select value={mode} onValueChange={(v) => setPrefs({ mode: v as PermMode })} disabled={disabled}>
      <SelectTrigger
        className="h-control-sm w-auto max-w-48 gap-2 rounded-full text-caption2"
        aria-label="Chế độ quyền"
        title={`Chế độ quyền: ${cur.label}`}
      >
        <ShieldCheck className="size-3.5 shrink-0 text-ph-text-brand" />
        <SelectValue>{cur.short}</SelectValue>
      </SelectTrigger>
      <SelectContent>
        {MODES.map((m) => (
          <SelectItem key={m.value} value={m.value} description={m.desc}>
            {m.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
