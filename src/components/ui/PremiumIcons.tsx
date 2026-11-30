import * as React from "react";
import { cn } from "@/lib/cn";
import {
  Crown,
  Gem,
  ShieldCheck,
  Cpu,
  Award,
  Bookmark,
  Compass,
  Zap,
  CheckCircle2,
} from "lucide-react";

export type PremiumIconVariant =
  | "crown"
  | "gem"
  | "shield"
  | "ai"
  | "award"
  | "watchlist"
  | "compass"
  | "spark"
  | "verified";

export type PremiumIconSize = "xs" | "sm" | "md" | "lg" | "xl";

const SIZE_CLASSES: Record<PremiumIconSize, string> = {
  xs: "h-3 w-3",
  sm: "h-4 w-4",
  md: "h-5 w-5",
  lg: "h-6 w-6",
  xl: "h-8 w-8",
};

export interface PremiumIconProps extends React.SVGProps<SVGSVGElement> {
  variant?: PremiumIconVariant;
  size?: PremiumIconSize;
  glass?: boolean;
  glow?: boolean;
  active?: boolean;
  className?: string;
  strokeWidth?: number;
}

/**
 * PremiumCrown: Precision royal crown symbol for PRO, subscription tiers, and unlimited export capabilities.
 */
export function PremiumCrown({
  size = "sm",
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <Crown
      className={cn(
        SIZE_CLASSES[size],
        "text-amber-500 transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      fill="currentColor"
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-all",
        glass &&
          "border border-amber-500/25 bg-amber-500/10 p-1 backdrop-blur-md dark:border-amber-400/20 dark:bg-amber-500/15",
        glow &&
          "ring-1 ring-amber-500/30 shadow-[0_0_12px_rgba(245,158,11,0.25)]",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * PremiumGem: High-precision faceted jewel for diamond-tier accuracy, materials, and enterprise features.
 */
export function PremiumGem({
  size = "sm",
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <Gem
      className={cn(
        SIZE_CLASSES[size],
        "text-brand-purple dark:text-primary-light transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-all",
        glass &&
          "border border-brand-purple/20 bg-brand-purple/10 p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/5",
        glow &&
          "ring-1 ring-brand-purple/30 shadow-[0_0_12px_rgba(109,40,217,0.25)]",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * PremiumShield: Engineering-grade shield emblem for regulatory awareness, safety checks, and data verification.
 */
export function PremiumShield({
  size = "sm",
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <ShieldCheck
      className={cn(
        SIZE_CLASSES[size],
        "text-emerald-600 dark:text-emerald-400 transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-all",
        glass &&
          "border border-emerald-500/25 bg-emerald-500/10 p-1 backdrop-blur-md dark:border-emerald-500/20 dark:bg-emerald-500/15",
        glow &&
          "ring-1 ring-emerald-500/30 shadow-[0_0_12px_rgba(16,185,129,0.25)]",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * PremiumAIEngine: Architectural AI neural processor icon.
 * Replaces generic glitter/sparkles with an authentic engineering computation symbol.
 */
export function PremiumAIEngine({
  size = "sm",
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <Cpu
      className={cn(
        SIZE_CLASSES[size],
        "text-primary dark:text-primary-light transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-all",
        glass &&
          "border border-primary/25 bg-primary/10 p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/5",
        glow &&
          "ring-1 ring-primary/30 shadow-[0_0_12px_rgba(109,40,217,0.25)]",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * PremiumAward: Precision credential and certified partner badge.
 */
export function PremiumAward({
  size = "sm",
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <Award
      className={cn(
        SIZE_CLASSES[size],
        "text-amber-600 dark:text-amber-400 transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-all",
        glass &&
          "border border-amber-500/25 bg-amber-500/10 p-1 backdrop-blur-md dark:border-amber-400/20 dark:bg-amber-500/15",
        glow &&
          "ring-1 ring-amber-500/30 shadow-[0_0_12px_rgba(245,158,11,0.25)]",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * PremiumWatchlist: Sleek financial & commodity watchlist bookmark.
 * Standard professional alternative to rating stars for watchlists and pinned items.
 */
export function PremiumWatchlist({
  size = "sm",
  active = false,
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <Bookmark
      className={cn(
        SIZE_CLASSES[size],
        active
          ? "fill-brand-purple text-brand-purple dark:fill-primary-light dark:text-primary-light"
          : "text-muted-foreground hover:text-foreground",
        "transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-md transition-all",
        glass &&
          "border border-border/50 bg-card/60 p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/5",
        glow &&
          active &&
          "ring-1 ring-primary/30 shadow-[0_0_10px_rgba(109,40,217,0.2)]",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * PremiumCompass: Precision structural drafting compass for geometric modeling and CAD.
 */
export function PremiumCompass({
  size = "sm",
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <Compass
      className={cn(
        SIZE_CLASSES[size],
        "text-primary dark:text-primary-light transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-all",
        glass &&
          "border border-primary/25 bg-primary/10 p-1 backdrop-blur-md dark:border-white/10 dark:bg-white/5",
        glow && "ring-1 ring-primary/30",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * PremiumSpark: Fast-action pulse / high-voltage precision lightning indicator.
 */
export function PremiumSpark({
  size = "sm",
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <Zap
      className={cn(
        SIZE_CLASSES[size],
        "text-amber-500 fill-amber-500/20 transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-all",
        glass &&
          "border border-amber-500/25 bg-amber-500/10 p-1 backdrop-blur-md",
        glow && "ring-1 ring-amber-500/30",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * PremiumVerified: Precision double-ring checkmark for verified credentials and verified calculations.
 */
export function PremiumVerified({
  size = "sm",
  glass,
  glow,
  className,
  strokeWidth = 2,
  ...props
}: Omit<PremiumIconProps, "variant">) {
  const icon = (
    <CheckCircle2
      className={cn(
        SIZE_CLASSES[size],
        "text-emerald-600 dark:text-emerald-400 transition-colors",
        className,
      )}
      strokeWidth={strokeWidth}
      {...props}
    />
  );
  if (!glass && !glow) return icon;
  return (
    <span
      className={cn(
        "inline-flex items-center justify-center rounded-full transition-all",
        glass &&
          "border border-emerald-500/25 bg-emerald-500/10 p-1 backdrop-blur-md",
        glow && "ring-1 ring-emerald-500/30",
      )}
    >
      {icon}
    </span>
  );
}

/**
 * Polymorphic PremiumIcon component offering convenient variant selection across the site.
 */
export function PremiumIcon({ variant = "crown", ...props }: PremiumIconProps) {
  switch (variant) {
    case "crown":
      return <PremiumCrown {...props} />;
    case "gem":
      return <PremiumGem {...props} />;
    case "shield":
      return <PremiumShield {...props} />;
    case "ai":
      return <PremiumAIEngine {...props} />;
    case "award":
      return <PremiumAward {...props} />;
    case "watchlist":
      return <PremiumWatchlist {...props} />;
    case "compass":
      return <PremiumCompass {...props} />;
    case "spark":
      return <PremiumSpark {...props} />;
    case "verified":
      return <PremiumVerified {...props} />;
    default:
      return <PremiumCrown {...props} />;
  }
}

export default PremiumIcon;
