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
  options: { fresh?: boolean } = {},
): PlanPrice | null {
  const market = (marketCode || "NG").toUpperCase();
  const key = `${market}:${plan.id}`;
  if (!options.fresh && cache.has(key)) return cache.get(key) ?? null;
  let price: PlanPrice | null = null;
  try {
    const sample = buildFullBuildingSample(market, null, plan.preset);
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
): Array<{ plan: PlanSpecification; price: PlanPrice | null }> {
  return plans.map((plan) => ({ plan, price: planPrice(plan, marketCode) }));
}
