import * as React from "react";
import { cn } from "@/lib/cn";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "default" | "glass" | "glass-elevated" | "glass-interactive";
}

const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, variant = "default", ...props }, ref) => {
    const variantClasses = {
      default:
        "edge-curve border border-border/60 bg-card/90 text-card-foreground shadow-card backdrop-blur-xl dark:border-white/10",
      glass:
        "edge-curve border border-white/40 bg-card/75 text-card-foreground shadow-[0_8px_32px_0_rgba(16,12,40,0.08)] backdrop-blur-2xl edge-rim dark:border-white/10 dark:bg-card/60 dark:shadow-[0_8px_32px_0_rgba(0,0,0,0.37)]",
      "glass-elevated":
        "edge-curve border border-white/50 bg-card/85 text-card-foreground shadow-[0_16px_48px_-12px_rgba(16,12,40,0.12)] backdrop-blur-3xl edge-rim dark:border-white/15 dark:bg-card/70 dark:shadow-[0_16px_48px_-12px_rgba(0,0,0,0.5)]",
      "glass-interactive":
        "edge-curve border border-white/40 bg-card/75 text-card-foreground shadow-[0_8px_32px_0_rgba(16,12,40,0.08)] backdrop-blur-2xl transition-all duration-300 hover:border-white/70 hover:bg-card/90 hover:shadow-[0_14px_40px_-8px_rgba(16,12,40,0.16)] edge-rim dark:border-white/10 dark:bg-card/60 dark:hover:border-white/20 dark:hover:bg-card/75",
    };

    return (
      <div
        ref={ref}
        className={cn(
          "transition-all duration-300",
          variantClasses[variant] || variantClasses.default,
          className,
        )}
        {...props}
      />
    );
  },
);
Card.displayName = "Card";

const GlassCard = React.forwardRef<HTMLDivElement, CardProps>(
  ({ variant = "glass", className, ...props }, ref) => (
    <Card ref={ref} variant={variant} className={className} {...props} />
  ),
);
GlassCard.displayName = "GlassCard";

const CardHeader = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex flex-col space-y-1.5 p-6", className)}
    {...props}
  />
));
CardHeader.displayName = "CardHeader";

const CardTitle = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      "text-lg font-semibold leading-none tracking-tight",
      className,
    )}
    {...props}
  />
));
CardTitle.displayName = "CardTitle";

const CardDescription = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("text-sm text-muted-foreground", className)}
    {...props}
  />
));
CardDescription.displayName = "CardDescription";

const CardContent = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div ref={ref} className={cn("p-6 pt-0", className)} {...props} />
));
CardContent.displayName = "CardContent";

const CardFooter = React.forwardRef<
  HTMLDivElement,
  React.HTMLAttributes<HTMLDivElement>
>(({ className, ...props }, ref) => (
  <div
    ref={ref}
    className={cn("flex items-center p-6 pt-0", className)}
    {...props}
  />
));
CardFooter.displayName = "CardFooter";

export {
  Card,
  GlassCard,
  CardHeader,
  CardFooter,
  CardTitle,
  CardDescription,
  CardContent,
};
