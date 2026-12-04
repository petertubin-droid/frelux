/**
 * FRELUX Standalone Plastering & Rendering Engine
 *
 * Deterministic material takeoff for cement-sand internal plastering,
 * external rendering, backing coats, and waterproofing renders.
 *
 * Fully supports all 32 Frelux markets with local packaging standards,
 * dry volume bulking/shrinkage factors, and trade labor norms.
 */

import { CEMENT_BAG_KG } from "@/config/masonry-units";
import { sandTonnes } from "@/lib/materials/sand-units";
import { getPackagingEvidence } from "./market-packaging-verification";

export type PlasterApplicationType =
  | "internal_plaster"
  | "external_render"
  | "ceiling_plaster"
  | "waterproof_render";

export type PlasterSurfaceRoughness = "smooth" | "medium" | "rough";

export interface PlasteringCalculationInput {
  marketCode: string;
  surfaceAreaM2?: number;
  wallLengthM?: number;
  wallHeightM?: number;
  wallCount?: number;
  applicationType?: PlasterApplicationType;
  thicknessMm?: number;
  coats?: 1 | 2;
  mixRatio?: "1:3" | "1:4" | "1:5" | "1:6";
  surfaceRoughness?: PlasterSurfaceRoughness;
  wastePercent?: number; // default 5%
}

export interface PlasteringCalculationResult {
  marketCode: string;
  totalAreaM2: number;
  applicationType: PlasterApplicationType;
  thicknessMm: number;
  coats: number;
  mixRatio: "1:3" | "1:4" | "1:5" | "1:6";
  wetMortarVolumeM3: number;
  dryMortarVolumeM3: number;
  cementBagWeightKg: number;
  cementWeightKg: number;
  cementBagsRequired: number;
  sandVolumeM3: number;
  sandWeightTonnes: number;
  sandWheelbarrows?: number;
  /** Substrate roughness allowance applied to the wet volume, as a percentage. */
  roughnessAllowancePercent: number;
  /** Waste allowance applied to the dry batch, as entered by the user. */
  wastePercentApplied: number;
  bondingAgentLiters?: number;
  waterLiters: number;
  estimatedLaborHours: {
    plastererHours: number;
    tenderHours: number;
  };
  marketNotes: string;
  packagingEvidence: ReturnType<typeof getPackagingEvidence>;
  /** What could not be sized, and why. Empty when the takeoff is complete. */
  warnings: string[];
}

/**
 * Package mass per market. This is the canonical table in
 * @/config/masonry-units, re-exported so every consumer of the plastering
 * engine reads the same bag. The local copy had drifted: France was 25 kg here
 * against 35 kg in the canonical table, New Zealand 40 against 20, and the US
 * 94 lb bag was rounded to 42.6 kg instead of 42.64 kg, so the same market got
 * different bag counts depending on which calculator was open.
 */
export const CEMENT_BAG_WEIGHT_BY_MARKET: Record<string, number> =
  CEMENT_BAG_KG;

export const PLASTER_MIX_PARTS: Record<
  string,
  { cement: number; sand: number }
> = {
  "1:3": { cement: 1, sand: 3 },
  "1:4": { cement: 1, sand: 4 },
  "1:5": { cement: 1, sand: 5 },
  "1:6": { cement: 1, sand: 6 },
};

export const DEFAULT_THICKNESS_MM: Record<PlasterApplicationType, number> = {
  internal_plaster: 12, // Editable planning default; verify against product and local specification
  external_render: 20, // Editable planning default; verify against product and local specification
  ceiling_plaster: 10, // 10mm ceiling skim
  waterproof_render: 20, // 20mm waterproof sand-cement render
};

export const DEFAULT_MIX_RATIO: Record<
  PlasterApplicationType,
  "1:3" | "1:4" | "1:5" | "1:6"
> = {
  internal_plaster: "1:5",
  external_render: "1:4",
  ceiling_plaster: "1:4",
  waterproof_render: "1:3",
};

/**
 * Markets where a proprietary bonding agent is a standard plastering line.
 *
 * An SBR or acrylic bonding agent is the normal preparation in the UK, Ireland,
 * North America, DACH, Australasia and most of the EU: it is what the merchant
 * sells and what the specification names. In Nigeria and much of Africa it is
 * not: the bond coat is a cement slurry knocked up on site (cement and water,
 * sometimes with a little bonding additive the builder supplies), and a priced
 * litre line for an acrylic bond is a material the plasterer never ordered. The
 * line was being added at 0.15 L/m2 in every market, which is why a Nigerian
 * plastering quote carried a bonding agent it should not have.
 */
const PROPRIETARY_BONDING_AGENT_MARKETS = new Set([
  "GB",
  "IE",
  "US",
  "CA",
  "DE",
  "AT",
  "CH",
  "AU",
  "NZ",
  "FR",
  "NL",
  "BE",
  "ES",
  "IT",
  "PT",
  "SE",
  "NO",
  "DK",
  "FI",
  "PL",
  "SG",
  "AE",
  "SA",
]);

/** True when this market's plastering takeoff should carry a bonding agent. */
export function usesProprietaryBondingAgent(marketCode: string): boolean {
  return PROPRIETARY_BONDING_AGENT_MARKETS.has(
    (marketCode || "").trim().toUpperCase(),
  );
}

export function calculatePlasteringTakeoff(
  input: PlasteringCalculationInput,
): PlasteringCalculationResult {
  const market = (input.marketCode || "UNSPECIFIED").toUpperCase();
  const warnings: string[] = [];
  /**
   * A number read from a form field can arrive as NaN (an empty input parsed as
   * a number). Multiplying by it turned the whole takeoff into NaN bags and NaN
   * water while the result still read like a finished takeoff, so anything not
   * finite is treated as not entered and named.
   */
  const finiteOr = (
    label: string,
    value: number | undefined,
    fallback: number,
  ): number => {
    if (value === undefined) return fallback;
    if (!Number.isFinite(value)) {
      warnings.push(`${label} is not a number (${value}), so it was not used.`);
      return fallback;
    }
    return value;
  };
  const configuredBagWeight = CEMENT_BAG_WEIGHT_BY_MARKET[market];
  // Preserve the legacy calculation output, but never present an unknown-market
  // 50 kg fallback as a verified local package format.
  const cementBagWeightKg = configuredBagWeight ?? 50;
  const packagingEvidence = getPackagingEvidence(
    market,
    "cement",
    configuredBagWeight,
  );
  if (configuredBagWeight === undefined) {
    packagingEvidence.guidance = `No maintained cement pack profile for ${market}; the legacy 50 kg placeholder is used only to preserve a rough quantity output. Confirm actual packaging before use.`;
    packagingEvidence.label =
      "Unverified placeholder · supplier confirmation required";
    packagingEvidence.status = "not_available";
  }

  // Compute surface area
  let areaM2 = 0;
  const surfaceArea = finiteOr("Surface area", input.surfaceAreaM2, 0);
  if (surfaceArea > 0) {
    areaM2 = surfaceArea;
  } else {
    const l = Math.max(0, finiteOr("Wall length", input.wallLengthM, 0));
    const h = Math.max(0, finiteOr("Wall height", input.wallHeightM, 0));
    const count = Math.max(1, finiteOr("Wall count", input.wallCount, 1));
    areaM2 = l * h * count;
  }
  if (!(areaM2 > 0)) {
    // A takeoff of nothing is not a finished takeoff: it used to return zeros
    // for every material without saying that no measurement had been entered.
    warnings.push(
      "No surface area and no wall dimensions were entered, so nothing is sized.",
    );
  }

  const appType: PlasterApplicationType =
    input.applicationType || "internal_plaster";
  const coats = Math.max(
    1,
    finiteOr("Coats", input.coats, appType === "external_render" ? 2 : 1),
  );
  const thicknessMm = Math.max(
    0,
    finiteOr("Thickness", input.thicknessMm, DEFAULT_THICKNESS_MM[appType]),
  );
  if (!(thicknessMm > 0))
    warnings.push("Thickness is zero, so no mortar is sized.");
  const mixRatio = input.mixRatio ?? DEFAULT_MIX_RATIO[appType];
  const wastePercent = Math.max(
    0,
    finiteOr("Waste percent", input.wastePercent, 5),
  );

  // Roughness factor on substrate filling: smooth = 5%, medium = 12%, rough = 20%
  const roughnessAllowance =
    input.surfaceRoughness === "rough"
      ? 0.2
      : input.surfaceRoughness === "medium"
        ? 0.12
        : 0.05;

  // Wet volume = Area * thickness (convert mm to m) * coats
  const thicknessM = thicknessMm / 1000.0;
  // `thicknessMm` is the total applied thickness across the specified coats, so
  // coats must not multiply it again.
  const netWetMortarVolumeM3 = areaM2 * thicknessM;
  const wetMortarVolumeM3 = netWetMortarVolumeM3 * (1 + roughnessAllowance);

  // Dry mortar factor: sand + cement shrink by ~33% when mixed with water.
  // Therefore, dry volume required is 1.33x wet volume.
  const dryMortarFactor = 1.33;
  const dryMortarVolumeM3 =
    wetMortarVolumeM3 * dryMortarFactor * (1 + wastePercent / 100.0);

  // Proportions
  const parts = PLASTER_MIX_PARTS[mixRatio] || PLASTER_MIX_PARTS["1:4"];
  const totalParts = parts.cement + parts.sand;
  const cementVolM3 = dryMortarVolumeM3 * (parts.cement / totalParts);
  const sandVolM3 = dryMortarVolumeM3 * (parts.sand / totalParts);

  // Densities: Cement = 1440 kg/m³, Sand = 1600 kg/m³
  const cementWeightKg = Number((cementVolM3 * 1440.0).toFixed(1));
  const cementBagsRequired = Math.ceil(cementWeightKg / cementBagWeightKg);

  const sandWeightTonnes = sandTonnes(sandVolM3, market);
  const sandWheelbarrows = Math.ceil(sandVolM3 / 0.065); // standard 65L builder wheelbarrow
  // SBR slurry bonding coat at 0.15 L/m2, only where the market buys one. Where
  // it does not, the bond coat is a site-mixed cement slurry and is stated as
  // such rather than priced as a product nobody ordered.
  const bondingAgentUsed = usesProprietaryBondingAgent(market);
  const bondingAgentLiters = bondingAgentUsed
    ? Number((areaM2 * 0.15).toFixed(1))
    : undefined;
  const bondCoatNote = bondingAgentUsed
    ? "A bonding agent is included at 0.15 L/m2 as the preparation coat."
    : "No bonding agent is included: in this market the bond coat is a site-mixed cement slurry, priced with the cement and sand rather than as a separate product.";
  const waterLiters = Math.round(cementWeightKg * 0.55); // W/C ratio 0.55

  // Labor norms (hours per m² of finished plaster)
  // Internal: ~0.35 hr plasterer + 0.25 hr tender per m²
  // External render / 2-coat: ~0.50 hr plasterer + 0.35 hr tender per m²
  const plastererRate = coats > 1 || appType === "external_render" ? 0.5 : 0.35;
  const tenderRate = plastererRate * 0.7;

  const plastererHours = Number((areaM2 * plastererRate).toFixed(1));
  const tenderHours = Number((areaM2 * tenderRate).toFixed(1));

  return {
    marketCode: market,
    totalAreaM2: Number(areaM2.toFixed(2)),
    applicationType: appType,
    thicknessMm,
    coats,
    mixRatio,
    wetMortarVolumeM3: Number(wetMortarVolumeM3.toFixed(3)),
    dryMortarVolumeM3: Number(dryMortarVolumeM3.toFixed(3)),
    cementBagWeightKg,
    cementWeightKg,
    cementBagsRequired,
    sandVolumeM3: Number(sandVolM3.toFixed(2)),
    sandWeightTonnes,
    sandWheelbarrows,
    roughnessAllowancePercent: Number((roughnessAllowance * 100).toFixed(2)),
    wastePercentApplied: wastePercent,
    bondingAgentLiters,
    waterLiters,
    estimatedLaborHours: {
      plastererHours,
      tenderHours,
    },
    marketNotes: `${packagingEvidence.guidance} ${bondCoatNote} Two allowances are applied and are not the same thing: a ${Number(
      (roughnessAllowance * 100).toFixed(2),
    )} percent substrate roughness allowance, which is already inside the wet volume, and a ${wastePercent} percent waste allowance on the dry batch. Dry batch factor 1.33 is an estimate, not a local code requirement.`,
    packagingEvidence,
    warnings,
  };
}
