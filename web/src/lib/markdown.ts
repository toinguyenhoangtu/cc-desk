import DOMPurify from "dompurify";
import { marked } from "marked";

/** Markdown → HTML đã làm sạch (DOMPurify). */
export function renderMarkdown(text: string): string {
  return DOMPurify.sanitize(marked.parse(text || "", { gfm: true, async: false }));
}

let mermaidReady: Promise<typeof import("mermaid").default> | null = null;

function loadMermaid() {
  mermaidReady ??= import("mermaid").then(({ default: m }) => {
    m.initialize({ startOnLoad: false, theme: "default", securityLevel: "strict" });
    return m;
  });
  return mermaidReady;
}

/** Thay các khối ```mermaid trong root bằng sơ đồ (nạp mermaid khi cần). */
export async function renderMermaid(root: HTMLElement): Promise<void> {
  const nodes: HTMLElement[] = [];
  root.querySelectorAll("pre > code.language-mermaid").forEach((code) => {
    const d = document.createElement("div");
    d.className = "mermaid";
    d.textContent = code.textContent;
    code.parentElement?.replaceWith(d);
    nodes.push(d);
  });
  if (!nodes.length) return;
  try {
    const m = await loadMermaid();
    await m.run({ nodes });
  } catch (e) {
    console.warn(e);
  }
}
