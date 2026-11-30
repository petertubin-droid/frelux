/* eslint-disable react-refresh/only-export-components */
import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

const badgeVariants = cva(
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold tracking-wide transition-colors focus:outline-none focus:ring-2 focus:ring-ring/40 focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:
          "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary:
          "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive:
          "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline: "text-foreground",
        glass:
          "border-white/35 bg-white/60 text-foreground backdrop-blur-md shadow-xs dark:border-white/15 dark:bg-white/10 dark:text-foreground",
        "glass-primary":
          "border-primary/25 bg-primary/10 text-primary backdrop-blur-md shadow-xs dark:text-primary-light dark:border-primary/30",
        "glass-premium":
          "border-amber-500/35 bg-amber-500/10 text-amber-900 backdrop-blur-md ring-1 ring-amber-500/20 shadow-xs dark:text-amber-300 dark:border-amber-400/30 dark:bg-amber-500/15",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

export interface BadgeProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof badgeVariants> {}

function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
