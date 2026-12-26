import type { ReactNode } from "react";
import { Link, type LinkProps } from "react-router-dom";
import { isInstalledApp } from "@/lib/app-mode";

/**
 * A link to Pricing that disappears inside the installed Android app, where
 * digital purchases aren't offered (Google Play billing policy). Gates can
 * pass `inAppFallback` to say why there is nothing to buy instead.
 */
export function UpgradeLink({
  inAppFallback = null,
  ...props
}: LinkProps & { inAppFallback?: ReactNode }) {
  if (isInstalledApp()) return <>{inAppFallback}</>;
  return <Link {...props} />;
}
