// Gợi ý trong ô nhập (thuần): "/" ở đầu prompt = lệnh / skill, "@" sau khoảng trắng = file trong thư mục dự án.
import type { Command } from "@/types/api";

export type AcKind = "/" | "@";
export interface AcToken {
  kind: AcKind;
  q: string;
  start: number;
}

export function acToken(text: string, caret: number): AcToken | null {
  const before = text.slice(0, caret);
  let m = /^\/([^\s]*)$/.exec(before);
  if (m) return { kind: "/", q: m[1], start: 0 };
  m = /(^|\s)@([^\s]*)$/.exec(before);
  if (m) return { kind: "@", q: m[2], start: before.length - m[2].length - 1 };
  return null;
}

/** Khớp đầu tên (cả phần sau dấu ":" của plugin:tên) trước, rồi khớp chuỗi con trong tên + mô tả; tối đa 120. */
export function filterCommands(all: Command[], query: string): Command[] {
  const q = query.toLowerCase();
  const starts = (c: Command) => {
    const n = c.name.toLowerCase();
    return n.startsWith(q) || (n.split(":").pop() || "").startsWith(q);
  };
  const pre = all.filter(starts);
  const mid = all.filter((c) => !starts(c) && `${c.name} ${c.desc}`.toLowerCase().includes(q));
  return [...pre, ...mid].slice(0, 120);
}

/** Chèn mục đã chọn thay cho token đang gõ; trả về chữ mới và vị trí con trỏ. */
export function applyCompletion(text: string, caret: number, tok: AcToken, value: string): { text: string; caret: number } {
  const rest = text.slice(caret).replace(/^[^\s]*/, "");
  const ins = tok.kind === "/" ? `/${value} ` : `@${value}${value.endsWith("/") ? "" : " "}`;
  return { text: text.slice(0, tok.start) + ins + rest, caret: tok.start + ins.length };
}
