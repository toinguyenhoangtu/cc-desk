import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight, Minus } from "lucide-react";
import { cn } from "@/lib/utils";
export interface Delta {
  text: string;
  /** up/down chỉ là hướng thay đổi; tone quyết định màu (chi phí tăng là xấu) */
  direction: "up" | "down" | "flat";
  tone?: "good" | "bad" | "neutral";
}
function DeltaChip({ d }: { d: Delta }) {
  const Icon = d.direction === "up" ? ArrowUpRight : d.direction === "down" ? ArrowDownRight : Minus;
  const tone = d.tone ?? "neutral";
  return (
    <span
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md px-1.5 py-0.5 text-body3 font-medium",
        tone === "good" && "bg-ph-status-done-subtle text-ph-text-primary",
        tone === "bad" && "bg-ph-status-error-subtle text-ph-text-primary",
        tone === "neutral" && "bg-ph-surface-sunken text-ph-text-secondary",
      )}
    >
      <Icon className={cn("size-3.5", tone === "good" && "text-ph-status-done", tone === "bad" && "text-ph-status-error")} aria-hidden />
      {d.text}
    </span>
  );
}
export interface KpiCardProps {
  title: string;
  icon?: ReactNode;
  /** Nút icon góc phải (thường là IconButton ghost) */
  actions?: ReactNode;
  value: ReactNode;
  delta?: Delta;
  hint?: string;
  /** Biểu đồ nhỏ dưới số liệu */
  children?: ReactNode;
  className?: string;
}
/** Thẻ số liệu: tiêu đề + nút, số lớn, chip chênh lệch, biểu đồ. */
export function KpiCard({ title, icon, actions, value, delta, hint, children, className }: KpiCardProps) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-3 rounded-lg border bg-ph-surface-base p-4 shadow-crm-card", className)}>
      <header className="flex items-center gap-2">
        {icon && <span className="flex size-7 items-center justify-center rounded-md bg-ph-surface-sunken text-ph-text-secondary [&_svg]:size-4">{icon}</span>}
        <h3 className="min-w-0 flex-1 truncate text-body2 font-medium text-ph-text-secondary">{title}</h3>
        {actions && <div className="flex items-center gap-0.5">{actions}</div>}
      </header>
      <div className="flex flex-wrap items-end gap-x-2 gap-y-1">
        <span className="text-title3 font-semibold tabular-nums text-foreground">{value}</span>
        {delta && <DeltaChip d={delta} />}
      </div>
      {hint && <p className="-mt-1.5 text-body3 text-ph-text-secondary">{hint}</p>}
      {children}
    </section>
  );
}
