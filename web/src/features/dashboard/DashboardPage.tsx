// Trang Tổng quan. Mọi số liệu lấy từ dữ liệu thật: /api/sessions (store), /api/runs (polling), /api/usage và /api/stats.
// Widget không có nguồn dữ liệu thì không vẽ; khi /api/stats chưa có (server bản cũ) chỉ hiện thông báo khởi động lại.
import { useMemo, type ReactNode } from "react";
import { AlertTriangle, BellRing, Bot, Coins, FolderOpen, ListChecks, ShieldCheck, Zap } from "lucide-react";
import { KpiCard, MiniBars, PageHeader, Sparkline, StepLineChart, StripedBar, type Delta } from "@/components/crm";
import { projectColor, projectName, recentProjects } from "@/features/sessions/projects";
import { useRunStatus, useSessionStatuses } from "@/features/sessions/runStatus";
import { cn } from "@/lib/utils";
import { useApp } from "@/store/app";
import type { StatsInfo } from "@/types/api";
import {
  costDelta, dayLabel, deltaText, formatMoney, formatTokens, noApprovals, noCostData, noRuns, sessionsPerDay, sessionsToday,
  statusBreakdown,
} from "./dashboardData";
import { useKiroToday, useStats } from "./useStats";

const Empty = ({ children }: { children: ReactNode }) => <p className="text-body3 text-ph-text-secondary">{children}</p>;

function Legend({ items }: { items: { label: string; value: number; dot: string }[] }) {
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-1 text-body3 text-ph-text-secondary">
      {items.map((i) => (
        <li key={i.label} className="flex items-center gap-1.5">
          <span className={cn("size-2 rounded-full", i.dot)} aria-hidden />
          {i.label}
          <span className="font-medium tabular-nums text-foreground">{i.value}</span>
        </li>
      ))}
    </ul>
  );
}

function SessionsTodayCard() {
  const sessions = useApp((s) => s.sessions);
  const loaded = useApp((s) => s.sessionsLoaded);
  const statuses = useSessionStatuses();
  const now = new Date();
  const today = sessionsToday(sessions, now);
  const b = statusBreakdown(today, statuses);
  return (
    <KpiCard title="Phiên hôm nay" icon={<ListChecks />} value={loaded ? today.length : "—"} hint="Phiên do anh tạo, bỏ phiên tự động">
      {loaded && today.length === 0 ? (
        <Empty>Hôm nay chưa có phiên nào. Bấm “Phiên mới” để bắt đầu.</Empty>
      ) : (
        <>
          <StripedBar
            segments={[
              { label: "Đang chạy", value: b.run, color: "--ph-color-status-run" },
              { label: "Chờ duyệt", value: b.ask, color: "--ph-color-status-ask" },
              { label: "Lỗi", value: b.error, color: "--ph-color-status-error" },
              { label: "Xong", value: b.done, color: "--ph-color-status-done" },
            ]}
          />
          <Legend
            items={[
              { label: "Đang chạy", value: b.run, dot: "bg-ph-status-run" },
              { label: "Chờ duyệt", value: b.ask, dot: "bg-ph-status-ask" },
              { label: "Lỗi (30 phút qua)", value: b.error, dot: "bg-ph-status-error" },
              { label: "Xong", value: b.done, dot: "bg-ph-status-done" },
            ]}
          />
        </>
      )}
    </KpiCard>
  );
}

function PendingCard() {
  const runs = useRunStatus((s) => s.runs);
  const pending = runs.reduce((n, r) => n + (r.running ? (r.asks?.length ?? 0) : 0), 0);
  return (
    <KpiCard
      title="Cần duyệt"
      icon={<BellRing />}
      value={pending}
      hint={pending > 0 ? "Câu xin quyền đang chờ anh trả lời. Mở phiên chờ duyệt ở mục Thông báo bên trái." : "Không có câu xin quyền nào đang chờ."}
    />
  );
}

function SessionsPerDayCard() {
  const sessions = useApp((s) => s.sessions);
  const loaded = useApp((s) => s.sessionsLoaded);
  const perDay = sessionsPerDay(sessions, new Date(), 7);
  const total = perDay.reduce((a, d) => a + d.count, 0);
  return (
    <KpiCard title="Phiên 7 ngày qua" icon={<FolderOpen />} value={loaded ? total : "—"} hint="Số phiên có thay đổi mỗi ngày, cột cuối là hôm nay">
      {loaded && total === 0 ? <Empty>Chưa có phiên nào trong 7 ngày qua.</Empty> : <MiniBars values={perDay.map((d) => d.count)} label="Phiên theo ngày" />}
    </KpiCard>
  );
}

function CostCard({ stats }: { stats: StatsInfo | null }) {
  const kiro = useKiroToday();
  const over = !!kiro?.limit && kiro.cost >= kiro.limit;
  const d = kiro && stats ? costDelta(stats.days, kiro.cost) : null;
  const delta: Delta | undefined = d
    ? { text: deltaText(d.pct), direction: Math.abs(d.pct) < 1 ? "flat" : d.pct > 0 ? "up" : "down", tone: Math.abs(d.pct) < 1 ? "neutral" : d.pct > 0 ? "bad" : "good" }
    : undefined;
  const series = stats && !noCostData(stats) ? stats.days.map((x) => x.kiro_cost) : null;
  return (
    <KpiCard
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
      {series && <Sparkline values={series} label="Chi phí AI theo ngày" />}
    </KpiCard>
  );
}

function RequestsCard({ stats }: { stats: StatsInfo }) {
  const last = stats.days[stats.days.length - 1];
  return (
    <KpiCard title="Request AI" icon={<Zap />} value={noCostData(stats) ? "—" : last.kiro_requests} hint="Request Kiro qua 9router mỗi ngày, cột cuối là hôm nay">
      {noCostData(stats) ? <Empty>Chưa có request nào trong {stats.days.length} ngày qua.</Empty> : <MiniBars values={stats.days.map((d) => d.kiro_requests)} label="Request AI theo ngày" color="--chart-2" />}
    </KpiCard>
  );
}

function RunsCard({ stats }: { stats: StatsInfo }) {
  const last = stats.days[stats.days.length - 1];
  return (
    <KpiCard title="Lượt chạy" icon={<Bot />} value={last.runs} hint="Lượt chạy qua CC Desk ghi trong nhật ký chi phí, cột cuối là hôm nay">
      {noRuns(stats) ? <Empty>Chưa có lượt chạy nào được ghi trong {stats.days.length} ngày qua.</Empty> : <MiniBars values={stats.days.map((d) => d.runs)} label="Lượt chạy theo ngày" color="--chart-4" />}
    </KpiCard>
  );
}

function ModelsCard({ stats }: { stats: StatsInfo }) {
  const top = stats.models[0];
  return (
    <KpiCard
      title="Model dùng nhiều nhất"
      icon={<Zap />}
      value={top ? <span className="block max-w-full truncate text-heading3" title={top.model}>{top.model}</span> : "—"}
      hint={`Theo số request Kiro trong ${stats.days.length} ngày qua`}
    >
      {stats.models.length === 0 ? (
        <Empty>Chưa có request nào để xếp hạng model.</Empty>
      ) : (
        <ul className="flex flex-col gap-1.5">
          {stats.models.map((m) => (
            <li key={m.model} className="flex flex-col gap-1">
              <div className="flex items-center gap-2 text-body3">
                <span className="min-w-0 flex-1 truncate" title={m.model}>{m.model}</span>
                <span className="tabular-nums text-ph-text-secondary">{m.requests} request · {formatMoney(m.cost)}</span>
              </div>
              <div className="h-1 rounded-full bg-ph-surface-sunken">
                <div className="h-full rounded-full bg-[rgb(var(--chart-1))]" style={{ width: `${(m.requests / top.requests) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      )}
    </KpiCard>
  );
}

function ApprovalsCard({ stats }: { stats: StatsInfo }) {
  const { allow, deny, top } = stats.approvals;
  return (
    <KpiCard title="Quyền đã duyệt" icon={<ShieldCheck />} value={allow + deny} hint="Tổng từ trước tới nay (CC Desk chỉ lưu tổng, không lưu theo ngày)">
      {noApprovals(stats) ? (
        <Empty>Anh chưa duyệt hay từ chối quyền nào.</Empty>
      ) : (
        <>
          <StripedBar
            segments={[
              { label: "Cho phép", value: allow, color: "--ph-color-status-done" },
              { label: "Từ chối", value: deny, color: "--ph-color-status-error" },
            ]}
          />
          <Legend items={[{ label: "Cho phép", value: allow, dot: "bg-ph-status-done" }, { label: "Từ chối", value: deny, dot: "bg-ph-status-error" }]} />
          <ul className="flex flex-col gap-1 text-body3">
            {top.map((t) => (
              <li key={t.key} className="flex items-center gap-2">
                <span className="min-w-0 flex-1 truncate font-mono" title={t.key}>{t.key}</span>
                <span className="tabular-nums text-ph-text-secondary">{t.allow} cho phép · {t.deny} từ chối</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </KpiCard>
  );
}

function CostChart({ stats }: { stats: StatsInfo }) {
  const empty = noCostData(stats);
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-lg border bg-ph-surface-base p-4 shadow-crm-card" aria-label="Chi phí AI theo ngày">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h3 className="flex-1 text-body2 font-medium text-ph-text-secondary">Chi phí AI theo ngày</h3>
        {!empty && stats.router && (
          <span className="text-body3 text-ph-text-secondary">
            {stats.days.length} ngày qua: <b className="font-semibold tabular-nums text-foreground">{formatMoney(stats.router.kiro_cost)}</b> · {stats.router.kiro_requests} request
          </span>
        )}
        <span className="flex items-center gap-1.5 text-body3 text-ph-text-secondary">
          <span className="h-0.5 w-4 rounded bg-[rgb(var(--chart-1))]" aria-hidden /> Chi phí Kiro (USD)
        </span>
      </header>
      {empty ? (
        <Empty>Chưa có dữ liệu chi phí. Số liệu lấy từ 9router, hiện chưa có request Kiro nào trong {stats.days.length} ngày qua.</Empty>
      ) : (
        <StepLineChart
          series={[{ name: "Chi phí Kiro", values: stats.days.map((d) => d.kiro_cost), color: "--chart-1" }]}
          labels={stats.days.map((d) => dayLabel(d.date))}
          formatY={formatMoney}
        />
      )}
    </section>
  );
}

export function DashboardPage() {
  const state = useStats();
  const stats = state.status === "ok" ? state.data : null;
  const sessions = useApp((s) => s.sessions);
  const avatars = useMemo(
    () => recentProjects(sessions, 4).map((cwd) => ({ name: projectName(cwd), colorClass: projectColor(cwd) })),
    [sessions],
  );
  return (
    <div className="flex flex-col gap-4 p-4 md:p-6">
      <PageHeader title="Tổng quan" description="Phiên, chi phí AI và quyền đã duyệt trên máy này. Chỉ hiện số liệu có thật." avatars={avatars} />
      {state.status === "old-server" && (
        <div role="status" className="flex items-start gap-2 rounded-lg border bg-ph-status-ask-subtle p-3 text-body2 text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ph-status-ask" aria-hidden />
          <p>Server CC Desk đang chạy bản cũ nên chưa có số liệu theo ngày (chi phí, request, lượt chạy, model, quyền). Khởi động lại CC Desk rồi tải lại trang này.</p>
        </div>
      )}
      {state.status === "error" && (
        <div role="status" className="flex items-start gap-2 rounded-lg border bg-ph-surface-sunken p-3 text-body2 text-foreground">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-ph-text-secondary" aria-hidden />
          <p>Không tải được số liệu theo ngày. Trang sẽ thử lại sau ít phút.</p>
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3" data-testid="dashboard-kpis">
        <SessionsTodayCard />
        <PendingCard />
        <CostCard stats={stats} />
        <SessionsPerDayCard />
        {stats && <RequestsCard stats={stats} />}
        {stats && <RunsCard stats={stats} />}
      </div>
      {stats && <CostChart stats={stats} />}
      {stats && (
        <div className="grid gap-4 lg:grid-cols-2">
          <ModelsCard stats={stats} />
          <ApprovalsCard stats={stats} />
        </div>
      )}
    </div>
  );
}
