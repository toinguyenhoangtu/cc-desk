import { niceTicks, scaleLinear, stepPath } from "@/lib/chart";
import { cn } from "@/lib/utils";
export interface ChartSeries {
  name: string;
  values: number[];
  /** tên biến CSS, ví dụ "--chart-1" */
  color: string;
}
const W = 640;
const PAD = { l: 44, r: 24, t: 10, b: 24 };
/** Biểu đồ bậc thang nhiều đường, lưới ngang nét đứt, nhãn trục tối giản. Các series cùng độ dài với labels. */
export function StepLineChart({
  series, labels, height = 220, formatY = (n) => String(n), className,
}: {
  series: ChartSeries[];
  labels: string[];
  height?: number;
  formatY?: (n: number) => string;
  className?: string;
}) {
  const n = labels.length;
  if (n < 2 || !series.length) return null;
  const all = series.flatMap((s) => s.values);
  const ticks = niceTicks(Math.min(0, ...all), Math.max(0, ...all), 4);
  const top = ticks[ticks.length - 1];
  const bottom = ticks[0];
  const x = scaleLinear([0, n - 1], [PAD.l, W - PAD.r]);
  const y = scaleLinear([bottom, top], [height - PAD.b, PAD.t]);
  const every = Math.ceil(n / 7);
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className={cn("w-full", className)} role="img" aria-label="Biểu đồ bậc thang">
      {ticks.map((t) => (
        <g key={t}>
          <line x1={PAD.l} x2={W - PAD.r} y1={y(t)} y2={y(t)} stroke="rgb(var(--ph-color-border-divider))" strokeDasharray="3 4" strokeWidth={1} />
          <text x={PAD.l - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" fontSize={11} fill="rgb(var(--ph-color-text-secondary))">
            {formatY(t)}
          </text>
        </g>
      ))}
      {labels.map((l, i) =>
        i % every === 0 || i === n - 1 ? (
          <text key={`${l}-${i}`} x={x(i)} y={height - 6} textAnchor="middle" fontSize={11} fill="rgb(var(--ph-color-text-secondary))">
            {l}
          </text>
        ) : null,
      )}
      {series.map((s) => {
        const c = `rgb(var(${s.color}))`;
        const pts = s.values.map((v, i) => ({ x: x(i), y: y(v) }));
        return (
          <g key={s.name}>
            <path d={stepPath(pts)} fill="none" stroke={c} strokeWidth={2} strokeLinejoin="round" />
            <circle cx={pts[n - 1].x} cy={pts[n - 1].y} r={3.5} fill={c} stroke="rgb(var(--ph-color-surface-base))" strokeWidth={2} />
          </g>
        );
      })}
    </svg>
  );
}
