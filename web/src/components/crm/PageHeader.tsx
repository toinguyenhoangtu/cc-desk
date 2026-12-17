import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { AvatarStack, type AvatarStackProps } from "./Avatar";
export interface PageHeaderProps {
  title: string;
  description?: string;
  avatars?: AvatarStackProps["items"];
  actions?: ReactNode;
  className?: string;
}
/** Đầu trang: tiêu đề, mô tả, chồng avatar (dự án) và nút hành động. */
export function PageHeader({ title, description, avatars, actions, className }: PageHeaderProps) {
  return (
    <div className={cn("flex flex-wrap items-center gap-x-4 gap-y-2", className)}>
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-heading2 font-semibold text-foreground">{title}</h1>
        {description && <p className="mt-0.5 text-body2 text-ph-text-secondary">{description}</p>}
      </div>
      {avatars && avatars.length > 0 && <AvatarStack items={avatars} />}
      {actions && <div className="flex items-center gap-2">{actions}</div>}
    </div>
  );
}
