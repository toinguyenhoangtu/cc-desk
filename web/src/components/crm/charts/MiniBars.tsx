import { barRects } from "@/lib/chart";
import { cn } from "@/lib/utils";
const W = 120;
/** Cột nhỏ theo ngày; cột cuối (hôm nay) đậm hơn. */
export function MiniBars({
  values, height = 40, color = "--chart-1", label, className,
}: { values: number[]; height?: number; color?: string; label?: string; className?: string }) {
  if (!values.length) return null;
  const rects = barRects(values, { width: W, height, gap: 3 });
  const c = `rgb(var(${color}))`;
  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      preserveAspectRatio="none"
      className={cn("w-full", className)}
      style={{ height }}
      role="img"
      aria-label={label ?? "Biểu đồ cột"}
    >
      {rects.map((r, i) => (
        <rect
          key={i}
          x={r.x}
          y={values[i] > 0 ? r.y : height - 1}
          width={r.w}
          height={values[i] > 0 ? Math.max(r.h, 1.5) : 1}
          rx={1.5}
          fill={c}
          fillOpacity={i === rects.length - 1 ? 1 : values[i] > 0 ? 0.35 : 0.15}
        />
      ))}
    </svg>
  );
}
