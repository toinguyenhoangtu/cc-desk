import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-caption font-medium transition-colors",
  {
    variants: {
      variant: {
        default: "border-transparent bg-primary text-primary-foreground",
        secondary: "border-transparent bg-ph-action-secondary text-ph-action-on-secondary",
        outline: "border-ph-border-strong text-ph-text-secondary",
        muted: "border-transparent bg-ph-surface-sunken text-ph-text-secondary",
        success: "border-transparent bg-ph-status-success-subtle text-ph-status-success-text",
        warning: "border-transparent bg-ph-status-warning-subtle text-ph-status-warning-text",
        destructive: "border-transparent bg-ph-status-danger-subtle text-ph-status-danger-text",
      },
    },
    defaultVariants: { variant: "default" },
  },
);

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
