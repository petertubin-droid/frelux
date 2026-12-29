/**
 * The roof take-off's rates, from the market's own price book.
 *
 * The take-off itself is pure geometry and knows nothing about money; this
 * adapter is the only place the two meet. A rate counts only when the market's
 * own book holds a positive price for it: a price borrowed from the Nigerian
 * reference book for another market is reported as missing rather than used,
 * because a roof quote in the wrong currency is worse than no quote.
 */

import {
  fetchEstimationMaterials,
  fetchMarketPriceBook,
} from "@/lib/estimation/queries";
import { ROOF_TAKEOFF_PRICE_KEYS } from "./roof-takeoff";

export interface RoofRateResult {
  /** Rates keyed by take-off line key, ready for `roofTakeoff`. */
  rates: Record<string, number>;
  /** Line keys the book cannot price in this market. */
  missing: string[];
  /** Material ids that were priced from the NG reference book, if any. */
  borrowed: string[];
}

export async function resolveRoofTakeoffRates(
  marketCode: string,
): Promise<RoofRateResult> {
  const [materials, book] = await Promise.all([
    fetchEstimationMaterials(true),
    fetchMarketPriceBook(marketCode || "NG"),
  ]);
  const idBySlug = new Map<string, string>();
  for (const material of materials.data ?? [])
    idBySlug.set(material.slug, material.id);

  const rates: Record<string, number> = {};
  const missing: string[] = [];
  const borrowed: string[] = [];

  for (const [key, slug] of Object.entries(ROOF_TAKEOFF_PRICE_KEYS)) {
    const id = idBySlug.get(slug);
    const price = id ? book.byRef.get(id) : undefined;
    const fromReference = id ? book.fromReference.has(id) : false;
    if (price != null && price > 0 && !fromReference) {
      rates[key] = Number(price);
    } else {
      missing.push(key);
      if (fromReference && id) borrowed.push(id);
    }
  }

  return { rates, missing, borrowed };
}
