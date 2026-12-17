import { cn } from "@/lib/utils";
/** Số đếm nhỏ ở cuối dòng nav / tiêu đề cột. tone="red" cho thông báo cần xử lý. */
export function CountPill({ value, tone = "default", className }: { value: number | string; tone?: "default" | "red" | "brand"; className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex h-[1.125rem] min-w-[1.125rem] items-center justify-center rounded-full px-1.5 text-micro font-semibold tabular-nums",
        tone === "default" && "bg-ph-text-primary/[0.07] text-ph-text-secondary",
        tone === "brand" && "bg-ph-action-secondary text-ph-action-on-secondary",
        tone === "red" && "bg-ph-status-error text-ph-status-on-solid",
        className,
      )}
    >
      {value}
    </span>
  );
}
