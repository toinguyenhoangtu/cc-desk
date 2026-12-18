// Trang Tổng quan + Board gộp một. Mọi số liệu lấy từ dữ liệu thật: /api/sessions (store), /api/runs (polling), /api/usage và /api/stats.
// Widget không có nguồn dữ liệu thì không vẽ; khi /api/stats chưa có (server bản cũ) chỉ hiện thông báo khởi động lại.
import { useMemo, type ReactNode } from "react";
import { AlertTriangle, CheckCircle2, CircleAlert, Coins, ListChecks, LoaderCircle, RefreshCw, ShieldAlert, TrendingUp, Zap } from "lucide-react";
import { KpiCard, MiniBars, PageHeader, Sparkline, StepLineChart, StripedBar, type Delta } from "@/components/crm";
import { Button } from "@/components/ui/button";
import { BoardSection } from "@/features/board/BoardSection";
import { projectColor, projectName, recentProjects } from "@/features/sessions/projects";
import { useSessionStatuses } from "@/features/sessions/runStatus";
import { countByStatus } from "@/features/sessions/statusCounts";
import type { Route } from "@/lib/route";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";
import type { StatsInfo } from "@/types/api";
import { costDelta, dayLabel, deltaText, formatMoney, formatTokens, noCostData } from "./dashboardData";
import { useKiroToday, useStats } from "./useStats";
const Empty = ({ children }: { children: ReactNode }) => <p className="text-body3 text-ph-text-secondary">{children}</p>;
const CARD = "flex min-w-0 flex-col gap-3 rounded-lg border bg-ph-surface-base p-4 shadow-crm-card";
function RefreshButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <Button variant="ghost" size="icon" className="size-6 text-ph-text-secondary" aria-label={label} title={label} onClick={onClick}>
      <RefreshCw className="size-3.5" />
    </Button>
  );
}
/** Thẻ rộng: số phiên theo trạng thái (cùng định nghĩa với sidebar và Board) + thanh sọc tỷ lệ. */
function SessionStatusCard() {
  const sessions = useApp((s) => s.sessions);
  const loaded = useApp((s) => s.sessionsLoaded);
  const showBg = useApp((s) => s.showBg);
  const statuses = useSessionStatuses();
  const c = countByStatus(sessions, statuses, showBg);
  const total = c.run + c.ask + c.done + c.error;
  const items = [
    { key: "run", label: "Đang chạy", value: c.run, icon: LoaderCircle, text: "text-ph-status-run", color: "--ph-color-status-run" },
    { key: "ask", label: "Chờ duyệt", value: c.ask, icon: ShieldAlert, text: "text-ph-status-ask", color: "--ph-color-status-ask" },
    { key: "error", label: "Lỗi", value: c.error, icon: CircleAlert, text: "text-ph-status-error", color: "--ph-color-status-error" },
    { key: "done", label: "Xong", value: c.done, icon: CheckCircle2, text: "text-ph-status-done", color: "--ph-color-status-done" },
  ] as const;
  return (
    <section className={CARD} aria-label="Trạng thái phiên">
      <header className="flex items-center gap-2">
        <span className="flex size-7 items-center justify-center rounded-md bg-ph-surface-sunken text-ph-text-secondary [&_svg]:size-4"><ListChecks /></span>
        <h3 className="min-w-0 flex-1 truncate text-body2 font-medium text-ph-text-secondary">Trạng thái phiên</h3>
        <RefreshButton label="Tải lại danh sách phiên" onClick={() => void useApp.getState().loadSessions()} />
      </header>
      <div className="grid grid-cols-4 gap-2" data-testid="status-numbers">
        {items.map((i) => (
          <div key={i.key} className="flex min-w-0 flex-col gap-0.5">
            <span className="text-title3 font-semibold tabular-nums text-foreground" data-status-count={i.key}>{loaded ? i.value : "—"}</span>
            <span className="flex items-start gap-1 text-caption2 leading-4 text-ph-text-secondary">
              <i.icon className={cn("size-3 shrink-0 translate-y-0.5", i.text)} aria-hidden />
              {i.label}
            </span>
          </div>
        ))}
      </div>
      <div className="mt-auto flex flex-col gap-1.5">
        <StripedBar height={12} segments={items.map((i) => ({ label: i.label, value: i.value, color: i.color }))} />
        <div className="flex justify-between text-caption2 text-ph-text-secondary">
          <span>{loaded && total === 0 ? "Chưa có phiên nào" : `${total} phiên của anh`}</span>
          <span>{total > 0 ? `${Math.round((c.done / total) * 100)}% xong` : ""}</span>
        </div>
      </div>
    </section>
  );
}
function CostCard({ stats }: { stats: StatsInfo | null }) {
  const kiro = useKiroToday();
  const over = !!kiro?.limit && kiro.cost >= kiro.limit;
  // chưa có request nào hôm nay thì không so sánh: tránh "-100%" đầu ngày
  const d = kiro && stats && kiro.requests > 0 ? costDelta(stats.days, kiro.cost) : null;
  const delta: Delta | undefined = d
    ? { text: deltaText(d.pct), direction: Math.abs(d.pct) < 1 ? "flat" : d.pct > 0 ? "up" : "down", tone: Math.abs(d.pct) < 1 ? "neutral" : d.pct > 0 ? "bad" : "good" }
    : undefined;
  const series = stats && !noCostData(stats) ? stats.days.map((x) => x.kiro_cost) : null;
  return (
    <KpiCard
      compact
      title="Chi phí AI hôm nay"
      icon={<Coins />}
      value={kiro ? formatMoney(kiro.cost) : "—"}
      delta={delta}
      hint={
        kiro === undefined
          ? undefined
          : kiro
            ? `Kiro qua 9router · ${kiro.requests} request · ${formatTokens(kiro.prompt_tokens)} token vào${kiro.limit ? ` · ngưỡng ${formatMoney(kiro.limit)}/ngày${over ? " (đã vượt)" : ""}` : ""}${d ? " · so với TB 7 ngày trước" : ""}`
            : "Không đọc được số liệu chi phí của 9router trên máy này."
      }
    >
      {series && <Sparkline values={series} label="Chi phí AI theo ngày" height={32} />}
    </KpiCard>
  );
}
function RequestsCard({ stats }: { stats: StatsInfo }) {
  const last = stats.days[stats.days.length - 1];
  const empty = noCostData(stats);
  return (
    <KpiCard
      compact
      title="Request AI hôm nay"
      icon={<Zap />}
      value={empty ? "—" : last.kiro_requests}
      hint={empty ? `Chưa có request nào trong ${stats.days.length} ngày qua` : `Request Kiro qua 9router mỗi ngày (${stats.days.length} ngày), cột cuối là hôm nay`}
    >
      {!empty && <MiniBars values={stats.days.map((d) => d.kiro_requests)} label="Request AI theo ngày" color="--chart-2" height={32} />}
    </KpiCard>
  );
}
function CostChart({ stats, onReload }: { stats: StatsInfo; onReload: () => void }) {
  const empty = noCostData(stats);
  return (
    <section className={CARD} aria-label="Chi phí AI theo ngày">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className="flex size-7 items-center justify-center rounded-md bg-ph-surface-sunken text-ph-text-secondary [&_svg]:size-4"><TrendingUp /></span>
        <h3 className="flex-1 text-body2 font-medium text-ph-text-secondary">Chi phí AI theo ngày</h3>
        {!empty && stats.router && (
          <span className="text-body3 text-ph-text-secondary">
            {stats.days.length} ngày: <b className="font-semibold tabular-nums text-foreground">{formatMoney(stats.router.kiro_cost)}</b> · {stats.router.kiro_requests} request
          </span>
        )}
        <RefreshButton label="Tải lại số liệu" onClick={onReload} />
      </header>
      {empty ? (
        <Empty>Chưa có dữ liệu chi phí. Số liệu lấy từ 9router, hiện chưa có request Kiro nào trong {stats.days.length} ngày qua.</Empty>
      ) : (
        <StepLineChart
          series={[{ name: "Chi phí Kiro (USD)", values: stats.days.map((d) => d.kiro_cost), color: "--chart-1" }]}
          labels={stats.days.map((d) => dayLabel(d.date))}
          formatY={formatMoney}
        />
      )}
    </section>
  );
}
export function DashboardPage({ route }: { route: Extract<Route, { name: "dashboard" }> }) {
  const { state, reload } = useStats();
  const stats = state.status === "ok" ? state.data : null;
  const sessions = useApp((s) => s.sessions);
  const avatars = useMemo(
    () => recentProjects(sessions, 4).map((cwd) => ({ name: projectName(cwd), colorClass: projectColor(cwd) })),
    [sessions],
  );
  return (
    <div className="mx-auto flex w-full max-w-content flex-col gap-section p-4 md:p-page">
      <PageHeader title="Tổng quan" description="Phiên, chi phí AI và bảng phiên theo trạng thái trên máy này. Chỉ hiện số liệu có thật." avatars={avatars} />
      {state.status === "old-server" && (
        <div role="status" className="flex items-start gap-2 rounded-lg border bg-ph-status-ask-subtle p-3 text-body2 text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ph-status-ask" aria-hidden />
          <p>Server CC Desk đang chạy bản cũ nên chưa có số liệu theo ngày (chi phí, request). Khởi động lại CC Desk rồi tải lại trang này.</p>
        </div>
      )}
      {state.status === "error" && (
        <div role="status" className="flex items-start gap-2 rounded-lg border bg-ph-surface-sunken p-3 text-body2 text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ph-text-secondary" aria-hidden />
          <p>Không tải được số liệu theo ngày. Trang sẽ thử lại sau ít phút.</p>
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)_minmax(0,1.5fr)]" data-testid="dashboard-kpis">
        <SessionStatusCard />
        <div className="flex min-w-0 flex-col gap-4">
          <CostCard stats={stats} />
          {stats && <RequestsCard stats={stats} />}
        </div>
        {stats && (
          <div className="min-w-0 md:col-span-2 xl:col-span-1 [&>section]:h-full">
            <CostChart stats={stats} onReload={reload} />
          </div>
        )}
      </div>
      <BoardSection route={route} />
    </div>
  );
}
