import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { CountPill } from "./CountPill";
export interface NavGroupProps {
  label: string;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Số đếm nhỏ cạnh nhãn (hữu ích khi nhóm đang thu gọn) */
  count?: number;
  children: ReactNode;
  className?: string;
  "data-testid"?: string;
}
/** Nhóm nav: nhãn nhỏ + chevron bấm để thu/mở. */
export function NavGroup({ label, open = true, onOpenChange, count, children, className, ...rest }: NavGroupProps) {
  return (
    <section className={cn("flex flex-col gap-0.5", className)} {...rest}>
      <button
        type="button"
        aria-expanded={open}
        onClick={() => onOpenChange?.(!open)}
        className="flex items-center gap-1 rounded-md px-2 py-1 text-left text-caption2 font-medium text-ph-text-tertiary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {open ? <ChevronDown className="size-3.5" aria-hidden /> : <ChevronRight className="size-3.5" aria-hidden />}
        {label}
        {count != null && !open && <span className="ml-1 tabular-nums">{count}</span>}
      </button>
      {open && <div className="flex flex-col gap-0.5">{children}</div>}
    </section>
  );
}
export interface NavItemProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  icon?: ReactNode;
  label: string;
  count?: number;
  /** Số đếm hiện nền đỏ (thông báo cần xử lý) */
  badge?: "red";
  selected?: boolean;
  /** Mục con: thụt vào và bỏ icon */
  nested?: boolean;
  /** Có chevron riêng để thu/mở mục con */
  expanded?: boolean;
  onToggle?: () => void;
  toggleLabel?: string;
}
/** Dòng nav: icon, nhãn, số đếm; được chọn thì có nền xám mềm. */
export const NavItem = forwardRef<HTMLButtonElement, NavItemProps>(function NavItem(
  { icon, label, count, badge, selected, nested, expanded, onToggle, toggleLabel, className, ...props },
  ref,
) {
  const shownCount = count != null && (count > 0 || badge !== "red") ? count : null;
  return (
    <div
      className={cn(
        "group/nav flex items-center rounded-lg pr-1 transition-colors",
        selected ? "bg-ph-text-primary/[0.07]" : "hover:bg-ph-text-primary/[0.04]",
        nested && "ml-4",
        className,
      )}
    >
      <button
        type="button"
        ref={ref}
        aria-current={selected ? "page" : undefined}
        className={cn(
          "flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2 py-1.5 text-left text-body3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&_svg]:size-4 [&_svg]:shrink-0",
          selected ? "font-semibold text-foreground" : "font-medium text-ph-text-secondary group-hover/nav:text-foreground",
        )}
        {...props}
      >
        {icon && <span className="flex size-4 items-center justify-center text-ph-text-secondary" aria-hidden>{icon}</span>}
        <span className="truncate">{label}</span>
        {shownCount != null && <CountPill value={shownCount} tone={badge === "red" ? "red" : "default"} className="ml-auto" />}
      </button>
      {onToggle && (
        <button
          type="button"
          aria-expanded={!!expanded}
          aria-label={toggleLabel ?? `Mở rộng ${label}`}
          onClick={onToggle}
          className="flex size-6 shrink-0 items-center justify-center rounded-md text-ph-text-tertiary hover:bg-ph-text-primary/[0.06] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {expanded ? <ChevronDown className="size-3.5" /> : <ChevronRight className="size-3.5" />}
        </button>
      )}
    </div>
  );
});
