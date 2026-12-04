import {
  AlertTriangle,
  BadgePercent,
  Info,
  PartyPopper,
  Rocket,
  TreePine,
  type LucideIcon,
} from "lucide-react";
import type { NoticeKind } from "@/config/site-notices";

/**
 * The icon each voice wears on the strip.
 *
 * Kept out of the notice config so the config stays pure data: the public bundle
 * only needs the kind's tone, while the icons travel with the banner chunk and
 * the admin panel.
 */
export const NOTICE_ICONS: Record<NoticeKind, LucideIcon> = {
  maintenance: AlertTriangle,
  update: Rocket,
  price: BadgePercent,
  info: Info,
  holiday: PartyPopper,
  christmas: TreePine,
};
