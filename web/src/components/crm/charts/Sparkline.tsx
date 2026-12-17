import { linePath, scaleLinear } from "@/lib/chart";
import { cn } from "@/lib/utils";
const W = 120;
/** Đường mảnh có vùng tô nhạt phía dưới, không trục. Cần ít nhất 2 điểm. */
export function Sparkline({
  values, height = 36, color = "--chart-1", label, className,
}: { values: number[]; height?: number; color?: string; label?: string; className?: string }) {
  if (values.length < 2) return null;
  const max = Math.max(...values, 0);
  const min = Math.min(...values, 0);
  const x = scaleLinear([0, values.length - 1], [1, W - 1]);
  const y = scaleLinear([min, max === min ? min + 1 : max], [height - 2, 2]);
  const pts = values.map((v, i) => ({ x: x(i), y: y(v) }));
  const line = linePath(pts);
  const area = `${line} L${pts[pts.length - 1].x} ${height} L${pts[0].x} ${height} Z`;
  const c = `rgb(var(${color}))`;
  return (
    <svg
      viewBox={`0 0 ${W} ${height}`}
      preserveAspectRatio="none"
      className={cn("w-full", className)}
      style={{ height }}
      role="img"
      aria-label={label ?? "Biểu đồ đường"}
    >
      <path d={area} fill={c} fillOpacity={0.1} />
      <path d={line} fill="none" stroke={c} strokeWidth={1.75} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}
