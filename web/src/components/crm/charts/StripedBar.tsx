import { cn } from "@/lib/utils";
export interface BarSegment {
  label: string;
  value: number;
  /** tên biến CSS, ví dụ "--chart-1" hoặc "--ph-color-status-run" */
  color: string;
}
const STRIPE = "repeating-linear-gradient(135deg, rgba(255,255,255,0.35) 0 2px, transparent 2px 6px)";
/** Thanh tiến độ nhiều đoạn có sọc chéo. Không có đoạn nào > 0 thì chỉ hiện nền xám. */
export function StripedBar({ segments, height = 10, className }: { segments: BarSegment[]; height?: number; className?: string }) {
  const total = segments.reduce((a, s) => a + Math.max(0, s.value), 0);
  return (
    <div
      className={cn("flex w-full gap-0.5 overflow-hidden rounded-full bg-ph-surface-sunken", className)}
      style={{ height }}
      role="img"
      aria-label={segments.map((s) => `${s.label} ${s.value}`).join(", ")}
    >
      {total > 0 &&
        segments
          .filter((s) => s.value > 0)
          .map((s) => (
            <span
              key={s.label}
              title={`${s.label}: ${s.value}`}
              style={{
                width: `${(s.value / total) * 100}%`,
                backgroundColor: `rgb(var(${s.color}))`,
                backgroundImage: STRIPE,
              }}
            />
          ))}
    </div>
  );
}
