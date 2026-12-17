import { AlertTriangle, ArrowDown, CheckCircle2, FolderOpen, KeyRound, MessageSquareText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { CFG } from "@/lib/api";
import { basename, cn } from "@/lib/utils";
import { useApp } from "@/store/app";
import { useRunStore } from "@/features/chat/useRun";
const SUGGESTIONS = ["Giải thích cấu trúc dự án này", "Tìm lỗi tiềm ẩn trong code", "Viết README cho dự án"];
function StepBadge({ n, done }: { n: number; done?: boolean }) {
  return (
    <span
      className={cn(
        "flex size-8 shrink-0 items-center justify-center rounded-full text-label2 font-semibold",
        done ? "bg-ph-status-success-subtle text-ph-status-success-text" : "bg-ph-action-secondary text-ph-action-on-secondary",
      )}
    >
      {done ? <CheckCircle2 className="size-4" /> : n}
    </span>
  );
}
function Step({ n, icon, title, children }: { n: number; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3 rounded-2xl border bg-ph-surface-base p-5">
      <div className="flex items-center gap-3">
        <StepBadge n={n} />
        <h2 className="flex items-center gap-2 text-label1 font-semibold text-foreground">
          {icon}
          {title}
        </h2>
      </div>
      <div className="text-body2 text-ph-text-secondary">{children}</div>
    </section>
  );
}
function Warn({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-2 rounded-xl border border-ph-status-warning-border/40 bg-ph-status-warning-subtle px-4 py-3 text-body2 text-foreground">
      <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ph-status-warning-text" />
      <div>{children}</div>
    </div>
  );
}
function fillSuggestion(text: string) {
  useRunStore.setState({ draft: text });
  setTimeout(() => document.querySelector<HTMLTextAreaElement>('[aria-label="Nhập yêu cầu"]')?.focus(), 0);
}
export function OnboardingGuide() {
  const cwd = useApp((s) => s.current.cwd);
  const sessionId = useApp((s) => s.current.sessionId);
  const agent = useApp((s) => s.agentModels);
  const guideOpen = useApp((s) => s.guideOpen);
  const { setPickerOpen, setGuideOpen } = useApp.getState();
  const picked = !!cwd && cwd !== CFG.home;
  return (
    <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-center gap-5 px-6 py-10">
      <div className="flex flex-col gap-2">
        <h1 className="text-title3 font-semibold text-foreground">Bắt đầu trong 3 bước</h1>
        <p className="text-body1 text-ph-text-secondary">
          AI làm việc trực tiếp trong thư mục dự án của anh. Anh duyệt từng quyền trước khi AI sửa file hay chạy lệnh.
        </p>
      </div>
      {!CFG.claude && (
        <Warn>
          Không tìm thấy lệnh <code className="font-mono">claude</code> trên máy. Cài Claude Code CLI rồi khởi động lại CC Desk.
        </Warn>
      )}
      {agent && !agent.via_router && (
        <Warn>
          Chưa kết nối AI. Mở CC Desk bằng lệnh <code className="font-mono">ccdesk</code> hoặc đặt{" "}
          <code className="font-mono">ANTHROPIC_BASE_URL</code>.
        </Warn>
      )}
      <section
        className={cn(
          "flex flex-col gap-4 rounded-2xl border p-5 sm:flex-row sm:items-center",
          picked ? "bg-ph-surface-base" : "border-ph-border-focus/30 bg-ph-surface-subtle",
        )}
      >
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <StepBadge n={1} done={picked} />
          <div className="flex min-w-0 flex-col gap-1">
            <h2 className="flex items-center gap-2 text-label1 font-semibold text-foreground">
              <FolderOpen className="size-4 text-ph-text-brand" />
              Chọn thư mục dự án
            </h2>
            {picked ? (
              <>
                <span className="truncate text-heading3 font-semibold text-foreground">{basename(cwd)}</span>
                <span className="truncate font-mono text-caption2 text-ph-text-secondary" title={cwd}>
                  {cwd}
                </span>
              </>
            ) : (
              <p className="text-body2 text-ph-text-secondary">AI chỉ đọc và sửa file trong thư mục này.</p>
            )}
          </div>
        </div>
        <Button variant={picked ? "outline" : "default"} size={picked ? "default" : "lg"} onClick={() => setPickerOpen(true)} className="shrink-0">
          <FolderOpen /> {picked ? "Đổi thư mục" : "Chọn thư mục"}
        </Button>
      </section>
      <div className="grid gap-4 md:grid-cols-2">
        <Step n={2} icon={<MessageSquareText className="size-4 text-ph-text-brand" />} title="Gõ yêu cầu">
          <ul className="flex list-disc flex-col gap-1.5 pl-4">
            <li>Mô tả việc cần làm bằng tiếng Việt, như nhờ một đồng nghiệp.</li>
            <li>
              <Kbd>@</Kbd> chèn file trong dự án, <Kbd>/</Kbd> chạy lệnh hoặc skill.
            </li>
            <li>
              <Kbd>⌘/Ctrl</Kbd> + <Kbd>Enter</Kbd> để gửi.
            </li>
          </ul>
        </Step>
        <Step n={3} icon={<KeyRound className="size-4 text-ph-text-brand" />} title="Duyệt quyền">
          <p className="mb-1.5">Khi AI cần sửa file hoặc chạy lệnh, một thẻ hỏi quyền hiện ra:</p>
          <ul className="flex flex-col gap-1.5">
            <li>
              <Kbd>1</Kbd> Cho phép
            </li>
            <li>
              <Kbd>2</Kbd> Luôn cho phép (lần sau không hỏi lại)
            </li>
            <li>
              <Kbd>3</Kbd> hoặc <Kbd>Esc</Kbd> Từ chối
            </li>
          </ul>
        </Step>
      </div>
      <div className="flex flex-col gap-2">
        <span className="flex items-center gap-1.5 text-label2 font-semibold text-ph-text-secondary">
          <Sparkles className="size-4 text-ph-text-brand" /> Thử ngay
          {!picked && <span className="font-normal">(chọn thư mục trước)</span>}
        </span>
        <div className="flex flex-wrap gap-2">
          {SUGGESTIONS.map((t) => (
            <Button
              key={t}
              variant="outline"
              size="sm"
              disabled={!picked}
              title={picked ? "Điền vào ô nhập bên dưới" : "Chọn thư mục trước"}
              onClick={() => fillSuggestion(t)}
            >
              {t}
            </Button>
          ))}
        </div>
      </div>
      <p className="flex items-center gap-1.5 text-caption2 text-ph-text-secondary">
        <ArrowDown className="size-4" /> Gõ yêu cầu ở ô bên dưới
      </p>
      {guideOpen && sessionId && (
        <div>
          <Button variant="outline" onClick={() => setGuideOpen(false)}>
            Quay lại phiên
          </Button>
        </div>
      )}
    </div>
  );
}
