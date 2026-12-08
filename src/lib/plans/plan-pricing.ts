import { getCurrencySymbol } from "@/lib/international/currency-format";
import { getCountryCurrency } from "@/lib/international/countries";
/**
 * What a design plan costs, in the visitor's market.
 *
 * The plan's room schedule is handed to the same engines the estimator runs, at
 * the plan's own finish tier, so the figure on a plan card is the figure a
 * visitor gets when they open it. Results are cached per market and plan
 * because a page lists six plans and every one of them runs the full takeoff.
 */

import {
  buildFullBuildingSample,
  sampleCurrencyFor,
  type SampleRateResolver,
} from "@/lib/home/bungalow-sample";
import type { PlanSpecification, PlanTier } from "./plan-presets";

export interface PlanPrice {
  /** Priced stages only, in the market's currency. */
  total: number;
  /** Cost per square metre of floor, same currency. */
  perM2: number;
  currency: string;
  symbol: string;
  tier: PlanTier;
}

const cache = new Map<string, PlanPrice | null>();

export function planPrice(
  plan: PlanSpecification,
  marketCode: string,
  /**
   * Skip the cache. An edited plan keeps its id, so its price must be computed
   * from the rooms in hand rather than served from the published plan's entry.
   */
  options: {
    fresh?: boolean;
    /**
     * The market's recorded rates. Without one the bundled book answers, and a
     * market with no verified book refuses to price rather than borrowing
     * another country's money.
     */
    rates?: SampleRateResolver | null;
  } = {},
): PlanPrice | null {
  const market = (marketCode || "NG").toUpperCase();
  // A market priced from its recorded book and the same market priced from the
  // bundled book are different answers, so they cannot share a cache entry: the
  // bundled answer is often "no price", and caching that would hide the recorded
  // one that arrives a moment later.
  const key = `${market}:${plan.id}:${options.rates ? "recorded" : "bundled"}`;
  if (!options.fresh && cache.has(key)) return cache.get(key) ?? null;
  let price: PlanPrice | null = null;
  try {
    const sample = buildFullBuildingSample(
      market,
      options.rates ?? null,
      plan.preset,
    );
    const tier = sample.tiers.find((entry) => entry.key === plan.tier);
    if (tier && Number.isFinite(tier.pricedTotal) && tier.pricedTotal > 0) {
      const { code, symbol } = sampleCurrencyFor(market);
      price = {
        total: tier.pricedTotal,
        perM2: plan.floorAreaM2 > 0 ? tier.pricedTotal / plan.floorAreaM2 : 0,
        currency: code,
        symbol,
        tier: plan.tier,
      };
    }
  } catch {
    price = null;
  }
  if (!options.fresh) cache.set(key, price);
  return price;
}

/** Every plan priced for one market, in plan order. */
export function planPrices(
  plans: PlanSpecification[],
  marketCode: string,
  options: { rates?: SampleRateResolver | null } = {},
): Array<{ plan: PlanSpecification; price: PlanPrice | null }> {
  return plans.map((plan) => ({
    plan,
    price: planPrice(plan, marketCode, { rates: options.rates }),
  }));
}

/**
 * The symbol a plan price is printed with.
 *
 * A price carries its own symbol. When neither price resolved, the visitor's
 * market decides; when even that is unknown the string is empty rather than
 * naira, because a naira sign in front of a US or UK plan is a wrong number
 * dressed as a right one.
 */
export function planCurrencySymbol(args: {
  priceSymbol?: string | null;
  publishedSymbol?: string | null;
  marketCode?: string | null;
}): string {
  const direct = args.priceSymbol || args.publishedSymbol;
  if (direct) return direct;
  const code = String(args.marketCode ?? "").toUpperCase();
  if (!code) return "";
  return getCurrencySymbol(getCountryCurrency(code)) ?? "";
}
