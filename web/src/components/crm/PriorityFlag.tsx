import { Flag } from "lucide-react";
import { cn } from "@/lib/utils";
export type Priority = "high" | "medium" | "low";
const MAP: Record<Priority, { label: string; cls: string }> = {
  high: { label: "Cao", cls: "text-ph-status-error" },
  medium: { label: "Trung bình", cls: "text-ph-status-ask" },
  low: { label: "Thấp", cls: "text-ph-status-run" },
};
/** Cờ ưu tiên (icon màu + nhãn tuỳ chọn). */
export function PriorityFlag({ level, showLabel = false, className }: { level: Priority; showLabel?: boolean; className?: string }) {
  const m = MAP[level];
  return (
    <span className={cn("inline-flex items-center gap-1 text-body3 text-ph-text-secondary", className)} title={`Ưu tiên ${m.label}`}>
      <Flag className={cn("size-3.5 fill-current", m.cls)} aria-hidden />
      {showLabel ? m.label : <span className="sr-only">Ưu tiên {m.label}</span>}
    </span>
  );
}
