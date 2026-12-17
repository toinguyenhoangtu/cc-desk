import { AlertTriangle, CheckCircle2, FolderOpen, KeyRound, MessageSquareText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Kbd } from "@/components/ui/kbd";
import { CFG } from "@/lib/api";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";

function Step({ n, icon, title, children }: { n: number; icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <Card>
      <CardHeader className="flex-row items-start gap-3 space-y-0 pb-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-ph-action-secondary text-label2 font-semibold text-ph-action-on-secondary">
          {n}
        </span>
        <div className="flex flex-col gap-1">
          <CardTitle className="flex items-center gap-2">
            {icon}
            {title}
          </CardTitle>
        </div>
      </CardHeader>
      <CardContent className="pl-16 text-body2 text-ph-text-secondary">{children}</CardContent>
    </Card>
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

export function OnboardingGuide() {
  const cwd = useApp((s) => s.current.cwd);
  const sessionId = useApp((s) => s.current.sessionId);
  const agent = useApp((s) => s.agentModels);
  const guideOpen = useApp((s) => s.guideOpen);
  const { setPickerOpen, setGuideOpen } = useApp.getState();
  const picked = !!cwd && cwd !== CFG.home;

  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-4 px-4 py-10">
      <div className="flex flex-col gap-1">
        <h1 className="text-title3 font-semibold text-foreground">Bắt đầu trong 3 bước</h1>
        <p className="text-body1 text-ph-text-secondary">
          CC Desk là giao diện web cho Claude Code: AI làm việc trực tiếp trên thư mục dự án của anh, anh duyệt từng quyền.
        </p>
      </div>

      {!CFG.claude && (
        <Warn>
          Không tìm thấy lệnh <code className="font-mono">claude</code> trên máy. Cài Claude Code CLI rồi khởi động lại CC Desk.
        </Warn>
      )}
      {agent && !agent.via_router && (
        <Warn>
          Chưa nối 9router: chạy bằng lệnh <code className="font-mono">ccdesk</code> hoặc đặt{" "}
          <code className="font-mono">ANTHROPIC_BASE_URL</code>.
        </Warn>
      )}

      <Step n={1} icon={<FolderOpen className="size-4 text-ph-text-brand" />} title="Chọn thư mục dự án">
        <div className="flex flex-wrap items-center gap-3">
          <Button onClick={() => setPickerOpen(true)}>
            <FolderOpen /> Chọn thư mục
          </Button>
          <span className={cn("flex min-w-0 items-center gap-1.5 text-caption2", picked ? "text-ph-status-success-text" : "text-ph-text-tertiary")}>
            {picked && <CheckCircle2 className="size-4 shrink-0" />}
            <span className="truncate font-mono" title={cwd}>
              {cwd || "Chưa chọn"}
            </span>
          </span>
        </div>
      </Step>

      <Step n={2} icon={<MessageSquareText className="size-4 text-ph-text-brand" />} title="Gõ yêu cầu">
        <ul className="flex list-disc flex-col gap-1 pl-4">
          <li>Mô tả việc cần làm bằng tiếng Việt, như khi nhờ một đồng nghiệp.</li>
          <li>
            Gõ <Kbd>@</Kbd> để chèn file trong thư mục dự án.
          </li>
          <li>
            Gõ <Kbd>/</Kbd> ở đầu ô nhập để chạy lệnh hoặc skill.
          </li>
          <li>
            Bấm <Kbd>⌘</Kbd>/<Kbd>Ctrl</Kbd> + <Kbd>Enter</Kbd> để gửi.
          </li>
        </ul>
      </Step>

      <Step n={3} icon={<KeyRound className="size-4 text-ph-text-brand" />} title="Duyệt quyền">
        <p className="mb-1">Khi AI cần sửa file hoặc chạy lệnh, thẻ 🔐 hiện ra để anh quyết định:</p>
        <ul className="flex list-disc flex-col gap-1 pl-4">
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
