import { cn } from "@/lib/utils";
import { CRM_STATUS_LABEL, CRM_STATUS_STYLE, type CrmStatus } from "./status";
export function StatusChip({ status, label, className }: { status: CrmStatus; label?: string; className?: string }) {
  const st = CRM_STATUS_STYLE[status];
  return (
    <span
      data-crm-status={status}
      className={cn(
        "inline-flex h-6 items-center gap-1.5 rounded-md px-2 text-body3 font-medium text-ph-text-primary",
        st.bg,
        className,
      )}
    >
      <span className={cn("size-1.5 rounded-full", st.dot)} aria-hidden />
      {label ?? CRM_STATUS_LABEL[status]}
    </span>
  );
}
