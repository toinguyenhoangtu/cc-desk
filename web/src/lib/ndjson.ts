/** Lỗi HTTP từ server khi mở stream (kèm status để vòng nối lại phân biệt 404 / lỗi khác). */
export class HttpError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "HttpError";
    this.status = status;
  }
}

/** Đọc NDJSON (/api/run, /api/run/attach): gọi onLine cho từng dòng không rỗng. */
export async function readNdjson(res: Response, onLine: (line: string) => void): Promise<void> {
  if (!res.ok) {
    const j = (await res.json().catch(() => ({}))) as { error?: string };
    throw new HttpError(j.error || String(res.status), res.status);
  }
  if (!res.body) return;
  const reader = res.body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n")) >= 0) {
      const line = buf.slice(0, i).trim();
      buf = buf.slice(i + 1);
      if (line) onLine(line);
    }
  }
  const rest = (buf + dec.decode()).trim();
  if (rest) onLine(rest);
}
