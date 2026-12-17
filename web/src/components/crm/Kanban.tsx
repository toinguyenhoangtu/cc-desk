import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { CountPill } from "./CountPill";
import { CRM_STATUS_STYLE, type CrmStatus } from "./status";
export interface KanbanColumnProps {
  title: string;
  count: number;
  status?: CrmStatus;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}
/** Cột Kanban: tiêu đề có chấm màu + số đếm, danh sách thẻ cuộn dọc. Không kéo thả. */
export function KanbanColumn({ title, count, status, children, footer, className }: KanbanColumnProps) {
  return (
    <section className={cn("flex min-w-[16rem] flex-1 flex-col gap-2 rounded-lg bg-ph-text-primary/[0.03] p-2", className)} data-column={status}>
      <header className="flex items-center gap-2 px-1 py-0.5">
        {status && <span className={cn("size-2 rounded-full", CRM_STATUS_STYLE[status].dot)} aria-hidden />}
        <h3 className="text-body2 font-semibold text-foreground">{title}</h3>
        <CountPill value={count} />
      </header>
      <div className="flex flex-col gap-2">{children}</div>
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
/** Thẻ Kanban: bóng nổi lên khi rê chuột. Có onClick thì là nút bấm được. */
export function KanbanCard({ children, onClick, className, ...rest }: KanbanCardProps) {
  const cls = cn(
    "flex w-full flex-col gap-2 rounded-lg border bg-ph-surface-base p-3 text-left shadow-crm-card transition-all duration-150 hover:-translate-y-px hover:shadow-crm-lifted motion-reduce:transition-none motion-reduce:hover:translate-y-0",
    onClick && "cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
    className,
  );
  return onClick ? (
    <button type="button" className={cls} onClick={onClick} {...rest}>
      {children}
    </button>
  ) : (
    <div className={cls} {...rest}>
      {children}
    </div>
  );
}
