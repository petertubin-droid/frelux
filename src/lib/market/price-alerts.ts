import { track } from "@/lib/analytics";

/**
 * User-facing Material Price Watchlist and Threshold Alert Engine.
 *
 * Allows contractors, builders, and developers to:
 * 1. Pin key materials to a persistent Watchlist.
 * 2. Set custom alert rules: price drop below target, price spike above threshold %, or any price movement.
 * 3. Evaluate alerts against real-time market prices across any international currency/market.
 * 4. Export price indices and watchlists for supplier negotiation.
 */

export interface PriceAlertRule {
  id: string;
  materialId: string;
  materialName: string;
  marketCode: string;
  condition: "below" | "above" | "percent_change";
  targetPrice?: number;
  targetPercent?: number;
  baselinePrice: number;
  createdAt: string;
  notificationType: "in_app" | "email_digest";
  isTriggered: boolean;
  triggeredAt?: string;
  triggeredMessage?: string;
}

export const WATCHLIST_STORAGE_KEY = "frelux_material_price_watchlist";
export const ALERTS_STORAGE_KEY = "frelux_material_price_alerts";

/** Retrieves the user's active pinned material IDs */
export function getUserWatchlist(): string[] {
  try {
    const raw = localStorage.getItem(WATCHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Toggles an item in/out of the user's watchlist */
export function toggleWatchlistItem(materialId: string): string[] {
  try {
    const current = getUserWatchlist();
    const exists = current.includes(materialId);
    const updated = exists
      ? current.filter((id) => id !== materialId)
      : [...current, materialId];
    localStorage.setItem(WATCHLIST_STORAGE_KEY, JSON.stringify(updated));
    return updated;
  } catch {
    return [];
  }
}

/** Checks if a material is pinned in the watchlist */
export function isMaterialInWatchlist(materialId: string): boolean {
  return getUserWatchlist().includes(materialId);
}

/** Retrieves all active custom price alerts */
export function getUserPriceAlerts(): PriceAlertRule[] {
  try {
    const raw = localStorage.getItem(ALERTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** Saves or updates a custom price alert */
export function savePriceAlert(
  rule: Omit<PriceAlertRule, "id" | "createdAt" | "isTriggered">,
): PriceAlertRule {
  const alerts = getUserPriceAlerts();
  const newRule: PriceAlertRule = {
    ...rule,
    id: `alert_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    createdAt: new Date().toISOString(),
    isTriggered: false,
  };
  const updated = [newRule, ...alerts];
  try {
    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage write errors
  }
  track("price_alert_created", {
    materialId: newRule.materialId,
    marketCode: newRule.marketCode,
    condition: newRule.condition,
  });
  return newRule;
}

/** Removes a price alert by ID */
export function deletePriceAlert(id: string): PriceAlertRule[] {
  const current = getUserPriceAlerts();
  const updated = current.filter((a) => a.id !== id);
  try {
    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore
  }
  return updated;
}

/** Evaluates a single alert rule against current price */
export function evaluatePriceAlert(
  rule: PriceAlertRule,
  currentPrice: number | null | undefined,
): { isTriggered: boolean; message: string } {
  if (
    currentPrice === null ||
    currentPrice === undefined ||
    currentPrice <= 0
  ) {
    return { isTriggered: false, message: "" };
  }

  if (rule.condition === "below") {
    if (rule.targetPrice && currentPrice <= rule.targetPrice) {
      const diff = rule.baselinePrice - currentPrice;
      const pctDrop =
        rule.baselinePrice > 0 ? (diff / rule.baselinePrice) * 100 : 0;
      return {
        isTriggered: true,
        message: `${rule.materialName} dropped to ${currentPrice.toLocaleString()} (target: ≤ ${rule.targetPrice.toLocaleString()}, -${pctDrop.toFixed(1)}%)`,
      };
    }
  } else if (rule.condition === "above") {
    if (rule.targetPrice && currentPrice >= rule.targetPrice) {
      const diff = currentPrice - rule.baselinePrice;
      const pctRise =
        rule.baselinePrice > 0 ? (diff / rule.baselinePrice) * 100 : 0;
      return {
        isTriggered: true,
        message: `${rule.materialName} rose to ${currentPrice.toLocaleString()} (target: ≥ ${rule.targetPrice.toLocaleString()}, +${pctRise.toFixed(1)}%)`,
      };
    }
  } else if (rule.condition === "percent_change") {
    const thresholdPct = rule.targetPercent ?? 5;
    if (rule.baselinePrice > 0) {
      const actualPctChange =
        ((currentPrice - rule.baselinePrice) / rule.baselinePrice) * 100;
      if (Math.abs(actualPctChange) >= thresholdPct) {
        const dir = actualPctChange > 0 ? "increased" : "decreased";
        return {
          isTriggered: true,
          message: `${rule.materialName} price ${dir} by ${Math.abs(actualPctChange).toFixed(1)}% (exceeded ±${thresholdPct}% threshold)`,
        };
      }
    }
  }

  return { isTriggered: false, message: "" };
}

/** Evaluates all alerts against current materials list and persists triggered state */
export function evaluateAllPriceAlerts(
  alerts: PriceAlertRule[],
  materials: Array<{ id: string; current_price: number | null }>,
): { updatedAlerts: PriceAlertRule[]; newlyTriggered: PriceAlertRule[] } {
  const priceMap = new Map<string, number>();
  materials.forEach((m) => {
    if (m.current_price !== null) priceMap.set(m.id, m.current_price);
  });

  const newlyTriggered: PriceAlertRule[] = [];
  const updatedAlerts = alerts.map((rule) => {
    const price = priceMap.get(rule.materialId);
    const { isTriggered, message } = evaluatePriceAlert(rule, price);
    if (isTriggered && !rule.isTriggered) {
      const trigRule: PriceAlertRule = {
        ...rule,
        isTriggered: true,
        triggeredAt: new Date().toISOString(),
        triggeredMessage: message,
      };
      newlyTriggered.push(trigRule);
      return trigRule;
    } else if (isTriggered && rule.isTriggered) {
      return { ...rule, triggeredMessage: message };
    }
    return rule;
  });

  try {
    localStorage.setItem(ALERTS_STORAGE_KEY, JSON.stringify(updatedAlerts));
  } catch {
    // ignore
  }

  if (newlyTriggered.length > 0) {
    newlyTriggered.forEach((trig) => {
      track("price_alert_triggered", {
        materialId: trig.materialId,
        marketCode: trig.marketCode,
        condition: trig.condition,
      });
    });
  }

  return { updatedAlerts, newlyTriggered };
}

/** Exports price list to CSV with market currency header */
export function exportPriceTrackerCsv(
  materials: Array<{
    name: string;
    brand?: string | null;
    category: string;
    unit?: string | null;
    current_price: number;
    previous_price: number | null;
    price_updated_at?: string | null;
    price_source?: string | null;
  }>,
  currency: string,
): string {
  const headers = [
    "Material Name",
    "Brand",
    "Category",
    "Unit",
    `Current Price (${currency})`,
    `Previous Price (${currency})`,
    "Price Variance (%)",
    "Last Updated",
    "Source",
  ];

  const rows = materials.map((m) => {
    const prev = m.previous_price ?? m.current_price;
    const variancePct =
      prev > 0
        ? (((m.current_price - prev) / prev) * 100).toFixed(1) + "%"
        : "0.0%";

    return [
      `"${m.name.replace(/"/g, '""')}"`,
      `"${(m.brand || "").replace(/"/g, '""')}"`,
      `"${m.category.replace(/"/g, '""')}"`,
      `"${m.unit || "unit"}"`,
      m.current_price.toFixed(2),
      (m.previous_price ?? m.current_price).toFixed(2),
      `"${variancePct}"`,
      `"${m.price_updated_at ? new Date(m.price_updated_at).toLocaleDateString() : "Live"}"`,
      `"${(m.price_source || "Market Survey").replace(/"/g, '""')}"`,
    ].join(",");
  });

  return [headers.join(","), ...rows].join("\n");
}
