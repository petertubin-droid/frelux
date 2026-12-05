// =========================================================
// Market material roles - engines price by ROLE, not by name.
//
// Every market maps a role (bonding-agent, waterproofer,
// mold-treatment...) to the material its builders actually use.
// A market without a mapping for a role falls back through its
// market_profiles.inherits_from chain (US -> NG reference) and
// finally to null - a role never priced in a market is reported,
// never guessed.
// =========================================================

import { supabase } from "@/lib/supabase";
import { cachedRead, CACHE_TTL } from "@/lib/data-cache";
import {
  classifyEvidence,
  type EvidenceClass,
} from "@/lib/price-index/resolver";
import {
  shouldUseBundledBook,
  bundledRoleMapping,
  bundledMaterialForSlug,
} from "@/lib/international/bundled-book";
import type { EstimationMaterial, EstimationPrice } from "@/types/estimation";

/** Engine-level material roles. Add a role here + a mapping per market. */
export const MATERIAL_ROLES = [
  "concrete-mix",
  "sand",
  "bonding-agent",
  "joint-filler",
  "waterproofer",
  "waterproofer-clear",
  "dpc",
  "dpm",
  "cementitious-coating",
  "bituminous-membrane",
  "waterproofing-tape",
  "mold-treatment",
  "caulk",
  "interior-paint",
  "interior-paint-premium",
  "exterior-paint",
  "primer",
  // Wall screeding: paint used as the carrier for white cement. Its own role
  // because a 20 L screeding bucket is a different product from interior
  // emulsion, at a very different price.
  "screeding-paint",
  "white-cement",
  // wall-finishing roles
  "joint-tape",
  "bonding-plaster",
  "skim-plaster",
  "gypsum-plaster",
  "fine-filler",
  "mist-coat",
  "sandpaper",
  // Drywall, framing and ceiling roles. One trade, priced per market pack:
  // a 4 ft x 8 ft sheet in the US is the same role as a 2400 x 1200 mm board
  // in the UK, and the role is what the SKU layer asks for.
  "gypsum-board",
  "metal-stud",
  "metal-track",
  "furring-channel",
  "drywall-screw",
  "joint-compound",
  // ICF and EIFS are systems, not single materials: a form block, a pump mix,
  // a mesh and a base coat are each their own product with their own price.
  // Roles exist per family so a US block price can never answer a UK question.
  "icf-form-block",
  "icf-concrete",
  "icf-rebar",
  "eifs-insulation",
  "eifs-adhesive",
  "eifs-basecoat",
  "eifs-mesh",
  "eifs-finish",
  "eifs-primer",
] as const;

export type MaterialRole = (typeof MATERIAL_ROLES)[number];

export interface MarketRoleMapping {
  market: string;
  role: MaterialRole;
  material_slug: string;
  display_name: string;
  unit_label: string;
  notes: string | null;
}

export interface ResolvedMaterialPrice {
  role: MaterialRole;
  /** market whose price book actually supplied the row (may be the fallback) */
  resolved_market: string;
  material: EstimationMaterial;
  price: EstimationPrice;
  /**
   * What kind of number this price is. A role fallback can land on an FX
   * reference or a seeded baseline, and a calculator must not announce that as
   * a verified local price.
   */
  evidence: EvidenceClass;
}

/**
 * One plain sentence per evidence class, for calculator notes. No hedging, no
 * marketing: each says what the figure is and what it is not.
 */
export function evidenceSentence(evidence: EvidenceClass): string {
  switch (evidence) {
    case "supplier_verified":
      return "Verified supplier price.";
    case "supplier_reported":
      return "Reported price, not independently verified.";
    case "macro_reference":
      return "FX reference band, not a supplier quotation.";
    case "baseline":
      return "Seeded baseline with no live source, not a market price.";
  }
}

export async function fetchMarketRoleMappings(
  market: string,
): Promise<MarketRoleMapping[]> {
  const { data, error } = await supabase
    .from("market_material_roles")
    .select("market, role, material_slug, display_name, unit_label, notes")
    .eq("market", market)
    .eq("is_active", true)
    .order("sort_order");

  if (error) return [];
  return (data ?? []) as MarketRoleMapping[];
}

/** Follows market_profiles.inherits_from from `market` toward the NG reference. */
export async function fetchInheritanceChain(market: string): Promise<string[]> {
  // Walked on every role lookup; the profile graph changes rarely.
  return cachedRead(`inheritance:${market}`, CACHE_TTL.catalogue, () =>
    loadInheritanceChain(market),
  );
}

async function loadInheritanceChain(market: string): Promise<string[]> {
  const chain = [market];
  let current = market;
  for (let depth = 0; depth < 5; depth += 1) {
    const { data } = await supabase
      .from("market_profiles")
      .select("inherits_from")
      .eq("country_code", current)
      .maybeSingle();
    const next = data?.inherits_from ?? null;
    if (!next || chain.includes(next)) break;
    chain.push(next);
    current = next;
  }
  return chain;
}

/**
 * Resolve a role to the market's material and its ACTIVE price.
 * Tries the market's own mapping first, then each ancestor in the
 * inheritance chain. Returns null when no mapping/price exists -
 * the caller reports "not priced in this market", never guesses.
 */
export async function resolveMaterialPriceByRole(
  role: MaterialRole,
  market: string,
): Promise<ResolvedMaterialPrice | null> {
  // Every priced calculator asks the same handful of role questions. A short
  // window turns repeat navigations into local reads.
  return cachedRead(`role-price:${market}:${role}`, CACHE_TTL.prices, () =>
    loadMaterialPriceByRole(role, market),
  );
}

async function loadMaterialPriceByRole(
  role: MaterialRole,
  market: string,
): Promise<ResolvedMaterialPrice | null> {
  // Offline path: the bundled static book serves when the project
  // is not connected. Same honesty rules, same market-first order.
  if (shouldUseBundledBook()) {
    // Owner-approved (2026-10-24): resolve the market's OWN bundled data
    // only. No forced NG inheritance offline; unresolved roles return
    // null and the caller reports "not priced in this market".
    const chain = [market];
    for (const candidate of chain) {
      const mapping = await bundledRoleMapping(candidate, role);
      if (!mapping) continue;
      const resolved = await bundledMaterialForSlug(mapping.slug, candidate);
      if (!resolved) continue;
      return {
        role,
        resolved_market: resolved.market,
        material: {
          id: resolved.id,
          name: mapping.name,
          slug: mapping.slug,
          category: "bundled-book",
          description: mapping.notes ?? null,
          unit_id: null,
          pack_size: null,
          pack_unit_id: null,
          supplier: null,
          notes: mapping.notes ?? null,
          effective_date: resolved.price.effective_date,
          is_active: true,
          sort_order: 0,
          created_at: resolved.price.effective_date,
          updated_at: resolved.price.effective_date,
        },
        price: {
          id: `${resolved.slug}:${resolved.market}`,
          price_type: "material",
          ref_id: resolved.id,
          price: resolved.price.price,
          currency: resolved.price.currency,
          market: resolved.market,
          pack_size_id: null,
          effective_date: resolved.price.effective_date,
          price_source: resolved.price.price_source,
          notes: resolved.price.notes,
          scan_confidence:
            (resolved.price.scan_confidence as
              "low" | "medium" | "high" | null) ?? null,
          is_active: true,
          created_at: resolved.price.effective_date,
          updated_at: resolved.price.effective_date,
        },
        evidence: classifyEvidence({
          price_source: resolved.price.price_source ?? null,
          supplier_name: null,
          verification_status: null,
        }),
      };
    }
    return null;
  }
  const chain = await fetchInheritanceChain(market);
  for (const candidate of chain) {
    const { data: mapping } = (await supabase
      .from("market_material_roles")
      .select("material_slug, role, market, display_name, unit_label, notes")
      .eq("market", candidate)
      .eq("role", role)
      .eq("is_active", true)
      .maybeSingle()) as {
      data: (MarketRoleMapping & { market: string }) | null;
    };

    if (!mapping?.material_slug) continue;

    const { data: material } = await supabase
      .from("estimation_materials")
      .select("*")
      .eq("slug", mapping.material_slug)
      .eq("is_active", true)
      .maybeSingle();
    if (!material) continue;

    const { data: price } = await supabase
      .from("estimation_prices")
      .select("*")
      .eq("price_type", "material")
      .eq("ref_id", material.id)
      .eq("market", candidate)
      .eq("is_active", true)
      .order("effective_date", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (!price) continue;

    return {
      role,
      resolved_market: candidate,
      material: material as unknown as EstimationMaterial,
      price: price as EstimationPrice,
      evidence: classifyEvidence(
        price as Parameters<typeof classifyEvidence>[0],
      ),
    };
  }
  return null;
}
