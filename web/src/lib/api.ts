import type { BootConfig } from "@/types/api";

const boot = window.__CCDESK__;

export const TOKEN: string = boot?.token ?? "";
export const CFG: BootConfig = boot?.cfg ?? { home: "", claude: false, ai: {}, api: 0 };

const headers = () => ({ "Content-Type": "application/json", "X-Token": TOKEN });

async function parse<T>(r: Response): Promise<T> {
  let body: unknown = null;
  try {
    body = await r.json();
  } catch {
    if (!r.ok) throw new Error(`Lỗi ${r.status}`);
  }
  if (!r.ok) {
    const msg = (body as { error?: string } | null)?.error;
    throw new Error(msg || `Lỗi ${r.status}`);
  }
  return body as T;
}

export async function getJSON<T>(path: string, init?: RequestInit): Promise<T> {
  return parse<T>(await fetch(path, { ...init, headers: headers() }));
}

export async function postJSON<T>(path: string, body: unknown, init?: RequestInit): Promise<T> {
  return parse<T>(await fetch(path, { ...init, method: "POST", headers: headers(), body: JSON.stringify(body) }));
}

/** POST trả về stream (NDJSON) — người gọi tự đọc body. */
export function postStream(path: string, body: unknown, init?: RequestInit): Promise<Response> {
  return fetch(path, { ...init, method: "POST", headers: headers(), body: JSON.stringify(body) });
}

export function getStream(path: string, init?: RequestInit): Promise<Response> {
  return fetch(path, { ...init, headers: headers() });
}

/** URL đọc file thô qua server (giống rawUrl của giao diện cũ). */
export const rawUrl = (p: string) => `/raw/${TOKEN}` + p.split("/").map(encodeURIComponent).join("/");
