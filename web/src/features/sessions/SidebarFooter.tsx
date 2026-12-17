import { useEffect, useState } from "react";
import { Bot, CircleHelp, Cpu, Settings, Wallet } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { getJSON } from "@/lib/api";
import { cn } from "@/lib/utils";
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

export function SidebarFooter({ hidden }: { hidden: number }) {
  const showBg = useApp((s) => s.showBg);
  const agent = useApp((s) => s.agentModels);
  const { setShowBg, setGuideOpen, setDrawerOpen } = useApp.getState();
  const model = agent?.default_model || (agent ? "theo claude" : "");
  return (
    <div className="flex flex-col gap-1 border-t p-2">
      {(hidden > 0 || showBg) && (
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
      )}
      <div className="flex items-center gap-2 pl-3 pr-1">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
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
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button variant="ghost" size="icon" className="size-8 shrink-0" aria-label="Cài đặt" title="Cài đặt">
              <Settings />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent side="top" align="end" className="w-64">
            <DropdownMenuLabel className="text-caption2 font-normal text-ph-text-secondary">
              Model mặc định: <span className="font-medium text-foreground">{model || "—"}</span>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem asChild>
              <a href="/legacy" title="Mở giao diện cũ, chọn ⋯ → ⚙ Cài đặt AI">
                <Settings /> Cài đặt AI, tài khoản, thông báo…
              </a>
            </DropdownMenuItem>
            <DropdownMenuItem
              onSelect={() => {
                setDrawerOpen(false);
                setGuideOpen(true);
              }}
            >
              <CircleHelp /> Hướng dẫn sử dụng
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  );
}
