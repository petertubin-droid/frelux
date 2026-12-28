import type { PlanPrice } from "./plan-pricing";

/**
 * The cheapest and dearest plan of a building type in one market.
 *
 * Plans a market cannot price are left out rather than counted as zero, so
 * the range only states prices the engines produced. Null when none priced.
 */
export interface PlanCostRange {
  low: number;
  high: number;
  /** How many plans the range covers. */
  count: number;
  symbol: string;
  /** "In Nigeria, the 6 plans on this page cost ₦A to ₦B to build, …" */
  sentence: (place: string) => string;
}

export function planCostRange(
  entries: Array<{ price: PlanPrice | null }>,
): PlanCostRange | null {
  const prices = entries
    .map((entry) => entry.price)
    .filter(
      (price): price is PlanPrice =>
        price !== null && Number.isFinite(price.total) && price.total > 0,
    );
  if (prices.length === 0) return null;
  const totals = prices.map((price) => Math.round(price.total));
  const low = Math.min(...totals);
  const high = Math.max(...totals);
  const symbol = prices[0].symbol;
  const money = (value: number) => `${symbol}${value.toLocaleString("en-NG")}`;
  return {
    low,
    high,
    count: prices.length,
    symbol,
    sentence: (place) =>
      `In ${place}, ${prices.length === 1 ? "the plan" : `the ${prices.length} plans`} on this page ` +
      `${prices.length === 1 ? "costs" : "cost"} ` +
      (low === high ? money(low) : `${money(low)} to ${money(high)}`) +
      " to build, each priced stage by stage from the market price book.",
  };
}
