// Thao tác trên một phiên từ sidebar: đổi tên, chuyển vào Thùng rác (có Hoàn tác).
import { toast } from "sonner";
import { postJSON } from "@/lib/api";
import { cleanTitle } from "@/lib/utils";
import { useApp } from "@/store/app";
import type { SessionSummary } from "@/types/api";

const patchTitle = (id: string, title: string) =>
  useApp.setState((st) => ({
    sessions: st.sessions.map((x) => (x.id === id ? { ...x, title } : x)),
    searchHits: { ...st.searchHits, hits: st.searchHits.hits.map((x) => (x.id === id ? { ...x, title } : x)) },
  }));

/** Đặt tên hiển thị cho phiên (server lưu ở ~/.ccdesk/session-titles.json). Tên rỗng = về tiêu đề gốc. */
export async function renameSession(s: SessionSummary, title: string): Promise<void> {
  const next = title.replace(/\s+/g, " ").trim();
  if (next === cleanTitle(s.title)) return;
  if (next) patchTitle(s.id, next);
  try {
    await postJSON("/api/sessions/rename", { id: s.id, title: next });
    toast.success(next ? "Đã đổi tên phiên" : "Đã trả về tên gốc");
  } catch (e) {
    patchTitle(s.id, s.title);
    const msg = (e as Error).message;
    toast.error(
      /not found|404/i.test(msg)
        ? "Server CC Desk đang chạy bản cũ chưa có đổi tên phiên · khởi động lại CC Desk rồi thử lại"
        : msg,
    );
  }
  await useApp.getState().loadSessions().catch(() => {});
}

interface DeleteResult {
  deleted: string[];
  moved: { from: string; to: string }[];
}

/** Chuyển phiên vào Thùng rác của macOS (không xoá hẳn), kèm nút Hoàn tác như giao diện cũ. */
export async function trashSession(s: SessionSummary): Promise<void> {
  const app = useApp.getState();
  let r: DeleteResult;
  try {
    r = await postJSON<DeleteResult>("/api/sessions/delete", { ids: [s.id] });
  } catch (e) {
    toast.error((e as Error).message);
    return;
  }
  const gone = new Set(r.deleted);
  useApp.setState((st) => ({
    sessions: st.sessions.filter((x) => !gone.has(x.id)),
    searchHits: { ...st.searchHits, hits: st.searchHits.hits.filter((x) => !gone.has(x.id)) },
  }));
  if (app.current.sessionId && gone.has(app.current.sessionId)) app.newSession(app.current.cwd);
  const name = cleanTitle(s.title) || s.id.slice(0, 8);
  toast(`Đã chuyển “${name.length > 40 ? name.slice(0, 40) + "…" : name}” vào Thùng rác`, {
    description: "Khôi phục bằng Hoàn tác, hoặc trong Thùng rác (thư mục “CC Desk - phiên đã xoá”)",
    duration: 12000,
    action: {
      label: "Hoàn tác",
      onClick: async () => {
        try {
          const x = await postJSON<{ restored: number }>("/api/sessions/restore", { moved: r.moved });
          await useApp.getState().loadSessions();
          if (x.restored) toast.success("Đã khôi phục phiên");
          else toast.error("Không khôi phục được: file không còn trong Thùng rác");
        } catch (e) {
          toast.error((e as Error).message);
        }
      },
    },
  });
}
