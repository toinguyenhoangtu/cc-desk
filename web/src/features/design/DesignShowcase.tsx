import type { ReactNode } from "react";
import { Bell, Download, MoreHorizontal, Plus, Wallet } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Avatar, AvatarStack, CountPill, KanbanCard, KanbanColumn, KpiCard, MiniBars, NavGroup, NavItem, PageHeader,
  PriorityFlag, SegmentedTabs, Sparkline, StatusChip, StepLineChart, StripedBar, type CrmStatus,
} from "@/components/crm";
import { AVATAR_COLORS } from "@/features/sessions/projects";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useState } from "react";
const SAMPLE = "Dữ liệu minh hoạ";
const swatch = (v: string) => ({ backgroundColor: `rgb(var(${v}))` });
function Section({ title, note, children }: { title: string; note?: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-3" data-design-section={title}>
      <div className="flex items-baseline gap-2">
        <h2 className="text-heading3 font-semibold text-foreground">{title}</h2>
        {note && <span className="text-body3 text-ph-text-secondary">{note}</span>}
      </div>
      {children}
    </section>
  );
}
function Swatches({ names, prefix, cols = "grid-cols-2 sm:grid-cols-4 lg:grid-cols-6" }: { names: string[]; prefix: string; cols?: string }) {
  return (
    <div className={`grid gap-2 ${cols}`}>
      {names.map((n) => (
        <div key={n} className="flex items-center gap-2 rounded-lg border bg-ph-surface-base p-2">
          <span className="size-8 shrink-0 rounded-md border" style={swatch(`${prefix}${n}`)} />
          <code className="min-w-0 truncate text-body3 text-ph-text-secondary" title={`${prefix}${n}`}>{n}</code>
        </div>
      ))}
    </div>
  );
}
const SPACING: [number, string, string][] = [
  [4, "1", "khoảng cách tối thiểu: icon sát chữ trong chip"],
  [8, "2", "gap trong một nhóm điều khiển, icon và nhãn"],
  [12, "3", "padding ô/nút, gap giữa các nhóm nhỏ"],
  [16, "4 · card", "padding thẻ (p-card), gap giữa các thẻ"],
  [24, "6 · page · section", "lề trang (px-page) và gap giữa các mục (gap-section)"],
  [32, "8", "đệm đầu/cuối vùng tin nhắn, khoảng trống lớn"],
];
const PRIMITIVES: [string, string, string][] = [
  ["h-header", "48px", "hàng logo sidebar, thanh trên, đầu phiên, đầu trình xem: cùng chiều cao nên viền thẳng hàng"],
  ["px-page / p-page", "24px", "lề ngang trang, đầu phiên, thanh trên, ô soạn"],
  ["gap-section", "24px", "khoảng cách giữa các mục của trang và các tin nhắn"],
  ["p-card", "16px", "padding thẻ, ô hướng dẫn, nội dung xem trước"],
  ["h-control-sm / md / lg", "32 / 36 / 40px", "chip và nút nhỏ / nút, ô nhập / nút lớn"],
  ["w-sidebar", "240px", "cột bên trái"],
  ["max-w-chat", "896px", "cột tin nhắn và ô soạn dùng chung"],
];
const STATUSES: CrmStatus[] = ["run", "ask", "done", "error"];
const DAYS = ["01/06", "02/06", "03/06", "04/06", "05/06", "06/06", "07/06", "08/06", "09/06", "10/06", "11/06", "12/06"];
const COST = [4.2, 6.1, 3.8, 9.5, 7.2, 5.1, 2.4, 3.3, 8.8, 11.2, 6.7, 9.1];
const REQS = [120, 180, 90, 260, 210, 150, 60, 80, 240, 300, 190, 250];
export function DesignShowcase() {
  const [tab, setTab] = useState("list");
  const [open, setOpen] = useState(true);
  return (
    <ScrollArea className="min-h-0 flex-1">
      <div className="mx-auto flex max-w-6xl flex-col gap-section p-4 md:p-page">
        <PageHeader
          title="Design system CC Desk"
          description="Token và component theo mẫu CRM Dashboard, giữ màu nhấn xanh paymenthub. Mọi số liệu trên trang này là dữ liệu minh hoạ."
          avatars={[{ name: "cc-desk" }, { name: "paymenthub", colorClass: "bg-ph-avatar-2" }, { name: "rsa-web", colorClass: "bg-ph-avatar-3" }]}
          actions={<Button variant="dark"><Plus /> Phiên mới</Button>}
        />
        <Section title="Màu thương hiệu và chữ" note="paymenthub, không đổi">
          <Swatches
            prefix="--ph-color-"
            names={["action-primary", "action-primary-hover", "action-secondary", "action-dark", "text-primary", "text-secondary", "text-tertiary", "text-link"]}
          />
        </Section>
        <Section title="Nền và viền" note="surface-page lệch paymenthub, xem tokens.css">
          <Swatches
            prefix="--ph-color-"
            names={["surface-page", "surface-base", "surface-sunken", "surface-subtle", "surface-sidebar-start", "surface-sidebar-end", "border-default", "border-strong"]}
          />
        </Section>
        <Section title="Trạng thái phiên">
          <Swatches
            prefix="--ph-color-"
            names={["status-run", "status-ask", "status-done", "status-error", "status-run-subtle", "status-ask-subtle", "status-done-subtle", "status-error-subtle"]}
          />
          <div className="flex flex-wrap items-center gap-2">
            {STATUSES.map((s) => <StatusChip key={s} status={s} />)}
          </div>
        </Section>
        <Section title="Màu biểu đồ và avatar">
          <Swatches prefix="--chart-" names={["1", "2", "3", "4", "5"]} cols="grid-cols-3 sm:grid-cols-5" />
          <Swatches prefix="--ph-color-avatar-" names={["1", "2", "3", "4", "5", "6"]} />
        </Section>
        <Section title="Cỡ chữ" note="Inter">
          <Card>
            <CardContent className="flex flex-col gap-2 pt-card">
              {[
                ["title3 · 24", "text-title3 font-semibold"],
                ["heading2 · 20", "text-heading2 font-semibold"],
                ["heading3 · 18", "text-heading3 font-semibold"],
                ["body1 · 16 (nội dung chat)", "text-body1"],
                ["body2 · 14", "text-body2"],
                ["body3 · 13 (nav, chip)", "text-body3"],
                ["micro · 11 (số đếm)", "text-micro"],
              ].map(([t, c]) => (
                <div key={t} className={c}>{t}: Nhà thuốc Long Châu</div>
              ))}
            </CardContent>
          </Card>
        </Section>
        <Section title="Khoảng cách" note="thang 4/8/12/16/24/32, token ở tokens.css">
          <Card>
            <CardContent className="flex flex-col gap-4 pt-card">
              <div className="flex flex-col gap-2" data-testid="spacing-scale">
                {SPACING.map(([px, tw, use]) => (
                  <div key={px} className="flex items-center gap-4">
                    <code className="w-24 shrink-0 text-body3 text-ph-text-secondary">{px}px · {tw}</code>
                    <span className="h-3 shrink-0 rounded-sm bg-ph-action-primary" style={{ width: px }} aria-hidden />
                    <span className="min-w-0 text-body3 text-ph-text-secondary">{use}</span>
                  </div>
                ))}
              </div>
              <div className="overflow-x-auto rounded-lg border">
                <table className="w-full min-w-[32rem] text-left text-body3">
                  <thead className="border-b bg-ph-surface-sunken text-ph-text-secondary">
                    <tr><th className="px-3 py-2 font-medium">Tiện ích Tailwind</th><th className="px-3 py-2 font-medium">Giá trị</th><th className="px-3 py-2 font-medium">Dùng cho</th></tr>
                  </thead>
                  <tbody>
                    {PRIMITIVES.map(([c, v, u]) => (
                      <tr key={c} className="border-b last:border-0">
                        <td className="px-3 py-2"><code>{c}</code></td>
                        <td className="px-3 py-2 text-ph-text-secondary">{v}</td>
                        <td className="px-3 py-2 text-ph-text-secondary">{u}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {[["control-sm · 32", "h-control-sm"], ["control-md · 36", "h-control-md"], ["control-lg · 40", "h-control-lg"]].map(([t, c]) => (
                  <div key={t} className={`flex items-center rounded-lg border bg-ph-surface-base px-4 text-body3 text-ph-text-secondary ${c}`}>{t}</div>
                ))}
              </div>
              <p className="text-body3 text-ph-text-secondary">
                Ngoại lệ có chủ đích: 2px (0.5) và 6px (1.5) chỉ dùng bên trong chip, số đếm, dòng điều hướng dày. Bố cục (trang, thẻ, nhóm điều khiển) luôn theo thang.
              </p>
            </CardContent>
          </Card>
        </Section>
        <Section title="Bo góc và đổ bóng" note="radius 8px">
          <div className="flex flex-wrap gap-4">
            {[["rounded-sm", "sm 4px"], ["rounded-md", "md 6px"], ["rounded-lg", "lg 8px"], ["rounded-xl", "xl 12px"]].map(([c, t]) => (
              <div key={c} className={`flex size-20 items-center justify-center border bg-ph-surface-base text-body3 text-ph-text-secondary ${c}`}>{t}</div>
            ))}
            <div className="flex size-20 items-center justify-center rounded-lg bg-ph-surface-base text-body3 text-ph-text-secondary shadow-crm-card">card</div>
            <div className="flex size-20 items-center justify-center rounded-lg bg-ph-surface-base text-body3 text-ph-text-secondary shadow-crm-lifted">lifted</div>
            <div className="flex size-20 items-center justify-center rounded-lg bg-ph-surface-base text-body3 text-ph-text-secondary shadow-md">md</div>
          </div>
        </Section>
        <Section title="Nút, chip, ô nhập">
          <div className="flex flex-wrap items-center gap-2">
            <Button>Chính (xanh)</Button>
            <Button variant="dark">Chính (đen)</Button>
            <Button variant="secondary">Phụ</Button>
            <Button variant="outline">Viền</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="destructive">Xoá</Button>
            <Button size="sm">Nhỏ</Button>
            <Button size="lg">Lớn</Button>
            <Button size="icon" variant="outline" aria-label="Thêm"><Plus /></Button>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge>Mặc định</Badge>
            <Badge variant="secondary">Phụ</Badge>
            <Badge variant="outline">Viền</Badge>
            <Badge variant="muted">Xám</Badge>
            <Badge variant="success">Thành công</Badge>
            <Badge variant="warning">Cảnh báo</Badge>
            <Badge variant="destructive">Lỗi</Badge>
            <CountPill value={12} />
            <CountPill value={3} tone="brand" />
            <CountPill value={2} tone="red" />
            <PriorityFlag level="high" showLabel />
            <PriorityFlag level="medium" showLabel />
            <PriorityFlag level="low" showLabel />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <Input className="max-w-xs" placeholder="Ô nhập" aria-label="Ô nhập mẫu" />
            <SegmentedTabs
              value={tab}
              onValueChange={setTab}
              items={[{ value: "list", label: "Danh sách" }, { value: "board", label: "Board", count: 4 }]}
            />
          </div>
        </Section>
        <Section title="Avatar" note={SAMPLE}>
          <div className="flex flex-wrap items-center gap-4">
            {AVATAR_COLORS.map((c, i) => <Avatar key={c} name={`Dự án ${i + 1}`} colorClass={c} size="lg" shape="square" />)}
            <AvatarStack items={AVATAR_COLORS.map((c, i) => ({ name: `P${i + 1}`, colorClass: c }))} max={4} />
          </div>
        </Section>
        <Section title="Điều hướng" note={SAMPLE}>
          <Card className="w-64 bg-gradient-to-b from-ph-surface-sidebar-start to-ph-surface-sidebar-end">
            <CardContent className="flex flex-col gap-2 pt-4">
              <NavGroup label="Tổng quan" open={open} onOpenChange={setOpen}>
                <NavItem icon={<Wallet />} label="Dashboard" />
                <NavItem icon={<Download />} label="Phiên" selected count={8} expanded onToggle={() => undefined} />
                <NavItem nested label="Đang chạy" count={2} />
                <NavItem icon={<Bell />} label="Thông báo" count={3} badge="red" />
              </NavGroup>
            </CardContent>
          </Card>
        </Section>
        <Section title="Thẻ số liệu và biểu đồ" note={SAMPLE}>
          <div className="grid gap-4 md:grid-cols-3">
            <KpiCard
              title="Chi phí hôm nay"
              icon={<Wallet />}
              actions={<Button size="icon" variant="ghost" className="size-6" aria-label="Thêm"><MoreHorizontal /></Button>}
              value="$9.10"
              delta={{ text: "12%", direction: "up", tone: "bad" }}
              hint="so với TB 7 ngày trước"
            >
              <Sparkline values={COST} label="Chi phí theo ngày" />
            </KpiCard>
            <KpiCard title="Request AI" value="250" delta={{ text: "8%", direction: "down", tone: "good" }}>
              <MiniBars values={REQS} label="Request theo ngày" />
            </KpiCard>
            <KpiCard title="Phiên theo trạng thái" value="9">
              <StripedBar
                segments={[
                  { label: "Đang chạy", value: 2, color: "--ph-color-status-run" },
                  { label: "Chờ duyệt", value: 1, color: "--ph-color-status-ask" },
                  { label: "Xong", value: 5, color: "--ph-color-status-done" },
                  { label: "Lỗi", value: 1, color: "--ph-color-status-error" },
                ]}
              />
            </KpiCard>
          </div>
          <Card>
            <CardHeader><CardTitle>Chi phí theo ngày (so với ngưỡng)</CardTitle></CardHeader>
            <CardContent>
              <StepLineChart
                labels={DAYS}
                formatY={(n) => `$${n}`}
                series={[
                  { name: "Chi phí", values: COST, color: "--chart-1" },
                  { name: "Ngưỡng", values: COST.map((v) => v * 0.7 + 1), color: "--chart-3" },
                ]}
              />
            </CardContent>
          </Card>
        </Section>
        <Section title="Kanban" note={SAMPLE}>
          <div className="flex gap-3 overflow-x-auto pb-1">
            <KanbanColumn title="Đang chạy" status="run" count={1}>
              <KanbanCard onClick={() => undefined}>
                <div className="flex items-center gap-2"><Avatar name="cc-desk" size="sm" /><span className="truncate text-body2 font-medium text-foreground">Thiết kế lại sidebar</span></div>
                <div className="flex items-center gap-2"><StatusChip status="run" /><PriorityFlag level="high" /><span className="ml-auto text-body3 text-ph-text-secondary">2 phút</span></div>
              </KanbanCard>
            </KanbanColumn>
            <KanbanColumn title="Chờ duyệt" status="ask" count={1}>
              <KanbanCard>
                <div className="flex items-center gap-2"><Avatar name="paymenthub" colorClass="bg-ph-avatar-2" size="sm" /><span className="truncate text-body2 font-medium text-foreground">Sửa lỗi QR code</span></div>
                <StatusChip status="ask" />
              </KanbanCard>
            </KanbanColumn>
            <KanbanColumn title="Xong" status="done" count={0}>
              <p className="px-1 py-2 text-body3 text-ph-text-secondary">Trống</p>
            </KanbanColumn>
          </div>
        </Section>
      </div>
    </ScrollArea>
  );
}
