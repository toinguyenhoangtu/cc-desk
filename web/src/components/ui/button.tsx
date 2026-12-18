import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Nút CRM: góc 8px, cỡ gọn. Primary giữ gradient xanh paymenthub, thêm biến thể dark (gần đen) cho hành động chính của trang
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bgi-ph-action-primary text-ph-action-on-primary hover:bg-ph-action-primary-hover hover:bg-none",
        secondary:
          "bg-ph-action-secondary text-ph-action-on-secondary hover:bg-ph-action-secondary-hover active:bg-ph-action-secondary-pressed",
        outline: "border border-ph-border-strong bg-ph-surface-base text-foreground hover:bg-ph-surface-sunken",
        ghost: "text-foreground hover:bg-ph-surface-sunken",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        dark: "bg-ph-action-dark text-ph-text-inverse hover:bg-ph-action-dark-hover",
        link: "text-ph-action-text underline-offset-4 hover:text-ph-action-text-hover hover:underline",
      },
      size: {
        sm: "h-control-sm px-3 text-body3",
        default: "h-control-md px-4 text-body3",
        lg: "h-control-lg px-6 text-label2",
        icon: "size-control-md",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : "button";
    return <Comp className={cn(buttonVariants({ variant, size, className }))} ref={ref} {...props} />;
  },
);
Button.displayName = "Button";

export { Button, buttonVariants };
