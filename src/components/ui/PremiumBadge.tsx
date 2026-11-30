/**
 * PremiumBadge, golden crown/gem icon used to identify premium features.
 *
 * Replaces text-based "Premium" / "PREMIUM" labels with a consistent
 * visual identifier across the app.
 *
 * Sizes: 'xs' | 'sm' | 'md' | 'lg'
 * Variants: 'icon' (crown only) | 'minimal' (crown + tiny dot)
 */
import { Crown, Gem, ShieldCheck, CheckCircle2, Cpu } from "lucide-react";
import { classNames } from "@/lib/utils";

type Size = "xs" | "sm" | "md" | "lg";

const SIZE_MAP: Record<Size, string> = {
  xs: "h-3 w-3",
  sm: "h-4 w-4",
  md: "h-6 w-6",
  lg: "h-10 w-10",
};

interface Props {
  size?: Size;
  className?: string;
  /** Add a subtle gold glow ring around the crown */
  glow?: boolean;
  /** Show a tiny gold dot next to the crown (for inline contexts) */
  minimal?: boolean;
  /** Glass backdrop effect */
  glass?: boolean;
  /** Icon symbol: default crown */
  variant?: "crown" | "gem" | "shield" | "verified" | "ai";
}

export function PremiumBadge({
  size = "sm",
  className,
  glow = false,
  minimal = false,
  glass = false,
  variant = "crown",
}: Props) {
  const sizeClass = SIZE_MAP[size];

  const renderIcon = () => {
    switch (variant) {
      case "gem":
        return (
          <Gem
            className={classNames(
              sizeClass,
              "text-brand-purple dark:text-primary-light",
            )}
            strokeWidth={2}
          />
        );
      case "shield":
        return (
          <ShieldCheck
            className={classNames(sizeClass, "text-emerald-500")}
            strokeWidth={2}
          />
        );
      case "verified":
        return (
          <CheckCircle2
            className={classNames(sizeClass, "text-emerald-500")}
            strokeWidth={2}
          />
        );
      case "ai":
        return (
          <Cpu
            className={classNames(
              sizeClass,
              "text-primary dark:text-primary-light",
            )}
            strokeWidth={2}
          />
        );
      case "crown":
      default:
        return (
          <Crown
            className={classNames(sizeClass, "text-amber-500")}
            strokeWidth={2}
            fill="currentColor"
          />
        );
    }
  };

  if (minimal) {
    return (
      <span className={classNames("inline-flex items-center gap-1", className)}>
        {renderIcon()}
      </span>
    );
  }

  return (
    <span
      className={classNames(
        "inline-flex items-center justify-center",
        glass &&
          "rounded-full border border-amber-500/25 bg-amber-500/10 backdrop-blur-md dark:border-amber-400/20 dark:bg-amber-500/15 p-1",
        glow && "rounded-full bg-amber-500/10 p-1 ring-1 ring-amber-500/30",
        className,
      )}
    >
      {renderIcon()}
    </span>
  );
}
