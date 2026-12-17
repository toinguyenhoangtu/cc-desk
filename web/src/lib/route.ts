// Router hash tối giản: server chỉ phục vụ "/", nên dùng "#/dashboard" thay cho History API (tải lại trang không bị 404).
import { useMemo, useSyncExternalStore } from "react";
export type BoardStatus = "run" | "ask" | "done" | "error";
export type BoardView = "list" | "board";
export type Route =
  | { name: "chat" }
  | { name: "dashboard" }
  | { name: "board"; status?: BoardStatus; view?: BoardView }
  | { name: "design" };
const STATUSES: readonly string[] = ["run", "ask", "done", "error"];
const VIEWS: readonly string[] = ["list", "board"];
/** "#/board?status=run" → route. Hash rỗng hoặc lạ → chat. */
export function parseHash(hash: string): Route {
  const [rawPath, query = ""] = hash.replace(/^#/, "").split("?");
  const path = rawPath.replace(/^\/+|\/+$/g, "").toLowerCase();
  if (path === "dashboard") return { name: "dashboard" };
  if (path === "design") return { name: "design" };
  if (path === "board") {
    const q = new URLSearchParams(query);
    const status = q.get("status") ?? "";
    const view = q.get("view") ?? "";
    return {
      name: "board",
      ...(STATUSES.includes(status) && { status: status as BoardStatus }),
      ...(VIEWS.includes(view) && { view: view as BoardView }),
    };
  }
  return { name: "chat" };
}
export function routeHref(r: Route): string {
  switch (r.name) {
    case "chat":
      return "#/";
    case "board": {
      const q = new URLSearchParams();
      if (r.status) q.set("status", r.status);
      if (r.view) q.set("view", r.view);
      const s = q.toString();
      return s ? `#/board?${s}` : "#/board";
    }
    default:
      return `#/${r.name}`;
  }
}
export function navigate(r: Route) {
  const href = routeHref(r);
  if (window.location.hash !== href) window.location.hash = href;
}
const subscribe = (cb: () => void) => {
  window.addEventListener("hashchange", cb);
  return () => window.removeEventListener("hashchange", cb);
};
const snapshot = () => window.location.hash;
/** Route hiện tại, tự cập nhật khi hash đổi. */
export function useHashRoute(): Route {
  const hash = useSyncExternalStore(subscribe, snapshot, () => "");
  return useMemo(() => parseHash(hash), [hash]);
}
