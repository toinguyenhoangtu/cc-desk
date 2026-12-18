import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CountPill } from "./CountPill";
import { CRM_STATUS_STYLE, type CrmStatus } from "./status";
export interface KanbanColumnProps {
  title: string;
  count: number;
  status?: CrmStatus;
  /** Icon trạng thái (tô màu theo status) đứng trước tiêu đề */
  icon?: ReactNode;
  /** Nút ⋮ ở cuối tiêu đề; chỉ truyền khi có hành động thật */
  menu?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}
/** Cột Kanban: nền trong suốt, tiêu đề = icon màu + tên + số đếm + menu, danh sách thẻ cuộn dọc. Không kéo thả. */
export function KanbanColumn({ title, count, status, icon, menu, children, footer, className }: KanbanColumnProps) {
  return (
    <section className={cn("flex min-w-0 flex-1 flex-col gap-3", className)} data-column={status}>
      <header className="flex items-center gap-2 px-0.5">
        {icon && <span className={cn("flex size-4 items-center justify-center [&_svg]:size-4", status && CRM_STATUS_STYLE[status].text)} aria-hidden>{icon}</span>}
        <h3 className="text-body2 font-semibold text-foreground">{title}</h3>
        <CountPill value={count} />
        {menu && <span className="ml-auto">{menu}</span>}
      </header>
      <div className="flex flex-col gap-3">{children}</div>
      {footer}
    </section>
  );
}
export interface KanbanCardProps {
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  "aria-label"?: string;
}
/**
 * Thẻ Kanban: viền mảnh, góc 8px. Khi rê chuột thẻ "nhấc lên" (nghiêng nhẹ, bóng đậm) và để lại khung nét đứt
 * ở vị trí cũ như mẫu. Chỉ là hiệu ứng hover, không có kéo thả.
 */
export function KanbanCard({ children, onClick, className, ...rest }: KanbanCardProps) {
  const cls = cn(
    "relative flex w-full flex-col gap-2 rounded-lg border bg-ph-surface-base p-3 text-left shadow-crm-card transition-all duration-150",
    "group-hover/kcard:-translate-y-0.5 group-hover/kcard:rotate-[1.5deg] group-hover/kcard:shadow-crm-lifted group-focus-within/kcard:-translate-y-0.5 group-focus-within/kcard:shadow-crm-lifted",
    "motion-reduce:transition-none motion-reduce:group-hover/kcard:translate-y-0 motion-reduce:group-hover/kcard:rotate-0",
    onClick && "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    className,
  );
  return (
    <div className="group/kcard relative">
      <span
        aria-hidden
        data-kanban-placeholder
        className="pointer-events-none absolute inset-0 rounded-lg border border-dashed border-ph-border-strong opacity-0 transition-opacity group-hover/kcard:opacity-100"
      />
      {onClick ? (
        <button type="button" className={cls} onClick={onClick} {...rest}>
          {children}
        </button>
      ) : (
        <div className={cls} {...rest}>
          {children}
        </div>
      )}
    </div>
  );
}
