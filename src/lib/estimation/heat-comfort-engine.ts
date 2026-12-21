/**
 * FRELUX Heat Comfort Engine (Future Engine 6)
 *
 * Compares how two finish choices affect indoor heat comfort
 * via admin-configured solar reflectance (albedo) factors.
 *
 * Deterministic math:
 *   absorbed fraction of incident solar energy = 1 − albedo
 *   daily absorbed-energy delta (kWh/day)
 *     = area × irradiance_rule × (albedo_new − albedo_old)
 *     because absorbed = 1 − albedo, so the energy no longer absorbed is the
 *     rise in albedo. A whiter finish therefore reports a positive cooling
 *     benefit, which is what this engine computes and what the fields say.
 *   reduction % = (albedo_new − albedo_old) / (1 − albedo_old) × 100
 *
 * Global Standards:
 * - Supports both SI metric (m²) and Imperial US customary (sq ft) surface area.
 * - Guardrails against extreme albedo values (prevents false division by zero).
 */

import type { EstimationCalcRule } from "@/types/estimation";
import { roundTo, ruleNumber } from "./shared/rule-value";

// ─────────────────────────────────────────────
// Contracts
// ─────────────────────────────────────────────

export interface HeatComfortInput {
  surface_type: "roof" | "wall";
  /** Surface area in square metres */
  area_sqm?: number;
  /** Optional surface area in square feet */
  area_sqft?: number;
  current_category: string;
  proposed_category: string;
  /** Verified albedo factors, keyed `${surface_type}:${category}` */
  factors: Record<string, { solar_reflectance: number }>;
  /** Active calc rules (calculator_type = 'heat_comfort') */
  rules: EstimationCalcRule[];
}

export interface HeatComfortResult {
  ok: boolean;
  surface_type: string | null;
  area_sqm: number | null;
  current_category: string | null;
  proposed_category: string | null;
  current_albedo: number | null;
  proposed_albedo: number | null;
  /** Fraction of incident solar energy absorbed by the current finish */
  current_absorbed_fraction: number | null;
  proposed_absorbed_fraction: number | null;
  /** Surface area in square feet */
  area_sqft: number | null;
  /** kWh/day of solar energy no longer absorbed (positive = cooling benefit) */
  daily_energy_delta_kwh: number | null;
  /** BTU/day of solar energy no longer absorbed (ASHRAE HVAC cooling equivalent) */
  daily_energy_delta_btu: number | null;
  /** Percentage reduction in absorbed solar energy (null when base is 0) */
  reduction_percent: number | null;
  /** Admin threshold: does the reduction count as a meaningful cooling benefit? */
  meaningful_benefit: boolean | null;
  /** Direction of the comfort effect */
  direction: "cooler" | "warmer" | "no_change" | null;
  warnings: string[];
  steps: { label: string; detail: string }[];
}

// ─────────────────────────────────────────────
// Helpers
// ─────────────────────────────────────────────





const MAX_DP = 4;
const SQFT_TO_M2 = 0.09290304;

// ─────────────────────────────────────────────
// Engine
// ─────────────────────────────────────────────

export function calculateHeatComfort(
  input: HeatComfortInput,
): HeatComfortResult {
  const result: HeatComfortResult = {
    ok: false,
    surface_type: null,
    area_sqm: null,
    current_category: null,
    proposed_category: null,
    current_albedo: null,
    proposed_albedo: null,
    current_absorbed_fraction: null,
    proposed_absorbed_fraction: null,
    area_sqft: null,
    daily_energy_delta_kwh: null,
    daily_energy_delta_btu: null,
    reduction_percent: null,
    meaningful_benefit: null,
    direction: null,
    warnings: [],
    steps: [],
  };

  const st = input.surface_type;
  if (st !== "roof" && st !== "wall") {
    result.warnings.push(
      "Surface type must be 'roof' or 'wall': the engine never scores an unknown surface.",
    );
    return result;
  }
  result.surface_type = st;

  let area = Number(input.area_sqm);
  if ((!Number.isFinite(area) || area <= 0) && Number.isFinite(Number(input.area_sqft)) && Number(input.area_sqft) > 0) {
    area = Number(input.area_sqft) * SQFT_TO_M2;
  }

  if (!Number.isFinite(area) || area <= 0) {
    result.warnings.push(
      "Surface area must be a positive number of square metres or square feet.",
    );
    return result;
  }
  result.area_sqm = roundTo(area, 2);
  result.area_sqft = roundTo(area / SQFT_TO_M2, 1);

  const curCat = input.current_category?.trim();
  const propCat = input.proposed_category?.trim();
  if (!curCat || !propCat) {
    result.warnings.push(
      "Both a current and a proposed finish must be selected: the engine never scores a blank choice.",
    );
    return result;
  }
  result.current_category = curCat;
  result.proposed_category = propCat;

  const decimals = Math.min(
    MAX_DP,
    Math.max(0, Math.trunc(ruleNumber(input.rules, "rounding_decimals") ?? 2)),
  );
  // A vertical wall does not receive the horizontal-plane daily irradiation the
  // roof rule carries, so a wall comparison reads its own rule when one is
  // configured. Without it the engine states which figure it used and that the
  // wall benefit shown is therefore an upper bound, rather than quietly
  // applying roof insolation to a wall.
  const horizontalIrradiance = ruleNumber(
    input.rules,
    "solar_irradiance_kwh_per_sqm_day",
  );
  const wallIrradiance = ruleNumber(
    input.rules,
    "wall_solar_irradiance_kwh_per_sqm_day",
  );
  const irradiance =
    st === "wall" && wallIrradiance !== null && wallIrradiance > 0
      ? wallIrradiance
      : horizontalIrradiance;
  const threshold = ruleNumber(input.rules, "meaningful_reduction_threshold");

  if (irradiance === null || irradiance <= 0) {
    result.warnings.push(
      "No valid solar_irradiance_kwh_per_sqm_day rule is configured: the reflectance comparison cannot be converted into energy. FRELUX never invents a climate.",
    );
    return result;
  }

  if (st === "wall" && (wallIrradiance === null || wallIrradiance <= 0)) {
    result.warnings.push(
      `No wall_solar_irradiance_kwh_per_sqm_day rule is configured, so the horizontal-plane figure of ${irradiance} kWh/m²/day is being applied to a vertical wall. A vertical surface receives considerably less solar energy than a roof, so the cooling or warming figure below is an upper bound. Configure the wall figure for the site's wall exposure.`,
    );
  }

  // ── 1. Look up both albedos - configured factors only, never assumed ──
  const curKey = `${st}:${curCat}`;
  const propKey = `${st}:${propCat}`;
  const curFactor = input.factors?.[curKey];
  const propFactor = input.factors?.[propKey];

  if (!curFactor || !Number.isFinite(Number(curFactor.solar_reflectance))) {
    result.warnings.push(
      `No albedo is configured for the current finish '${curCat}' on a ${st}: the engine never assumes a reflectance. Configure the factor in the FRELUX settings first.`,
    );
    return result;
  }
  if (!propFactor || !Number.isFinite(Number(propFactor.solar_reflectance))) {
    result.warnings.push(
      `No albedo is configured for the proposed finish '${propCat}' on a ${st}: the engine never assumes a reflectance. Configure the factor in the FRELUX settings first.`,
    );
    return result;
  }

  const curAlbedo = Number(curFactor.solar_reflectance);
  const propAlbedo = Number(propFactor.solar_reflectance);

  if (curAlbedo < 0 || curAlbedo > 1 || propAlbedo < 0 || propAlbedo > 1) {
    result.warnings.push(
      "A configured albedo lies outside the physical range 0–1. Fix the factor in the FRELUX settings: the engine never clamps data to force an answer.",
    );
    return result;
  }

  result.current_albedo = curAlbedo;
  result.proposed_albedo = propAlbedo;

  // ── 2. Absorbed fractions - the honest physics-lite ──
  const curAbsorbed = roundTo(1 - curAlbedo, decimals);
  const propAbsorbed = roundTo(1 - propAlbedo, decimals);
  result.current_absorbed_fraction = curAbsorbed;
  result.proposed_absorbed_fraction = propAbsorbed;

  result.steps.push({
    label: "Absorbed fraction",
    detail: `Current '${curCat}' absorbs ${curAbsorbed} of incident solar energy (albedo ${curAlbedo}); proposed '${propCat}' absorbs ${propAbsorbed} (albedo ${propAlbedo}). Both from configured factors, never assumed.`,
  });

  // ── 3. Daily energy delta - from the configured irradiance rule ──
  const deltaKwh = roundTo(
    area * irradiance * (propAlbedo - curAlbedo),
    decimals,
  );
  result.daily_energy_delta_kwh = deltaKwh;
  const btuDelta = deltaKwh !== null ? Math.round(deltaKwh * 3412.142) : null;
  result.daily_energy_delta_btu = btuDelta;

  result.steps.push({
    label: "Daily energy delta",
    detail: `${result.area_sqm} m² (${result.area_sqft} sq ft) × ${irradiance} kWh/m²/day (configured rule) × (${propAlbedo} − ${curAlbedo}) = ${deltaKwh} kWh/day (${btuDelta} BTU/day). Positive means less solar energy absorbed: a cooling benefit.`,
  });

  // ── 4. Reduction percentage - use unrounded base to prevent premature division by zero ──
  const rawCurAbsorbed = 1 - curAlbedo;
  const rawPropAbsorbed = 1 - propAlbedo;
  if (rawCurAbsorbed > 1e-6) {
    const pct = roundTo(
      ((rawPropAbsorbed - rawCurAbsorbed) / rawCurAbsorbed) * -100,
      decimals,
    );
    result.reduction_percent = pct;
  } else {
    result.warnings.push(
      "The current finish already reflects all incident solar energy (albedo 1), so no percentage reduction is computable: the delta alone is reported.",
    );
  }

  // ── 5. Direction and the meaningfulness threshold ──
  // The label follows the figure that is actually printed. A fixed 0.005 albedo
  // deadband used to label a change "no change" while the same result still
  // reported a non-zero daily delta, so the sentence and the number disagreed.
  if (deltaKwh === 0) {
    result.direction = "no_change";
    if (propAlbedo !== curAlbedo) {
      result.warnings.push(
        `The albedo changes by ${Math.abs(propAlbedo - curAlbedo)}, which at ${decimals} decimal place(s) rounds the daily energy delta to 0 kWh/day, so the comparison is reported as no change at the displayed precision.`,
      );
    }
  } else {
    result.direction = deltaKwh > 0 ? "cooler" : "warmer";
  }

  if (propAlbedo < curAlbedo) {
    result.warnings.push(
      `The proposed finish '${propCat}' has a LOWER albedo than the current one: it absorbs more heat, making the space warmer, not cooler. Reported honestly, never spun as a benefit.`,
    );
  }

  if (
    threshold !== null &&
    threshold >= 0 &&
    rawCurAbsorbed > 1e-6 &&
    result.reduction_percent !== null
  ) {
    const frac = result.reduction_percent / 100;
    result.meaningful_benefit = frac >= threshold;
    result.steps.push({
      label: "Meaningful benefit",
      // A negative "reduction" read as a double negative, so a darker finish
      // is stated as the increase it is.
      detail:
        result.reduction_percent < 0
          ? `Absorbed energy rises ${Math.abs(result.reduction_percent)}%, so there is no reduction to compare with the FRELUX threshold of ${threshold * 100}%: no cooling benefit. The threshold is the reporting call, not the engine's.`
          : `Absorbed-energy reduction ${result.reduction_percent}% vs FRELUX threshold of ${threshold * 100}%: ${
              result.meaningful_benefit
                ? "a meaningful cooling benefit."
                : "below the configured threshold for a meaningful benefit."
            } The threshold is the reporting call, not the engine's.`,
    });
  }

  result.ok = true;
  return result;
}
