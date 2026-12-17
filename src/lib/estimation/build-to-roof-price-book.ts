/**
 * Build-to-Roof material prices from the market's price book.
 *
 * Every material price the estimator uses is looked up in the price book
 * (`estimation_prices`, through `fetchMarketPriceBook`) by the material slug
 * below. The figures in `DEFAULT_PRICES` are only what the form shows before
 * the book has loaded, or when a material has no price in the book; the page
 * names those materials so a reference figure never passes for a book price.
 *
 * The slugs match `FALLBACK_PRICES` in `price-scanner.ts` (the admin price
 * updater writes those slugs); a test keeps the two lists in step.
 */
import {
  fetchEstimationMaterials,
  fetchMarketPriceBook,
} from "@/lib/estimation/queries";
import type { DEFAULT_PRICES } from "@/lib/estimation/build-to-roof-engine";

type NumericPriceKey = {
  [K in keyof typeof DEFAULT_PRICES]: (typeof DEFAULT_PRICES)[K] extends number
    ? K
    : never;
}[keyof typeof DEFAULT_PRICES];

export const BUILD_TO_ROOF_PRICE_SLUGS: Record<NumericPriceKey, string> = {
  cement_per_bag: "cement-per-bag",
  block_per_piece: "block-per-piece",
  sand_per_m3: "sand-per-m3",
  sand_per_trip: "sand-per-trip",
  granite_per_m3: "granite-per-m3",
  granite_per_trip: "granite-per-trip",
  hardcore_per_m3: "hardcore-per-m3",
  reinforcement_per_tonne: "reinforcement-per-tonne",
  rebar_12mm_per_length: "rebar-12mm-per-length",
  rebar_16mm_per_length: "rebar-16mm-per-length",
  rebar_20mm_per_length: "rebar-20mm-per-length",
  rebar_25mm_per_length: "rebar-25mm-per-length",
  binding_wire_per_kg: "binding-wire-per-kg",
  timber_per_m: "timber-per-m",
  roofing_sheet_per_piece: "roofing-sheet-per-piece",
  ridge_cap_per_meter: "ridge-cap-per-meter",
  roofing_screws_per_piece: "roofing-screws-per-piece",
  fascia_per_meter: "fascia-per-meter",
  dpc_per_meter: "dpc-per-meter",
  dpm_per_m2: "dpm-per-m2",
  formwork_per_m2: "formwork-per-m2",
  props_per_piece: "steel-prop-3m",
  roofing_sheet_per_m2: "roofing-sheet-per-m2",
  internal_block_per_piece: "ng-block-6in",
};

export interface BuildToRoofBookPrices {
  /** Price per engine key, for every material the book prices. */
  prices: Partial<Record<NumericPriceKey, number>>;
  /** Engine keys the book holds no price for. */
  missing: NumericPriceKey[];
}

/**
 * Read the market's price book once and pick out the Build-to-Roof materials.
 * A material counts as priced only when the book holds a positive price in
 * the market's own book; nothing is borrowed from another market.
 */
export async function resolveBuildToRoofBookPrices(
  marketCode: string,
): Promise<BuildToRoofBookPrices> {
  const [materials, book] = await Promise.all([
    fetchEstimationMaterials(true),
    fetchMarketPriceBook(marketCode),
  ]);
  const idBySlug = new Map<string, string>();
  for (const m of materials.data ?? []) idBySlug.set(m.slug, m.id);

  const prices: BuildToRoofBookPrices["prices"] = {};
  const missing: NumericPriceKey[] = [];
  for (const [key, slug] of Object.entries(BUILD_TO_ROOF_PRICE_SLUGS) as Array<
    [NumericPriceKey, string]
  >) {
    const id = idBySlug.get(slug);
    const price = id ? book.byRef.get(id) : undefined;
    const borrowed = id ? book.fromReference.has(id) : false;
    if (price != null && price > 0 && !borrowed) prices[key] = Number(price);
    else missing.push(key);
  }
  return { prices, missing };
}
