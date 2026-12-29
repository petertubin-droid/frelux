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
import {
  ROOF_COVERING_PRICE_SLUGS,
  ROOF_TAKEOFF_PRICE_KEYS,
  coveringRateKey,
} from "./roof-takeoff";
import type { RoofMaterialKey } from "./roof-parametric";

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

  // Every line's book item, and each covering's own item under its own key,
  // so a shingle roof is priced per bundle and never at the sheet's rate.
  const wanted: [string, string][] = Object.entries(ROOF_TAKEOFF_PRICE_KEYS);
  for (const [material, slug] of Object.entries(ROOF_COVERING_PRICE_SLUGS)) {
    if (!slug || material.startsWith("longspan")) continue;
    wanted.push([coveringRateKey(material as RoofMaterialKey), slug]);
  }

  for (const [key, slug] of wanted) {
    const id = idBySlug.get(slug);
    const price = id ? book.byRef.get(id) : undefined;
    const fromReference = id ? book.fromReference.has(id) : false;
    if (price != null && price > 0 && !fromReference) {
      rates[key] = Number(price);
    } else {
      // A covering the drawing does not use is not a missing price; the
      // take-off reports its own covering line as unpriced when it is.
      if (!key.startsWith("covering:")) missing.push(key);
      if (fromReference && id) borrowed.push(id);
    }
  }

  return { rates, missing, borrowed };
}
