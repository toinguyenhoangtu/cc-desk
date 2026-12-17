// Toán biểu đồ thuần (không DOM) cho các biểu đồ SVG tự viết ở components/crm/charts.
export interface Pt {
  x: number;
  y: number;
}
export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}
const f = (n: number) => String(Math.round(n * 100) / 100);
/** Hàm tuyến tính domain → range. domain suy biến (min = max) trả về giữa range. */
export function scaleLinear(domain: [number, number], range: [number, number]): (v: number) => number {
  const [d0, d1] = domain;
  const [r0, r1] = range;
  if (d1 === d0) return () => (r0 + r1) / 2;
  return (v) => r0 + ((v - d0) / (d1 - d0)) * (r1 - r0);
}
/** Các mốc "tròn" phủ [min, max], khoảng 'count' bước (1/2/5 × 10^k). Giá trị suy biến mở về 0. */
export function niceTicks(min: number, max: number, count = 4): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || count < 1) return [];
  if (max < min) [min, max] = [max, min];
  if (max === min) {
    if (min === 0) max = 1;
    else if (min > 0) min = 0;
    else max = 0;
  }
  const raw = (max - min) / count;
  const mag = Math.pow(10, Math.floor(Math.log10(raw)));
  const norm = raw / mag;
  const step = (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
  const start = Math.floor(min / step) * step;
  const end = Math.ceil(max / step) * step;
  const decimals = Math.max(0, -Math.floor(Math.log10(step)));
  const out: number[] = [];
  for (let i = 0; start + i * step <= end + step / 1e6; i++) out.push(Number((start + i * step).toFixed(decimals)));
  return out;
}
/** Đường gấp khúc qua các điểm. */
export function linePath(pts: Pt[]): string {
  return pts.map((p, i) => `${i ? "L" : "M"}${f(p.x)} ${f(p.y)}`).join(" ");
}
/** Đường bậc thang: đi ngang tới giữa hai điểm, đổi mức, đi tiếp (hợp số liệu theo ngày). */
export function stepPath(pts: Pt[]): string {
  if (!pts.length) return "";
  let d = `M${f(pts[0].x)} ${f(pts[0].y)}`;
  for (let i = 1; i < pts.length; i++) {
    const mid = (pts[i - 1].x + pts[i].x) / 2;
    d += ` H${f(mid)} V${f(pts[i].y)} H${f(pts[i].x)}`;
  }
  return d;
}
/** Các cột cùng độ rộng nằm trong khung width × height; giá trị âm coi như 0. */
export function barRects(
  values: number[],
  opts: { width: number; height: number; gap?: number; max?: number },
): Rect[] {
  const n = values.length;
  if (!n) return [];
  const gap = opts.gap ?? 2;
  const w = Math.max(0, (opts.width - gap * (n - 1)) / n);
  const max = opts.max ?? Math.max(...values, 0);
  return values.map((v, i) => {
    const h = max > 0 ? (Math.max(0, v) / max) * opts.height : 0;
    return { x: i * (w + gap), y: opts.height - h, w, h };
  });
}
