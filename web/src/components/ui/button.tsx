import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Nút bo tròn kiểu lc-ui (paymenthub): primary gradient, secondary nền xanh nhạt
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-full font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        default: "bgi-ph-action-primary text-ph-action-on-primary hover:bg-ph-action-primary-hover hover:bg-none",
        secondary:
          "bg-ph-action-secondary text-ph-action-on-secondary hover:bg-ph-action-secondary-hover active:bg-ph-action-secondary-pressed",
        outline: "border border-ph-border-strong bg-ph-surface-base text-foreground hover:bg-ph-surface-sunken",
        ghost: "text-foreground hover:bg-ph-surface-sunken",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        link: "text-ph-action-text underline-offset-4 hover:text-ph-action-text-hover hover:underline",
      },
      size: {
        sm: "h-8 px-3 text-caption2",
        default: "h-10 px-4 text-label2",
        lg: "h-12 px-6 text-label1",
        icon: "size-9",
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
