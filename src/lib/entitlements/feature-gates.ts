/**
 * Paid feature gates, decided by the admin and inert until switched on.
 *
 * Two things can be sold for the same feature, and the admin chooses which:
 *
 *   - a one-time pass that buys a fixed number of days, whose length the admin
 *     sets per feature;
 *   - an ordinary subscription, monthly or yearly, for as long as it is active.
 *
 * Every gate ships disabled. A feature with no gate row, a gate that is off, or a
 * configuration that failed to load all mean "free": a config outage must never
 * hide work somebody is entitled to. Only an enabled gate can deny access, and it
 * denies with the price and the duration to show, not with a bare refusal.
 *
 * Prices are per market and never borrowed from another one. An unpriced market
 * is told the feature is not for sale there yet rather than being shown naira.
 */

export type GatedFeatureKey =
  "plan_presets" | "plan_editor" | "structural_heavy";

export interface GatedFeatureDefinition {
  key: GatedFeatureKey;
  label: string;
  /** One line an admin reads when deciding whether to switch it on. */
  description: string;
  /** Calculator slugs this feature gates, when it gates calculators. */
  tools: string[];
  /** Page routes this feature gates, when it gates a page. */
  routes: string[];
}

/**
 * The heavy structural set. These are the calculators a contractor reaches for
 * on a real frame: beams, slabs, roof framing and geometry, stairs, steel, bolts,
 * tanks, concrete and cladding. They are named here rather than inferred from a
 * category, so switching the feature on cannot sweep in a paint calculator by
 * accident.
 */
export const STRUCTURAL_HEAVY_TOOLS: readonly string[] = [
  "beam-analysis",
  "concrete-slab-takeoff",
  "roof-framing",
  "roof-geometry-editor",
  "suspended-slab-stair",
  "steel-weight",
  "steel-framing",
  "bolt-torque",
  "water-tank",
  "build-to-roof",
  "concrete",
  "cladding",
  "steel-unit-converter",
];

export const GATED_FEATURES: readonly GatedFeatureDefinition[] = [
  {
    key: "plan_presets",
    label: "Building plan presets",
    description:
      "The published plan presets and the gallery a visitor browses them in.",
    tools: [],
    routes: ["/plans", "/plan-presets"],
  },
  {
    key: "plan_editor",
    label: "Plan editor",
    description:
      "Plan Studio: drawing, editing and handing a plan to the calculators.",
    tools: [],
    routes: ["/plan-studio"],
  },
  {
    key: "structural_heavy",
    label: "Heavy structural calculators",
    description:
      "Beam, slab, roof framing, stair, steel, bolt, tank, concrete and cladding calculators.",
    tools: [...STRUCTURAL_HEAVY_TOOLS],
    routes: [],
  },
];

export function featureDefinition(
  key: GatedFeatureKey,
): GatedFeatureDefinition | undefined {
  return GATED_FEATURES.find((feature) => feature.key === key);
}

/** The feature that gates a calculator, if any. */
export function gatedFeatureForTool(slug: string): GatedFeatureKey | null {
  const match = GATED_FEATURES.find((feature) => feature.tools.includes(slug));
  return match ? match.key : null;
}

/** The feature that gates a page, if any. */
export function gatedFeatureForRoute(route: string): GatedFeatureKey | null {
  const clean = route.replace(/\/+$/, "") || "/";
  const match = GATED_FEATURES.find((feature) =>
    feature.routes.includes(clean),
  );
  return match ? match.key : null;
}

export interface FeatureGate {
  feature_key: string;
  enabled: boolean;
  pass_enabled: boolean;
  /** Length of the one-time pass, in days. Set by the admin. */
  pass_days: number;
  subscription_enabled: boolean;
  updated_at?: string | null;
}

export interface FeatureGatePrice {
  feature_key: string;
  /** ISO market code. A price belongs to exactly one market. */
  market: string;
  currency: string;
  pass_price: number;
  monthly_price: number;
  yearly_price: number;
}

/** A pass or a subscription the viewer has already bought. */
export interface FeaturePurchase {
  feature_key: string;
  kind: "pass" | "monthly" | "yearly";
  /** ISO timestamp the access runs out. Null means "no end recorded yet". */
  expires_at: string | null;
}

export type AccessReason =
  | "free"
  | "admin"
  | "pass"
  | "subscription"
  | "pass_required"
  | "subscription_required"
  | "not_for_sale";

export interface FeatureAccess {
  allowed: boolean;
  reason: AccessReason;
  /** Which ways of paying the gate offers, in the order to show them. */
  offers: Array<"pass" | "monthly" | "yearly">;
  daysRemaining: number | null;
}

/** Every gate off, which is the state the site ships in. */
export const DEFAULT_FEATURE_GATES: Readonly<
  Record<GatedFeatureKey, FeatureGate>
> = {
  plan_presets: {
    feature_key: "plan_presets",
    enabled: false,
    pass_enabled: false,
    pass_days: 30,
    subscription_enabled: false,
  },
  plan_editor: {
    feature_key: "plan_editor",
    enabled: false,
    pass_enabled: false,
    pass_days: 30,
    subscription_enabled: false,
  },
  structural_heavy: {
    feature_key: "structural_heavy",
    enabled: false,
    pass_enabled: false,
    pass_days: 30,
    subscription_enabled: false,
  },
};

/** A stored row, with every field made safe, over the shipped default. */
export function normaliseGate(
  row: Partial<FeatureGate> | null | undefined,
): FeatureGate | null {
  if (!row || typeof row.feature_key !== "string") return null;
  const base = DEFAULT_FEATURE_GATES[row.feature_key as GatedFeatureKey] ?? {
    feature_key: row.feature_key,
    enabled: false,
    pass_enabled: false,
    pass_days: 30,
    subscription_enabled: false,
  };
  const days = Number(row.pass_days);
  return {
    feature_key: row.feature_key,
    enabled: row.enabled === true,
    pass_enabled: row.pass_enabled === true,
    pass_days:
      Number.isFinite(days) && days > 0 ? Math.round(days) : base.pass_days,
    subscription_enabled: row.subscription_enabled === true,
    updated_at: row.updated_at ?? null,
  };
}

/**
 * Stored rows over the defaults.
 *
 * A feature with no row is free, and an unknown key is ignored rather than
 * invented, so a stale row cannot gate a page that no longer exists.
 */
export function mergeGates(
  rows: Array<Partial<FeatureGate> | null | undefined>,
): Record<string, FeatureGate> {
  const merged: Record<string, FeatureGate> = { ...DEFAULT_FEATURE_GATES };
  for (const row of rows) {
    const gate = normaliseGate(row);
    if (!gate) continue;
    if (!(gate.feature_key in DEFAULT_FEATURE_GATES)) continue;
    merged[gate.feature_key] = gate;
  }
  return merged;
}

/** The gate in force for a feature: its stored row, or the shipped default. */
export function gateFor(
  feature: GatedFeatureKey,
  gates: Record<string, FeatureGate>,
): FeatureGate {
  return gates[feature] ?? DEFAULT_FEATURE_GATES[feature];
}

/** The price for exactly this market, or null. Never another market's. */
export function priceForMarket(
  prices: FeatureGatePrice[],
  feature: GatedFeatureKey,
  market: string,
): FeatureGatePrice | null {
  const code = String(market ?? "")
    .trim()
    .toUpperCase();
  if (!code) return null;
  return (
    prices.find(
      (price) =>
        price.feature_key === feature && price.market.toUpperCase() === code,
    ) ?? null
  );
}

function daysBetween(now: Date, then: Date): number {
  const ms = then.getTime() - now.getTime();
  if (!Number.isFinite(ms)) return 0;
  return Math.max(0, Math.ceil(ms / 86_400_000));
}

/**
 * Whether the viewer may use the feature.
 *
 * An expired purchase is not access, and a pass never becomes a subscription:
 * they are separate ways of paying, and the gate says which ones it offers.
 */
export function resolveFeatureAccess(args: {
  gate: FeatureGate;
  purchases: FeaturePurchase[];
  isAdmin?: boolean;
  now?: Date;
}): FeatureAccess {
  const { gate } = args;
  const now = args.now ?? new Date();
  const offers: Array<"pass" | "monthly" | "yearly"> = [];
  if (gate.pass_enabled) offers.push("pass");
  if (gate.subscription_enabled) offers.push("monthly", "yearly");

  if (!gate.enabled) {
    return { allowed: true, reason: "free", offers: [], daysRemaining: null };
  }
  if (args.isAdmin) {
    return { allowed: true, reason: "admin", offers, daysRemaining: null };
  }
  if (offers.length === 0) {
    // Enabled but with nothing to sell would lock everyone out for no reason.
    return {
      allowed: true,
      reason: "free",
      offers: [],
      daysRemaining: null,
    };
  }

  const live = args.purchases
    .filter((purchase) => purchase.feature_key === gate.feature_key)
    .map((purchase) => ({
      purchase,
      ends: purchase.expires_at ? new Date(purchase.expires_at) : null,
    }))
    .filter(
      (entry) =>
        entry.ends !== null &&
        Number.isFinite(entry.ends.getTime()) &&
        entry.ends.getTime() > now.getTime(),
    )
    .sort((a, b) => (b.ends as Date).getTime() - (a.ends as Date).getTime());

  const best = live[0];
  if (best && best.ends) {
    const daysRemaining = daysBetween(now, best.ends);
    const kind = best.purchase.kind;
    return {
      allowed: true,
      reason: kind === "pass" ? "pass" : "subscription",
      offers,
      daysRemaining,
    };
  }

  return {
    allowed: false,
    reason: gate.pass_enabled ? "pass_required" : "subscription_required",
    offers,
    daysRemaining: null,
  };
}
