import { useState } from "react";
import { Check, ChevronDown, Cpu } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";

const LEGACY_ALIASES = ["sonnet", "opus", "haiku"];

/** Chia id theo nhà cung cấp trên 9router: kr/ (Kiro), cu/ (Cursor), còn lại. */
function groupModels(ids: string[]) {
  const groups: { heading: string; ids: string[] }[] = [
    { heading: "Kiro (kr/)", ids: ids.filter((x) => x.startsWith("kr/")) },
    { heading: "Cursor (cu/)", ids: ids.filter((x) => x.startsWith("cu/")) },
    { heading: "Khác", ids: ids.filter((x) => !x.startsWith("kr/") && !x.startsWith("cu/")) },
  ];
  return groups.filter((g) => g.ids.length);
}

/** Chọn model: id 9router gửi nguyên văn làm `model` của /api/run (→ claude --model). "Mặc định" = "" → ANTHROPIC_MODEL. */
export function ModelPicker({ disabled }: { disabled?: boolean }) {
  const [open, setOpen] = useState(false);
  const value = useApp((s) => s.prefs.model);
  const agent = useApp((s) => s.agentModels);
  const setPrefs = useApp((s) => s.setPrefs);
  const viaRouter = !!agent?.via_router;
  const ids = viaRouter ? agent?.models || [] : LEGACY_ALIASES;
  const groups = viaRouter ? groupModels(ids) : [{ heading: "Model của claude", ids }];
  const unknown = value && !ids.includes(value) ? value : "";
  const defaultLabel = `Mặc định${agent?.default_model ? ` (${agent.default_model})` : ""}`;
  const pick = (v: string) => {
    setPrefs({ model: v });
    setOpen(false);
  };
  const item = (id: string, label = id) => (
    <CommandItem key={id || "__default"} value={id || "mặc định default"} keywords={id ? undefined : [agent?.default_model || ""]} onSelect={() => pick(id)} data-model={id}>
      <Check className={cn("text-ph-text-brand", value === id ? "opacity-100" : "opacity-0")} />
      <span className="truncate font-mono text-caption2">{label}</span>
    </CommandItem>
  );
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          role="combobox"
          aria-expanded={open}
          aria-label="Chọn model"
          disabled={disabled}
          className="h-control-sm max-w-56 justify-between gap-2 font-normal"
          data-testid="model-picker"
          title={value ? `Model: ${value}` : `Model mặc định: ${agent?.default_model || "theo claude"}`}
        >
          <Cpu className="text-ph-text-brand" />
          <span className={cn("truncate", value && "font-mono")}>{value || "Model mặc định"}</span>
          <ChevronDown className="opacity-60" />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-80 p-0">
        <Command>
          <CommandInput placeholder="Tìm model…" />
          <CommandList>
            <CommandEmpty>Không có model nào khớp</CommandEmpty>
            <CommandGroup>{item("", defaultLabel)}</CommandGroup>
            {unknown && <CommandGroup heading="Đã lưu">{item(unknown)}</CommandGroup>}
            {groups.map((g) => (
              <CommandGroup key={g.heading} heading={g.heading}>
                {g.ids.map((id) => item(id))}
              </CommandGroup>
            ))}
          </CommandList>
          {!viaRouter && (
            <div className="border-t px-3 py-2 text-caption text-ph-status-warning-text">
              Chưa nối 9router: chỉ có model của claude. Chạy bằng lệnh ccdesk hoặc đặt ANTHROPIC_BASE_URL.
            </div>
          )}
          {viaRouter && agent?.error && (
            <div className="border-t px-3 py-2 text-caption text-ph-status-danger-text">
              Không lấy được danh sách model: {agent.error}
            </div>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
