import { useEffect, useState } from "react";
import { Bot, CircleHelp, Cpu, History, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CFG, getJSON } from "@/lib/api";
import { Avatar } from "@/components/crm";
import { basename, cn } from "@/lib/utils";
import { useApp } from "@/store/app";
import type { UsageInfo } from "@/types/api";

const USAGE_POLL_MS = 60000; // server tự cache chi phí Kiro 60 giây

const money = (n: number) => "$" + (n >= 100 ? Math.round(n).toString() : n.toFixed(2));

function KiroCost() {
  const [kiro, setKiro] = useState<UsageInfo["kiro"] | undefined>(undefined);
  useEffect(() => {
    let alive = true;
    const load = () =>
      getJSON<UsageInfo>("/api/usage")
        .then((u) => alive && setKiro(u.kiro ?? null))
        .catch(() => alive && setKiro(null));
    void load();
    const t = setInterval(() => document.visibilityState === "visible" && void load(), USAGE_POLL_MS);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  if (kiro === undefined) return null;
  const over = !!kiro?.limit && kiro.cost >= kiro.limit;
  const detail = kiro
    ? `Kiro qua 9router hôm nay (nhân viên Kiro, Hermes, phiên dùng model kr/…): ${money(kiro.cost)} · ${kiro.requests} request · ` +
      `${(kiro.prompt_tokens / 1e6).toFixed(1)}M token vào${kiro.limit ? ` · ngưỡng ${money(kiro.limit)}/ngày` : ""}`
    : "Không đọc được số liệu chi phí của 9router trên máy này";
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className="flex min-w-0 items-center gap-1.5 text-caption2 text-ph-text-secondary" tabIndex={0} data-testid="ai-cost">
          <Wallet className="size-3.5 shrink-0 text-ph-text-tertiary" />
          <span className="truncate">AI hôm nay</span>
          <span className={cn("shrink-0 font-semibold", over ? "text-ph-status-danger-text" : "text-foreground")}>
            {kiro ? money(kiro.cost) : "—"}
          </span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="top" className="max-w-72">
        {detail}
      </TooltipContent>
    </Tooltip>
  );
}

/** Bật/tắt hiện phiên tự động (eval, Kiro, E2E). Ẩn khi không có phiên tự động nào. */
export function AutoSessionsToggle({ hidden }: { hidden: number }) {
  const showBg = useApp((s) => s.showBg);
  const { setShowBg } = useApp.getState();
  if (hidden <= 0 && !showBg) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="sm"
          className="w-full justify-start text-ph-text-secondary"
          onClick={() => setShowBg(!showBg)}
        >
          <Bot />
          {showBg ? "Ẩn phiên tự động" : `Hiện ${hidden} phiên tự động`}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="top">Phiên do bộ đánh giá (eval), nhân viên Kiro hoặc script kiểm thử E2E tạo ra</TooltipContent>
    </Tooltip>
  );
}
export function SidebarFooter() {
  const agent = useApp((s) => s.agentModels);
  const { setGuideOpen, setDrawerOpen } = useApp.getState();
  const model = agent?.default_model || (agent ? "theo claude" : "");
  const user = basename(CFG.home) || "Bạn";
  return (
    <div className="flex flex-col gap-1.5 border-t p-2">
      <div className="flex gap-1">
        <Button
          variant="ghost"
          size="sm"
          className="flex-1 justify-start text-ph-text-secondary"
          onClick={() => {
            setDrawerOpen(false);
            setGuideOpen(true);
          }}
        >
          <CircleHelp /> Hướng dẫn
        </Button>
        <Button variant="ghost" size="sm" asChild className="flex-1 justify-start text-ph-text-secondary">
          <a href="/legacy" title="Mở giao diện cũ">
            <History /> Giao diện cũ
          </a>
        </Button>
      </div>
      <div className="flex min-w-0 flex-col gap-0.5 px-2">
        <KiroCost />
        {model && (
          <span
            className="flex min-w-0 items-center gap-1.5 text-caption2 text-ph-text-secondary"
            title={`Model mặc định (ANTHROPIC_MODEL): ${model} · đổi model cho từng thư mục ở ô nhập`}
            data-testid="default-model"
          >
            <Cpu className="size-3.5 shrink-0 text-ph-text-tertiary" />
            <span className="truncate">{model}</span>
          </span>
        )}
      </div>
      <div className="flex items-center gap-2 rounded-lg border bg-ph-surface-base p-2 shadow-crm-card" data-testid="user-block">
        <Avatar name={user} colorClass="bg-ph-text-primary" size="lg" />
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-body3 font-semibold text-foreground">{user}</span>
          <span className="text-micro text-ph-text-secondary">Máy này</span>
        </div>
      </div>
    </div>
  );
}
