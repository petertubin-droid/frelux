import { supabase } from "@/lib/supabase";
import { cachedRead, CACHE_TTL } from "@/lib/data-cache";
import { ageInDays, STALE_AFTER_DAYS } from "@/lib/pricing/provenance";
import { invalidatePriceCache } from "@/lib/price-index/cache";
import {
  classifyEvidence,
  type EvidenceClass,
} from "@/lib/price-index/resolver";
import { withCalculationAudit } from "@/lib/international/calculation-audit";
import { cachedConfigFetch } from "@/lib/estimation/offline-cache";
import type { CountVisionResult } from "@/lib/estimation/count-vision-engine";
import type {
  EstimationUnit,
  EstimationProduct,
  EstimationProductQuality,
  EstimationMaterial,
  EstimationPackSize,
  EstimationPrice,
  EstimationPriceHistory,
  EstimationCalcRule,
  EstimationCalcVersion,
  EstimationEstimate,
  EstimationEstimateItem,
  EstimationAdjustment,
  EstimationAuditLog,
  EstimationColourCondition,
  EstimationSurfaceCondition,
  MaintenanceProfile,
  MaintenancePlan,
  BoqQuote,
  BoqRevision,
  RegionalCostIndex,
  CarbonFactor,
  ThermalFinishFactor,
  MaterialReuseFactor,
  ContractorCreditProfile,
  SolarPanelModel,
  SolarComponentPrice,
  CashFlowTemplate,
  LabourRate,
  MarginPreset,
  Defect,
  DefectCause,
} from "@/types/estimation";
import { isTradeFormValidInMarket } from "@/lib/international/trade-forms";

// =========================================================
// 1. Units
// =========================================================

export async function fetchEstimationUnits() {
  return cachedConfigFetch(`estimation_units`, async () => {
    const { data, error } = await supabase
      .from("estimation_units")
      .select("*")
      .order("sort_order", { ascending: true });
    return { data: (data ?? []) as EstimationUnit[], error };
  });
}

export async function createEstimationUnit(data: Partial<EstimationUnit>) {
  const { data: record, error } = await supabase
    .from("estimation_units")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationUnit | null, error };
}

export async function updateEstimationUnit(
  id: string,
  data: Partial<EstimationUnit>,
) {
  const { data: record, error } = await supabase
    .from("estimation_units")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationUnit | null, error };
}

export async function deleteEstimationUnit(id: string) {
  const { error } = await supabase
    .from("estimation_units")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 2. Products
// =========================================================

export async function fetchEstimationProducts(activeOnly: boolean = false) {
  return cachedConfigFetch(
    `estimation_products${activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase.from("estimation_products").select("*");
      if (activeOnly) {
        query = query.eq("is_active", true);
      }
      query = query.order("sort_order", { ascending: true });
      const { data, error } = await query;
      return { data: (data ?? []) as EstimationProduct[], error };
    },
  );
}

export async function fetchEstimationProduct(id: string) {
  const { data, error } = await supabase
    .from("estimation_products")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return { data: data as EstimationProduct | null, error };
}

export async function createEstimationProduct(
  data: Partial<EstimationProduct>,
) {
  const { data: record, error } = await supabase
    .from("estimation_products")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationProduct | null, error };
}

export async function updateEstimationProduct(
  id: string,
  data: Partial<EstimationProduct>,
) {
  const { data: record, error } = await supabase
    .from("estimation_products")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationProduct | null, error };
}

export async function deleteEstimationProduct(id: string) {
  const { error } = await supabase
    .from("estimation_products")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 3. Product Quality Levels
// =========================================================

export async function fetchProductQualityLevels(productId: string) {
  const { data, error } = await supabase
    .from("estimation_product_quality")
    .select("*")
    .eq("product_id", productId)
    .order("sort_order", { ascending: true });
  return { data: (data ?? []) as EstimationProductQuality[], error };
}

export async function createProductQualityLevel(
  data: Partial<EstimationProductQuality>,
) {
  const { data: record, error } = await supabase
    .from("estimation_product_quality")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationProductQuality | null, error };
}

export async function updateProductQualityLevel(
  id: string,
  data: Partial<EstimationProductQuality>,
) {
  const { data: record, error } = await supabase
    .from("estimation_product_quality")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationProductQuality | null, error };
}

export async function deleteProductQualityLevel(id: string) {
  const { error } = await supabase
    .from("estimation_product_quality")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 4. Materials
// =========================================================

export async function fetchEstimationMaterials(activeOnly: boolean = false) {
  return cachedConfigFetch(
    `estimation_materials${activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase.from("estimation_materials").select("*");
      if (activeOnly) {
        query = query.eq("is_active", true);
      }
      query = query.order("sort_order", { ascending: true });
      const { data, error } = await query;
      return { data: (data ?? []) as EstimationMaterial[], error };
    },
  );
}

/**
 * Which of these materials actually carry an active price in a market.
 *
 * Reading the price book here is selection, not pricing: the figures shown to
 * a customer still come through the price gateway, with its provenance and
 * honesty checks. Without this, a panel that wants "products people can buy
 * here" would have to price every material in a category to find the few that
 * are priced.
 */
export async function fetchPricedMaterialIds(
  market: string,
  materialIds: readonly string[],
): Promise<Set<string>> {
  if (materialIds.length === 0) return new Set();
  const { data, error } = await supabase
    .from("estimation_prices")
    .select("ref_id")
    .eq("market", market.toUpperCase())
    .eq("is_active", true)
    .eq("price_type", "material")
    .in("ref_id", materialIds as string[]);
  if (error) return new Set();
  return new Set(
    (data ?? [])
      .map((row) => (row as { ref_id?: string | null }).ref_id)
      .filter((id): id is string => Boolean(id)),
  );
}

export async function createEstimationMaterial(
  data: Partial<EstimationMaterial>,
) {
  const { data: record, error } = await supabase
    .from("estimation_materials")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationMaterial | null, error };
}

export async function updateEstimationMaterial(
  id: string,
  data: Partial<EstimationMaterial>,
) {
  const { data: record, error } = await supabase
    .from("estimation_materials")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationMaterial | null, error };
}

export async function deleteEstimationMaterial(id: string) {
  const { error } = await supabase
    .from("estimation_materials")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 5. Pack Sizes
// =========================================================

export async function fetchPackSizes(refType: string, refId: string) {
  return cachedConfigFetch(`pack_sizes:{refType}:{refId}`, async () => {
    const { data, error } = await supabase
      .from("estimation_pack_sizes")
      .select("*")
      .eq("ref_type", refType)
      .eq("ref_id", refId)
      .order("sort_order", { ascending: true });
    return { data: (data ?? []) as EstimationPackSize[], error };
  });
}

/** Single pack-size row by id (price.pack_size_id resolution). */
export async function fetchPackSizeById(id: string) {
  const { data, error } = await supabase
    .from("estimation_pack_sizes")
    .select("*")
    .eq("id", id)
    .maybeSingle();
  return { data: data as EstimationPackSize | null, error };
}

export async function createPackSize(data: Partial<EstimationPackSize>) {
  const { data: record, error } = await supabase
    .from("estimation_pack_sizes")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationPackSize | null, error };
}

export async function updatePackSize(
  id: string,
  data: Partial<EstimationPackSize>,
) {
  const { data: record, error } = await supabase
    .from("estimation_pack_sizes")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationPackSize | null, error };
}

export async function deletePackSize(id: string) {
  const { error } = await supabase
    .from("estimation_pack_sizes")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 6. Prices
// =========================================================

export async function fetchActivePrice(
  priceType: string,
  refId: string,
  market: string = "NG",
) {
  const { data, error } = await supabase
    .from("estimation_prices")
    .select("*")
    .eq("price_type", priceType)
    .eq("ref_id", refId)
    .eq("market", market)
    .eq("is_active", true)
    .order("effective_date", { ascending: false })
    .limit(1)
    .maybeSingle();
  return { data: data as EstimationPrice | null, error };
}

/**
 * Market-aware active price: the current market's own price first, then
 * the market_profiles.inherits_from chain (e.g. US falls back to the NG
 * reference) so international users see a real price instead of a blank.
 * Returns null when no price exists anywhere in the chain - never a guess.
 */
export async function fetchActivePriceForMarket(
  priceType: string,
  refId: string,
  market: string,
) {
  const seen = new Set<string>();
  let current: string | null = market;
  while (current && !seen.has(current)) {
    seen.add(current);
    const { data, error } = await fetchActivePrice(priceType, refId, current);
    if (error) return { data: null, error, resolved_market: current };
    if (data) return { data, error: null, resolved_market: current };
    // walk the inheritance chain toward the NG reference
    const { data: profile, error: profileError } = await supabase
      .from("market_profiles")
      .select("inherits_from")
      .eq("country_code", current)
      .maybeSingle();
    if (profileError || !profile?.inherits_from) {
      return { data: null, error: null, resolved_market: current };
    }
    current = profile.inherits_from as string;
  }
  return { data: null, error: null, resolved_market: market };
}

/**
 * One market's ACTIVE material price book, never cross-currency.
 *
 * The trade estimator pages build slug -> price maps from this:
 *  - rows priced in the visitor's own market win for their ref_id;
 *  - a ref the market does not price falls back to the NG reference
 *    book and is reported in `fromReference` so the page can disclose
 *    exactly which items are reference-priced instead of guessed.
 *
 * A US visitor therefore gets the US book (USD) wherever it exists and
 * a clearly-disclosed Nigerian fallback for the rest - never a
 * silently mixed book (the old fetchAllPrices() pattern let a newer
 * foreign row win the ref for every market at once).
 */
export interface MarketPriceBook {
  /** material id -> active price (the market's own, or NG reference) */
  byRef: Map<string, number>;
  /** ref_ids priced only by the NG reference book (disclosed fallback) */
  fromReference: Set<string>;
  /** material id -> ISO date the market last verified its own price */
  asOf: Map<string, string>;
  /**
   * ref_ids whose local price outlived the market's freshness window (or was
   * never verified by a second supplier). Such a price is the last known one,
   * not a verified local quote, and the UI must say so.
   */
  stale: Set<string>;
  /** ref_ids whose price carries a recorded market verification */
  verified: Set<string>;
  /**
   * ref_id -> what kind of number the price is. A seeded baseline or an FX
   * reference must never read as a local quotation just because it sits in
   * the market's own book.
   */
  evidence: Map<string, EvidenceClass>;
}

/**
 * Ref_ids whose trade form does not exist in this market.
 *
 * A tipper of sand is a Lagos delivery unit. The FX seed copied it into every
 * market, and the NG reference fallback below would hand it back to a US
 * visitor even after the local row is gone. Computing the refusal set once per
 * book keeps both paths honest without a slug join per row.
 */
async function refusedTradeFormRefs(market: string): Promise<Set<string>> {
  const refused = new Set<string>();
  if (!market || market.trim().toUpperCase() === "NG") return refused;
  const { data: materials } = await fetchEstimationMaterials(false);
  for (const material of materials ?? []) {
    if (!isTradeFormValidInMarket(material.slug, market)) {
      refused.add(material.id);
    }
  }
  return refused;
}

export async function fetchMarketPriceBook(
  marketCode: string,
): Promise<MarketPriceBook> {
  const market = marketCode || "NG";
  // Composed over several reads and megabytes of rows; calculators and the
  // index page ask for it repeatedly, so hold it briefly per market.
  return cachedRead(`price-book:${market}`, CACHE_TTL.prices, () =>
    loadMarketPriceBook(market),
  );
}

async function loadMarketPriceBook(market: string): Promise<MarketPriceBook> {
  const byRef = new Map<string, number>();
  const fromReference = new Set<string>();
  const asOf = new Map<string, string>();
  const stale = new Set<string>();
  const verified = new Set<string>();
  const evidence = new Map<string, EvidenceClass>();
  const refused = await refusedTradeFormRefs(market);

  // 0. This market's verification state, so a price can be labelled as verified
  //    locally, last-known-but-stale, or unverified rather than silently shown
  //    as if it were a fresh local quote.
  const { data: groupRows } = await supabase
    .from("market_material_prices")
    .select(
      "material_id, brand, specification, unit, verification_status, last_verified_at, last_scanned_at",
    )
    .eq("market", market)
    .limit(5000);
  for (const row of (groupRows ?? []) as Array<{
    material_id: string | null;
    brand: string | null;
    specification: string | null;
    unit: string | null;
    verification_status: string;
    last_verified_at: string | null;
    last_scanned_at: string | null;
  }>) {
    if (!row.material_id) continue;
    // Only the unvaried record describes the material the estimator prices.
    if (
      (row.brand ?? "") !== "" ||
      (row.specification ?? "") !== "" ||
      (row.unit ?? "") !== ""
    ) {
      continue;
    }
    const stamp = row.last_verified_at ?? row.last_scanned_at;
    if (stamp) asOf.set(row.material_id, stamp);
    // Age decides, not only the status column: a row verified two years ago is
    // last-known evidence. A verified row with no stamp cannot be checked at
    // all, so it is treated as unverified rather than trusted.
    const age = ageInDays(stamp);
    const tooOld = age === null || age > STALE_AFTER_DAYS;
    if (row.verification_status === "verified") {
      if (tooOld) stale.add(row.material_id);
      else verified.add(row.material_id);
    } else if (
      row.verification_status === "stale" ||
      row.verification_status === "unverified"
    ) {
      stale.add(row.material_id);
    }
  }

  // 1. The market's own rows - the only source of truth for its currency.
  if (market !== "NG") {
    const own = await fetchAllPrices(true, market);
    for (const pr of own.data ?? []) {
      if (refused.has(pr.ref_id)) continue;
      if (pr.price_type === "material" && !byRef.has(pr.ref_id)) {
        byRef.set(pr.ref_id, pr.price);
        evidence.set(pr.ref_id, classifyEvidence(pr));
      }
    }
  }

  // 2. NG reference fallback, only for refs the market did not price.
  if (market !== "NG") {
    const reference = await fetchAllPrices(true, "NG");
    for (const pr of reference.data ?? []) {
      // The Nigerian fallback must never reintroduce a Nigerian-only form.
      if (refused.has(pr.ref_id)) continue;
      if (pr.price_type === "material" && !byRef.has(pr.ref_id)) {
        byRef.set(pr.ref_id, pr.price);
        evidence.set(pr.ref_id, classifyEvidence(pr));
        fromReference.add(pr.ref_id);
      }
    }
  } else {
    const reference = await fetchAllPrices(true, "NG");
    for (const pr of reference.data ?? []) {
      if (pr.price_type === "material" && !byRef.has(pr.ref_id)) {
        byRef.set(pr.ref_id, pr.price);
        evidence.set(pr.ref_id, classifyEvidence(pr));
      }
    }
  }

  return { byRef, fromReference, asOf, stale, verified, evidence };
}

export async function fetchPriceHistory(priceType: string, refId: string) {
  const { data, error } = await supabase
    .from("estimation_price_history")
    .select("*")
    .eq("price_type", priceType)
    .eq("ref_id", refId)
    .order("created_at", { ascending: false });
  return { data: (data ?? []) as EstimationPriceHistory[], error };
}

/** The ids of the rows that were active, so a failed write can restore them. */
async function activePriceIds(
  priceType: string,
  refId: string,
  market: string,
): Promise<string[]> {
  const { data } = await supabase
    .from("estimation_prices")
    .select("id")
    .eq("price_type", priceType)
    .eq("ref_id", refId)
    .eq("market", market)
    .eq("is_active", true);
  return (data ?? []).map((row) => (row as { id: string }).id);
}

export async function createOrUpdatePrice(data: Partial<EstimationPrice>) {
  const market = data.market ?? "NG";
  let previous: string[] = [];
  // Deactivate only the previous ACTIVE price in the SAME market -
  // multi-market price books stay independent.
  if (data.price_type && data.ref_id) {
    previous = await activePriceIds(data.price_type, data.ref_id, market);
    await supabase
      .from("estimation_prices")
      .update({ is_active: false })
      .eq("price_type", data.price_type)
      .eq("ref_id", data.ref_id)
      .eq("market", market)
      .eq("is_active", true);
  }

  const { data: record, error } = await supabase
    .from("estimation_prices")
    .insert({ ...data, market, is_active: true })
    .select()
    .single();

  // A price book with no active row for a material prices that material at
  // nothing, so a failed insert must not leave the old price switched off.
  if (error && previous.length > 0) {
    await supabase
      .from("estimation_prices")
      .update({ is_active: true })
      .in("id", previous);
  }

  // A new price must be visible on the next read, not after the cache expires.
  if (!error) invalidatePriceCache();

  return { data: record as EstimationPrice | null, error };
}

/**
 * The same write for many rows at once.
 *
 * The tracker applied selected rows one request at a time, so a twenty-row
 * review was twenty round trips and a forty-row one could time out halfway,
 * leaving half the book updated and no way to tell which half. This deactivates
 * the previous actives in one statement, inserts everything in one statement,
 * and restores every previous row if the insert fails.
 */
export async function createOrUpdatePrices(rows: Partial<EstimationPrice>[]) {
  const usable = rows.filter(
    (row) =>
      row.price_type &&
      row.ref_id &&
      typeof row.price === "number" &&
      Number.isFinite(row.price) &&
      row.price > 0,
  );
  if (usable.length === 0) {
    return { data: [] as EstimationPrice[], error: null };
  }

  const key = (row: Partial<EstimationPrice>) =>
    `${row.price_type}|${row.ref_id}|${row.market ?? "NG"}`;
  const groups = new Map<string, Partial<EstimationPrice>>();
  for (const row of usable) groups.set(key(row), row);

  const previous: string[] = [];
  for (const row of groups.values()) {
    previous.push(
      ...(await activePriceIds(
        String(row.price_type),
        String(row.ref_id),
        row.market ?? "NG",
      )),
    );
  }
  if (previous.length > 0) {
    await supabase
      .from("estimation_prices")
      .update({ is_active: false })
      .in("id", previous);
  }

  const payload = [...groups.values()].map((row) => ({
    ...row,
    market: row.market ?? "NG",
    is_active: true,
  }));
  const { data, error } = await supabase
    .from("estimation_prices")
    .insert(payload)
    .select();

  if (error && previous.length > 0) {
    await supabase
      .from("estimation_prices")
      .update({ is_active: true })
      .in("id", previous);
  }
  if (!error) invalidatePriceCache();

  return { data: (data ?? []) as EstimationPrice[], error };
}

export async function fetchAllPrices(
  activeOnly: boolean = false,
  market?: string,
) {
  let query = supabase.from("estimation_prices").select("*");
  if (activeOnly) {
    query = query.eq("is_active", true);
  }
  if (market) {
    query = query.eq("market", market);
  }
  query = query.order("effective_date", { ascending: false });
  const { data, error } = await query;
  let rows = (data ?? []) as EstimationPrice[];
  if (market && market.trim().toUpperCase() !== "NG") {
    // A market view never offers a buying convention that market does not use.
    const refused = await refusedTradeFormRefs(market);
    rows = rows.filter((row) => !refused.has(row.ref_id));
  }
  return { data: rows, error };
}

// =========================================================
// 7. Calculation Rules
// =========================================================

export async function fetchCalcRules(calculatorType?: string) {
  return cachedConfigFetch(
    `calc_rules${calculatorType ? `:${calculatorType}` : ''}`,
    async () => {
      let query = supabase.from("estimation_calc_rules").select("*");
      if (calculatorType) {
        query = query.eq("calculator_type", calculatorType);
      }
      const { data, error } = await query;
      return { data: (data ?? []) as EstimationCalcRule[], error };
    },
  );
}

export async function fetchCalcRule(ruleKey: string, calculatorType?: string) {
  let query = supabase
    .from("estimation_calc_rules")
    .select("*")
    .eq("rule_key", ruleKey);

  if (calculatorType) {
    query = query.eq("calculator_type", calculatorType);
  } else {
    query = query.is("calculator_type", null);
  }

  const { data, error } = await query.maybeSingle();
  return { data: data as EstimationCalcRule | null, error };
}

export async function createCalcRule(data: Partial<EstimationCalcRule>) {
  const { data: record, error } = await supabase
    .from("estimation_calc_rules")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationCalcRule | null, error };
}

export async function updateCalcRule(
  id: string,
  data: Partial<EstimationCalcRule>,
) {
  const { data: record, error } = await supabase
    .from("estimation_calc_rules")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationCalcRule | null, error };
}

export async function deleteCalcRule(id: string) {
  const { error } = await supabase
    .from("estimation_calc_rules")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 8. Calculation Versions
// =========================================================

export async function fetchCalcVersions(calculatorType?: string) {
  let query = supabase.from("estimation_calc_versions").select("*");
  if (calculatorType) {
    query = query.eq("calculator_type", calculatorType);
  }
  query = query.order("version_number", { ascending: false });
  const { data, error } = await query;
  return { data: (data ?? []) as EstimationCalcVersion[], error };
}

export async function fetchActiveCalcVersion(calculatorType: string) {
  const { data, error } = await supabase
    .from("estimation_calc_versions")
    .select("*")
    .eq("calculator_type", calculatorType)
    .eq("is_active", true)
    .order("version_number", { ascending: false })
    .limit(1)
    .maybeSingle();
  return { data: data as EstimationCalcVersion | null, error };
}

export async function createCalcVersion(data: Partial<EstimationCalcVersion>) {
  const { data: record, error } = await supabase
    .from("estimation_calc_versions")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationCalcVersion | null, error };
}

export async function updateCalcVersion(
  id: string,
  data: Partial<EstimationCalcVersion>,
) {
  const { data: record, error } = await supabase
    .from("estimation_calc_versions")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationCalcVersion | null, error };
}

// =========================================================
// 9. Estimates
// =========================================================

export interface FetchEstimatesOptions {
  limit?: number;
  skip?: number;
  status?: string;
  calculatorType?: string;
}

export async function fetchEstimates(
  userId?: string,
  opts: FetchEstimatesOptions = {},
) {
  let query = supabase
    .from("estimation_estimates")
    .select("*", { count: "exact" });

  if (userId) {
    query = query.eq("user_id", userId);
  }
  if (opts.status) {
    query = query.eq("status", opts.status);
  }
  if (opts.calculatorType) {
    query = query.eq("calculator_type", opts.calculatorType);
  }

  query = query.order("created_at", { ascending: false });

  if (typeof opts.skip === "number" && typeof opts.limit === "number") {
    query = query.range(opts.skip, opts.skip + opts.limit - 1);
  } else if (typeof opts.limit === "number") {
    query = query.limit(opts.limit);
  }

  const { data, count, error } = await query;
  return {
    data: (data ?? []) as EstimationEstimate[],
    count: count ?? 0,
    error,
  };
}

export async function fetchEstimate(id: string) {
  const { data: estimate, error: estimateError } = await supabase
    .from("estimation_estimates")
    .select("*")
    .eq("id", id)
    .maybeSingle();

  if (estimateError || !estimate) {
    return { data: null, error: estimateError };
  }

  const { data: items, error: itemsError } = await supabase
    .from("estimation_estimate_items")
    .select("*")
    .eq("estimate_id", id)
    .order("sort_order", { ascending: true });

  if (itemsError) {
    return { data: null, error: itemsError };
  }

  return {
    data: {
      ...(estimate as EstimationEstimate),
      items: (items ?? []) as EstimationEstimateItem[],
    },
    error: null,
  };
}

export async function fetchEstimateByRef(ref: string) {
  const { data: estimate, error: estimateError } = await supabase
    .from("estimation_estimates")
    .select("*")
    .eq("estimate_ref", ref)
    .maybeSingle();

  if (estimateError || !estimate) {
    return { data: null, error: estimateError };
  }

  const { data: items, error: itemsError } = await supabase
    .from("estimation_estimate_items")
    .select("*")
    .eq("estimate_id", estimate.id)
    .order("sort_order", { ascending: true });

  if (itemsError) {
    return { data: null, error: itemsError };
  }

  return {
    data: {
      ...(estimate as EstimationEstimate),
      items: (items ?? []) as EstimationEstimateItem[],
    },
    error: null,
  };
}

export async function createEstimate(data: Partial<EstimationEstimate>) {
  // P1.9: attach market/calculation audit metadata (additive; skipped if
  // the caller already attached one, or if inputs is absent).
  const payload = withCalculationAudit(data, data.calculator_type ?? "unknown");
  const { data: record, error } = await supabase
    .from("estimation_estimates")
    .insert(payload)
    .select()
    .single();
  return { data: record as EstimationEstimate | null, error };
}

export async function updateEstimate(
  id: string,
  data: Partial<EstimationEstimate>,
) {
  const { data: record, error } = await supabase
    .from("estimation_estimates")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationEstimate | null, error };
}

export async function deleteEstimate(id: string) {
  const { error } = await supabase
    .from("estimation_estimates")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 10. Estimate Items
// =========================================================

export async function fetchEstimateItems(estimateId: string) {
  const { data, error } = await supabase
    .from("estimation_estimate_items")
    .select("*")
    .eq("estimate_id", estimateId)
    .order("sort_order", { ascending: true });
  return { data: (data ?? []) as EstimationEstimateItem[], error };
}

export async function createEstimateItem(
  data: Partial<EstimationEstimateItem>,
) {
  const { data: record, error } = await supabase
    .from("estimation_estimate_items")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationEstimateItem | null, error };
}

export async function updateEstimateItem(
  id: string,
  data: Partial<EstimationEstimateItem>,
) {
  const { data: record, error } = await supabase
    .from("estimation_estimate_items")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as EstimationEstimateItem | null, error };
}

export async function deleteEstimateItem(id: string) {
  const { error } = await supabase
    .from("estimation_estimate_items")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 11. Adjustments
// =========================================================

export async function fetchAdjustments(estimateId: string) {
  const { data, error } = await supabase
    .from("estimation_adjustments")
    .select("*")
    .eq("estimate_id", estimateId)
    .order("created_at", { ascending: false });
  return { data: (data ?? []) as EstimationAdjustment[], error };
}

export async function createAdjustment(data: Partial<EstimationAdjustment>) {
  const { data: record, error } = await supabase
    .from("estimation_adjustments")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationAdjustment | null, error };
}

// =========================================================
// 12. Audit Log
// =========================================================

export async function fetchAuditLog(entityType?: string, limit?: number) {
  let query = supabase
    .from("estimation_audit_log")
    .select("*")
    .order("created_at", { ascending: false });

  if (entityType) {
    query = query.eq("entity_type", entityType);
  }

  if (typeof limit === "number") {
    query = query.limit(limit);
  }

  const { data, error } = await query;
  return { data: (data ?? []) as EstimationAuditLog[], error };
}

export async function createAuditLog(data: Partial<EstimationAuditLog>) {
  const { data: record, error } = await supabase
    .from("estimation_audit_log")
    .insert(data)
    .select()
    .single();
  return { data: record as EstimationAuditLog | null, error };
}

// =========================================================
// 13. Colour & Surface Conditions
// =========================================================

export async function fetchColourConditions() {
  return cachedConfigFetch(`colour_conditions`, async () => {
    const { data, error } = await supabase
      .from("estimation_colour_conditions")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    return { data: (data ?? []) as EstimationColourCondition[], error };
  });
}

export async function fetchSurfaceConditions() {
  return cachedConfigFetch(`surface_conditions`, async () => {
    const { data, error } = await supabase
      .from("estimation_surface_conditions")
      .select("*")
      .eq("is_active", true)
      .order("sort_order", { ascending: true });
    return { data: (data ?? []) as EstimationSurfaceCondition[], error };
  });
}

// =========================================================
// 14. Configurable Finish Products (Mineral Stone, Stucco)
// =========================================================
// Loads products of a finish category together with everything the
// deterministic engine needs: application profiles (quality rows),
// the pack unit symbol and the active product price.

export interface ConfigurableFinishProfile {
  id: string;
  product_id: string;
  name: string;
  slug: string;
  description: string | null;
  calculation_model: string | null;
  coverage: number | null;
  coverage_min: number | null;
  coverage_max: number | null;
  coverage_unit: string | null;
  consumption_min: number | null;
  consumption_max: number | null;
  consumption_unit: string | null;
  default_coats: number | null;
  waste_percentage: number | null;
  is_active: boolean;
  sort_order: number;
}

export interface ConfigurableFinishProduct {
  id: string;
  name: string;
  slug: string;
  brand: string | null;
  product_notes: string | null;
  technical_spec: string | null;
  standard_pack_size: number | null;
  pack_unit_symbol: string | null;
  price_per_pack: number | null;
  price_currency: string | null;
  profiles: ConfigurableFinishProfile[];
}

export async function fetchConfigurableFinishProducts(
  category: "mineral_stone" | "stucco",
): Promise<{ data: ConfigurableFinishProduct[]; error: string | null }> {
  const { data: products, error: prodError } = await supabase
    .from("estimation_products")
    .select(
      "id, name, slug, brand, product_notes, technical_spec, standard_pack_size, pack_unit_id, sort_order",
    )
    .eq("category", category)
    .eq("is_active", true)
    .order("sort_order", { ascending: true });
  if (prodError) return { data: [], error: prodError.message };
  if (!products || products.length === 0) return { data: [], error: null };

  const productIds = products.map((p) => p.id);

  const [{ data: qualityRows }, { data: unitRows }, { data: priceRows }] =
    await Promise.all([
      supabase
        .from("estimation_product_quality")
        .select(
          "id, product_id, name, slug, description, calculation_model, coverage, coverage_min, coverage_max, coverage_unit, consumption_min, consumption_max, consumption_unit, default_coats, waste_percentage, is_active, sort_order",
        )
        .in("product_id", productIds)
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase.from("estimation_units").select("id, symbol"),
      supabase
        .from("estimation_prices")
        .select("ref_id, price, currency, effective_date, is_active")
        .eq("price_type", "product")
        .in("ref_id", productIds)
        .eq("is_active", true)
        .order("effective_date", { ascending: false }),
    ]);

  const unitSymbols = new Map<string, string>(
    (unitRows ?? []).map((u) => [u.id, u.symbol]),
  );

  // One price per product: the most recent active price (list is sorted DESC).
  const priceByProduct = new Map<string, { price: number; currency: string }>();
  for (const row of priceRows ?? []) {
    if (!priceByProduct.has(row.ref_id)) {
      priceByProduct.set(row.ref_id, {
        price: Number(row.price),
        currency: row.currency,
      });
    }
  }

  const data: ConfigurableFinishProduct[] = (products ?? []).map((p) => {
    const price = priceByProduct.get(p.id);
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      brand: p.brand ?? null,
      product_notes: p.product_notes ?? null,
      technical_spec: p.technical_spec ?? null,
      standard_pack_size:
        p.standard_pack_size !== null && p.standard_pack_size !== undefined
          ? Number(p.standard_pack_size)
          : null,
      pack_unit_symbol: p.pack_unit_id
        ? (unitSymbols.get(p.pack_unit_id) ?? null)
        : null,
      price_per_pack: price ? price.price : null,
      price_currency: price ? price.currency : null,
      profiles: (qualityRows ?? [])
        .filter((q) => q.product_id === p.id)
        .map((q) => ({
          ...q,
          coverage:
            q.coverage !== null && q.coverage !== undefined
              ? Number(q.coverage)
              : null,
          coverage_min:
            q.coverage_min !== null && q.coverage_min !== undefined
              ? Number(q.coverage_min)
              : null,
          coverage_max:
            q.coverage_max !== null && q.coverage_max !== undefined
              ? Number(q.coverage_max)
              : null,
          consumption_min:
            q.consumption_min !== null && q.consumption_min !== undefined
              ? Number(q.consumption_min)
              : null,
          consumption_max:
            q.consumption_max !== null && q.consumption_max !== undefined
              ? Number(q.consumption_max)
              : null,
          default_coats:
            q.default_coats !== null && q.default_coats !== undefined
              ? Number(q.default_coats)
              : null,
          waste_percentage:
            q.waste_percentage !== null && q.waste_percentage !== undefined
              ? Number(q.waste_percentage)
              : null,
        })),
    };
  });

  return { data, error: null };
}

// =========================================================
// 19. Maintenance Schedule Engine (Future Engine 1)
// =========================================================

export async function fetchMaintenanceProfiles() {
  return cachedConfigFetch(`maintenance_profiles`, async () => {
    const { data, error } = await supabase
      .from("maintenance_profiles")
      .select("*")
      .order("sort_order", { ascending: true });
    return { data: (data ?? []) as MaintenanceProfile[], error };
  });
}

export async function createMaintenanceProfile(
  data: Partial<MaintenanceProfile>,
) {
  const { data: record, error } = await supabase
    .from("maintenance_profiles")
    .insert(data)
    .select()
    .single();
  return { data: record as MaintenanceProfile | null, error };
}

export async function updateMaintenanceProfile(
  id: string,
  data: Partial<MaintenanceProfile>,
) {
  const { data: record, error } = await supabase
    .from("maintenance_profiles")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as MaintenanceProfile | null, error };
}

export async function deleteMaintenanceProfile(id: string) {
  const { error } = await supabase
    .from("maintenance_profiles")
    .delete()
    .eq("id", id);
  return { error };
}

export async function saveMaintenancePlan(data: Partial<MaintenancePlan>) {
  const { data: record, error } = await supabase
    .from("maintenance_plans")
    .insert(data)
    .select()
    .single();
  return { data: record as MaintenancePlan | null, error };
}

// =========================================================
// 20. BOQ / Quote Generator (Future Engine 2)
// =========================================================

export async function saveBoqQuote(data: Partial<BoqQuote>) {
  const { data: record, error } = await supabase
    .from("boq_quotes")
    .insert(data)
    .select()
    .single();
  return { data: record as BoqQuote | null, error };
}

export async function updateBoqQuote(
  quoteRef: string,
  data: Partial<BoqQuote>,
) {
  const { error } = await supabase
    .from("boq_quotes")
    .update(data)
    .eq("quote_ref", quoteRef);
  return { error };
}

// ── Wave 1.2: revision history (append-only snapshots) ──

/** Records one immutable revision snapshot. Version numbering is
 *  the caller's responsibility (the page bumps it per save). */
export async function saveBoqRevision(rev: Partial<BoqRevision>) {
  const { data, error } = await supabase
    .from("boq_quote_revisions")
    .insert(rev)
    .select()
    .single();
  return { data: data as BoqRevision | null, error };
}

/** All revisions of one quote, newest first. */
export async function fetchBoqRevisions(quoteId: string) {
  const { data, error } = await supabase
    .from("boq_quote_revisions")
    .select("*")
    .eq("quote_id", quoteId)
    .order("version", { ascending: false });
  return { data: (data ?? []) as BoqRevision[], error };
}

export async function fetchBoqQuotes(userId?: string) {
  let query = supabase
    .from("boq_quotes")
    .select("*")
    .order("created_at", { ascending: false });
  if (userId) query = query.eq("user_id", userId);
  const { data, error } = await query;
  return { data: (data ?? []) as BoqQuote[], error };
}

// =========================================================
// 21. Regional Cost Index (Future Engine 3)
// =========================================================

export async function fetchRegionalCostIndices(
  opts: { activeOnly?: boolean } = {},
) {
  return cachedConfigFetch(
    `regional_cost_indices${opts.activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("regional_cost_indices")
        .select("*")
        .order("state", { ascending: true })
        .order("category", { ascending: true });
      if (opts.activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as RegionalCostIndex[], error };
    },
  );
}

export async function createRegionalCostIndex(
  data: Partial<RegionalCostIndex>,
) {
  const { data: record, error } = await supabase
    .from("regional_cost_indices")
    .insert(data)
    .select()
    .single();
  return { data: record as RegionalCostIndex | null, error };
}

export async function updateRegionalCostIndex(
  id: string,
  data: Partial<RegionalCostIndex>,
) {
  const { data: record, error } = await supabase
    .from("regional_cost_indices")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as RegionalCostIndex | null, error };
}

export async function deleteRegionalCostIndex(id: string) {
  const { error } = await supabase
    .from("regional_cost_indices")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 22. Embodied Carbon (Future Engine 5)
// =========================================================

export async function fetchCarbonFactors(opts: { activeOnly?: boolean } = {}) {
  return cachedConfigFetch(
    `carbon_factors${opts.activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("carbon_factors")
        .select("*")
        .order("category", { ascending: true });
      if (opts.activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as CarbonFactor[], error };
    },
  );
}

export async function createCarbonFactor(data: Partial<CarbonFactor>) {
  const { data: record, error } = await supabase
    .from("carbon_factors")
    .insert(data)
    .select()
    .single();
  return { data: record as CarbonFactor | null, error };
}

export async function updateCarbonFactor(
  id: string,
  data: Partial<CarbonFactor>,
) {
  const { data: record, error } = await supabase
    .from("carbon_factors")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as CarbonFactor | null, error };
}

export async function deleteCarbonFactor(id: string) {
  const { error } = await supabase.from("carbon_factors").delete().eq("id", id);
  return { error };
}

// =========================================================
// 23. Cash-Flow Timeline (Future Engine 6)
// =========================================================

export async function fetchCashFlowTemplates(
  opts: { activeOnly?: boolean } = {},
) {
  return cachedConfigFetch(
    `cash_flow_templates${opts.activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("cash_flow_templates")
        .select("*")
        .order("sort_order", { ascending: true });
      if (opts.activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as CashFlowTemplate[], error };
    },
  );
}

export async function createCashFlowTemplate(data: Partial<CashFlowTemplate>) {
  const { data: record, error } = await supabase
    .from("cash_flow_templates")
    .insert(data)
    .select()
    .single();
  return { data: record as CashFlowTemplate | null, error };
}

export async function updateCashFlowTemplate(
  id: string,
  data: Partial<CashFlowTemplate>,
) {
  const { data: record, error } = await supabase
    .from("cash_flow_templates")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as CashFlowTemplate | null, error };
}

export async function deleteCashFlowTemplate(id: string) {
  const { error } = await supabase
    .from("cash_flow_templates")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 25. Labour & Crew (Future Engine 7)
// =========================================================

export async function fetchLabourRates(opts: { activeOnly?: boolean } = {}) {
  return cachedConfigFetch(
    `labour_rates${opts.activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("labour_rates")
        .select("*")
        .order("task_key", { ascending: true });
      if (opts.activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as LabourRate[], error };
    },
  );
}

export async function createLabourRate(data: Partial<LabourRate>) {
  const { data: record, error } = await supabase
    .from("labour_rates")
    .insert(data)
    .select()
    .single();
  return { data: record as LabourRate | null, error };
}

export async function updateLabourRate(id: string, data: Partial<LabourRate>) {
  const { data: record, error } = await supabase
    .from("labour_rates")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as LabourRate | null, error };
}

export async function deleteLabourRate(id: string) {
  const { error } = await supabase.from("labour_rates").delete().eq("id", id);
  return { error };
}

// =========================================================
// 26. Margin (Future Engine 8)
// =========================================================

export async function fetchMarginPresets(opts: { activeOnly?: boolean } = {}) {
  return cachedConfigFetch(
    `margin_presets${opts.activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("margin_presets")
        .select("*")
        .order("name", { ascending: true });
      if (opts.activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as MarginPreset[], error };
    },
  );
}

export async function createMarginPreset(data: Partial<MarginPreset>) {
  const { data: record, error } = await supabase
    .from("margin_presets")
    .insert(data)
    .select()
    .single();
  return { data: record as MarginPreset | null, error };
}

export async function updateMarginPreset(
  id: string,
  data: Partial<MarginPreset>,
) {
  const { data: record, error } = await supabase
    .from("margin_presets")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as MarginPreset | null, error };
}

export async function deleteMarginPreset(id: string) {
  const { error } = await supabase.from("margin_presets").delete().eq("id", id);
  return { error };
}

// =========================================================
// 27. Defect Diagnosis (Future Engine 9)
// =========================================================

export async function fetchDefects(opts: { activeOnly?: boolean } = {}) {
  return cachedConfigFetch(
    `defects${opts.activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("defects")
        .select("*")
        .order("symptom_key", { ascending: true });
      if (opts.activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as Defect[], error };
    },
  );
}

export async function createDefect(data: Partial<Defect>) {
  const { data: record, error } = await supabase
    .from("defects")
    .insert(data)
    .select()
    .single();
  return { data: record as Defect | null, error };
}

export async function updateDefect(id: string, data: Partial<Defect>) {
  const { data: record, error } = await supabase
    .from("defects")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as Defect | null, error };
}

export async function deleteDefect(id: string) {
  const { error } = await supabase.from("defects").delete().eq("id", id);
  return { error };
}

export async function fetchDefectCauses(defectId?: string) {
  return cachedConfigFetch(
    `defect_causes{(':' + defectId if defectId else 'all')}`,
    async () => {
      let query = supabase
        .from("defect_causes")
        .select("*")
        .order("sort_order", { ascending: true });
      if (defectId) query = query.eq("defect_id", defectId);
      const { data, error } = await query;
      return { data: (data ?? []) as DefectCause[], error };
    },
  );
}

export async function createDefectCause(data: Partial<DefectCause>) {
  const { data: record, error } = await supabase
    .from("defect_causes")
    .insert(data)
    .select()
    .single();
  return { data: record as DefectCause | null, error };
}

export async function updateDefectCause(
  id: string,
  data: Partial<DefectCause>,
) {
  const { data: record, error } = await supabase
    .from("defect_causes")
    .update(data)
    .eq("id", id)
    .select()
    .single();
  return { data: record as DefectCause | null, error };
}

export async function deleteDefectCause(id: string) {
  const { error } = await supabase.from("defect_causes").delete().eq("id", id);
  return { error };
}

// =========================================================
// 15. Warranty records (Warranty & Dispute Engine)
// =========================================================

export interface WarrantyRecord {
  id: string;
  user_id: string | null;
  estimate_id: string;
  certificate_ref: string;
  currency: string;
  estimate_snapshot: Record<string, unknown>;
  config_hash: string;
  warranty_months: number;
  issued_at: string;
  expires_at: string;
  status: string;
  dispute_flags: string[];
  created_at: string;
  updated_at: string;
}

export async function fetchWarrantyRecords(userId?: string) {
  let query = supabase
    .from("warranty_records")
    .select("*")
    .order("created_at", { ascending: false });
  if (userId) query = query.eq("user_id", userId);
  const { data, error } = await query;
  return { data: (data ?? []) as WarrantyRecord[], error };
}

export async function createWarrantyRecord(data: Partial<WarrantyRecord>) {
  const { data: record, error } = await supabase
    .from("warranty_records")
    .insert(data)
    .select()
    .single();
  return { data: record as WarrantyRecord | null, error };
}

// =========================================================
// 16. Thermal finish factors (Heat Comfort Engine)
// =========================================================

export async function fetchThermalFinishFactors(activeOnly = false) {
  return cachedConfigFetch(
    `thermal_finish_factors${activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("thermal_finish_factors")
        .select("*")
        .order("surface_type", { ascending: true })
        .order("sort_order", { ascending: true })
        .order("category", { ascending: true });
      if (activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as ThermalFinishFactor[], error };
    },
  );
}

export async function createThermalFinishFactor(
  data: Partial<ThermalFinishFactor>,
) {
  const { error } = await supabase.from("thermal_finish_factors").insert(data);
  return { error };
}

export async function updateThermalFinishFactor(
  id: string,
  data: Partial<ThermalFinishFactor>,
) {
  const { error } = await supabase
    .from("thermal_finish_factors")
    .update(data)
    .eq("id", id);
  return { error };
}

export async function deleteThermalFinishFactor(id: string) {
  const { error } = await supabase
    .from("thermal_finish_factors")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 17. Material reuse factors (Circular/Reuse Engine)
// =========================================================

export async function fetchMaterialReuseFactors(activeOnly = false) {
  return cachedConfigFetch(
    `material_reuse_factors${activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("material_reuse_factors")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("category", { ascending: true });
      if (activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as MaterialReuseFactor[], error };
    },
  );
}

export async function createMaterialReuseFactor(
  data: Partial<MaterialReuseFactor>,
) {
  const { error } = await supabase.from("material_reuse_factors").insert(data);
  return { error };
}

export async function updateMaterialReuseFactor(
  id: string,
  data: Partial<MaterialReuseFactor>,
) {
  const { error } = await supabase
    .from("material_reuse_factors")
    .update(data)
    .eq("id", id);
  return { error };
}

export async function deleteMaterialReuseFactor(id: string) {
  const { error } = await supabase
    .from("material_reuse_factors")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 18. Contractor credit profiles (Credit-Score Engine)
// =========================================================

export async function fetchContractorCreditProfiles(activeOnly = false) {
  return cachedConfigFetch(
    `contractor_credit_profiles${activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("contractor_credit_profiles")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("contractor_name", { ascending: true });
      if (activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as ContractorCreditProfile[], error };
    },
  );
}

export async function createContractorCreditProfile(
  data: Partial<ContractorCreditProfile>,
) {
  const { error } = await supabase
    .from("contractor_credit_profiles")
    .insert(data);
  return { error };
}

export async function updateContractorCreditProfile(
  id: string,
  data: Partial<ContractorCreditProfile>,
) {
  const { error } = await supabase
    .from("contractor_credit_profiles")
    .update(data)
    .eq("id", id);
  return { error };
}

export async function deleteContractorCreditProfile(id: string) {
  const { error } = await supabase
    .from("contractor_credit_profiles")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// 19. Solar panel models + component prices (Solar/PV Estimator)
// =========================================================

export async function fetchSolarPanelModels(activeOnly = false) {
  return cachedConfigFetch(
    `solar_panel_models${activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("solar_panel_models")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("model_name", { ascending: true });
      if (activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as SolarPanelModel[], error };
    },
  );
}

export async function createSolarPanelModel(data: Partial<SolarPanelModel>) {
  const { error } = await supabase.from("solar_panel_models").insert(data);
  return { error };
}

export async function updateSolarPanelModel(
  id: string,
  data: Partial<SolarPanelModel>,
) {
  const { error } = await supabase
    .from("solar_panel_models")
    .update(data)
    .eq("id", id);
  return { error };
}

export async function deleteSolarPanelModel(id: string) {
  const { error } = await supabase
    .from("solar_panel_models")
    .delete()
    .eq("id", id);
  return { error };
}

export async function fetchSolarComponentPrices(activeOnly = false) {
  return cachedConfigFetch(
    `solar_component_prices${activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("solar_component_prices")
        .select("*")
        .order("sort_order", { ascending: true })
        .order("component_key", { ascending: true });
      if (activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as SolarComponentPrice[], error };
    },
  );
}

export async function createSolarComponentPrice(
  data: Partial<SolarComponentPrice>,
) {
  const { error } = await supabase.from("solar_component_prices").insert(data);
  return { error };
}

export async function updateSolarComponentPrice(
  id: string,
  data: Partial<SolarComponentPrice>,
) {
  const { error } = await supabase
    .from("solar_component_prices")
    .update(data)
    .eq("id", id);
  return { error };
}

export async function deleteSolarComponentPrice(id: string) {
  const { error } = await supabase
    .from("solar_component_prices")
    .delete()
    .eq("id", id);
  return { error };
}

// =========================================================
// Conversational Estimator (Engine 3) - language packs + log
// =========================================================

export interface ConversationalLanguagePackRow {
  id: string;
  language_code: string;
  category: string;
  keywords: string[];
  weight: number;
  description: string | null;
  source_reference: string;
  is_active: boolean;
  sort_order: number;
  created_at?: string;
  updated_at?: string;
}

export interface ConversationalParseLogRow {
  id: string;
  raw_thread: string;
  detected_language: string;
  intent: string;
  extracted_params: Record<string, unknown>;
  had_estimate: boolean;
  language_override: boolean;
  created_at: string;
}

export async function fetchConversationalPacks(activeOnly = false) {
  return cachedConfigFetch(
    `conversational_language_packs${activeOnly ? ':active' : ''}`,
    async () => {
      let query = supabase
        .from("conversational_language_packs")
        .select("*")
        .order("language_code", { ascending: true })
        .order("sort_order", { ascending: true });
      if (activeOnly) query = query.eq("is_active", true);
      const { data, error } = await query;
      return { data: (data ?? []) as ConversationalLanguagePackRow[], error };
    },
  );
}

export async function createConversationalPack(
  data: Partial<ConversationalLanguagePackRow>,
) {
  // Ask for the row back: row-level security refuses a write without an
  // error, and the admin must not be told "created" when nothing was.
  const { data: rows, error } = await supabase
    .from("conversational_language_packs")
    .insert(data)
    .select("id");
  return { error, saved: !error && Array.isArray(rows) && rows.length > 0 };
}

export async function updateConversationalPack(
  id: string,
  data: Partial<ConversationalLanguagePackRow>,
) {
  const { data: rows, error } = await supabase
    .from("conversational_language_packs")
    .update(data)
    .eq("id", id)
    .select("id");
  return { error, saved: !error && Array.isArray(rows) && rows.length > 0 };
}

export async function deleteConversationalPack(id: string) {
  const { data: rows, error } = await supabase
    .from("conversational_language_packs")
    .delete()
    .eq("id", id)
    .select("id");
  return { error, deleted: !error && Array.isArray(rows) && rows.length > 0 };
}

export async function insertConversationalParseLog(
  data: Pick<
    ConversationalParseLogRow,
    | "raw_thread"
    | "detected_language"
    | "intent"
    | "extracted_params"
    | "had_estimate"
    | "language_override"
  >,
) {
  // Best-effort telemetry: the page never blocks on a log failure.
  const { error } = await supabase
    .from("conversational_parse_log")
    .insert(data);
  return { error };
}

export async function fetchConversationalParseLog(limit = 50) {
  const { data, error } = await supabase
    .from("conversational_parse_log")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  return { data: (data ?? []) as ConversationalParseLogRow[], error };
}

// =========================================================
// 20. Offline-First Field Engine (Future Engine 17)
// =========================================================

export interface FieldCaptureLogRow {
  id: string;
  created_by: string | null;
  device_label: string;
  device_id: string | null;
  project_label: string;
  entry_kind:
    "measurement" | "material_used" | "progress_note" | "photo_reference";
  payload: Record<string, unknown>;
  captured_at: string;
  synced_at: string;
  queue_queued_at: string | null;
  queue_last_attempt: string | null;
}

/** Fetch FRELUX-configured sync rules (calculator_type 'offline_field'). */
export async function fetchOfflineFieldRules() {
  const result = await fetchCalcRules("offline_field");
  return result;
}

/**
 * Persist one synced field capture. The client-generated UUID is
 * the primary key: a duplicate insert (retry after a flaky
 * connection) is translated to 'duplicate' so the offline queue
 * can treat it as safe and remove the entry - sync stays
 * idempotent by construction.
 */
export async function insertFieldCapture(data: {
  id: string;
  created_by?: string | null;
  device_label: string;
  device_id?: string | null;
  project_label: string;
  entry_kind: FieldCaptureLogRow["entry_kind"];
  payload: Record<string, unknown>;
  captured_at: string;
  queue_queued_at?: string | null;
  queue_last_attempt?: string | null;
}): Promise<"synced" | "duplicate" | "failed"> {
  const { error } = await supabase.from("field_capture_log").insert({
    id: data.id,
    created_by: data.created_by ?? null,
    device_label: data.device_label,
    device_id: data.device_id ?? null,
    project_label: data.project_label,
    entry_kind: data.entry_kind,
    payload: data.payload,
    captured_at: data.captured_at,
    queue_queued_at: data.queue_queued_at ?? null,
    queue_last_attempt: data.queue_last_attempt ?? null,
  });
  if (!error) return "synced";
  if (
    typeof error.message === "string" &&
    /duplicate key/i.test(error.message)
  ) {
    return "duplicate";
  }
  if (error.code === "23505") return "duplicate";
  return "failed";
}

/** Admin: the synced field captures, newest field work first. */
export async function fetchFieldCaptureLog(limit = 50) {
  const { data, error } = await supabase
    .from("field_capture_log")
    .select("*")
    .order("captured_at", { ascending: false })
    .limit(limit);
  return { data: (data ?? []) as FieldCaptureLogRow[], error };
}

// =========================================================
// 21. Counter-Vision Engine (Future Engine 2)
// =========================================================

export interface CountVisionLogRow {
  id: string;
  created_by: string | null;
  item_hint: string;
  verdict: "counted" | "unclear" | "not_found" | "error";
  item_count: number | null;
  unit_label: string | null;
  confidence: number | null;
  reason: string;
  image_bytes: number;
  image_mime: string;
  latency_ms: number;
  requested_at: string;
}

/** Fetch FRELUX-configured counting rules (calculator_type 'count_vision'). */
export async function fetchCountVisionRules() {
  const result = await fetchCalcRules("count_vision");
  return result;
}

/**
 * Count what is visible in a photo via the count-vision edge
 * function (Gemini). Returns the honest verdict; throws only on
 * network/transport problems.
 */
export async function countPhoto(
  imageDataUrl: string,
  itemHint: string,
): Promise<CountVisionResult> {
  const { error, data } = await supabase.functions.invoke("count-vision", {
    body: { imageDataUrl, itemHint },
  });
  if (error) throw error;
  if (data?.error) throw new Error(String(data.error));
  if (!data?.result) {
    throw new Error("The counting service returned no answer.");
  }
  return data.result as CountVisionResult;
}

/** Admin: paged count requests, newest first. */
export async function fetchCountVisionLog(page = 0, pageSize = 50) {
  const safePage = Math.max(0, Math.floor(page));
  const safeSize = Math.max(1, Math.min(100, Math.floor(pageSize)));
  const { data, count, error } = await supabase
    .from("count_vision_log")
    .select("*", { count: "exact" })
    .order("requested_at", { ascending: false })
    .range(safePage * safeSize, safePage * safeSize + safeSize - 1);
  return {
    data: (data ?? []) as CountVisionLogRow[],
    count: count ?? 0,
    error,
  };
}
