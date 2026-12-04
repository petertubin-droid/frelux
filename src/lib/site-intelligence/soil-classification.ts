/**
 * Soil classification from site test data, and how it feeds foundation
 * screening.
 *
 * What this module can do: turn results a user actually has (a sieve analysis,
 * Atterberg limits, SPT blow counts, an undrained shear strength) into a soil
 * class and condition using published, deterministic procedures:
 *
 *   - Unified Soil Classification System, ASTM D2487 (group symbol and name)
 *   - AASHTO M 145 group and group index (when enough sieve data is supplied)
 *   - Relative density of granular soil from SPT N60 (Terzaghi & Peck bands)
 *   - Consistency of fine soil from undrained shear strength (BS 5930)
 *   - Swell potential from plasticity index (IS 1498 bands)
 *   - Liquidity index from natural moisture content
 *   - Strength parameters by stated correlation (Stroud 1974 for cu,
 *     Hatanaka & Uchida 1996 / Peck, Hanson & Thornburn for phi)
 *
 * What it cannot do: know what is under a plot from its location. A regional
 * profile describes typical ground for an area and is carried here only as a
 * screening estimate that any site test overrides. Every correlated strength
 * value is labelled as a correlation; nothing here is a verified design value.
 */
import {
  SOIL_BEARING_CAPACITY,
  terzaghiAllowablePressure,
  type SoilType,
} from "@/lib/engineering/foundation-calculator";

// ── Inputs ────────────────────────────────────────────────────────────────

export interface SoilTestInput {
  /** % of the whole sample passing the 0.075 mm (No. 200) sieve. */
  percent_fines?: number | null;
  /** % of the whole sample retained on the 4.75 mm (No. 4) sieve. */
  percent_gravel?: number | null;
  /** % passing 2.0 mm (No. 10). AASHTO granular groups only. */
  percent_passing_2mm?: number | null;
  /** % passing 0.425 mm (No. 40). AASHTO granular groups only. */
  percent_passing_0425mm?: number | null;
  /** Grain sizes (mm) at 10, 30 and 60 % passing, for grading. */
  d10_mm?: number | null;
  d30_mm?: number | null;
  d60_mm?: number | null;
  liquid_limit?: number | null;
  plastic_limit?: number | null;
  /** True when the fines could not be rolled to a plastic limit. */
  non_plastic?: boolean;
  /** Natural moisture content, %. */
  moisture_content?: number | null;
  /** Organic soil (oven-dried LL below 0.75 of the natural LL, or logged as organic). */
  organic?: boolean;
  /** Peat or other highly organic soil, logged in the field. */
  peat?: boolean;
  /** Logged as laterite / lateritic soil. Cannot be inferred from these tests. */
  lateritic?: boolean;
  /** Field SPT blow count N (blows per 300 mm). */
  spt_n?: number | null;
  /** Hammer energy ratio, %. Defaults to 60 (N already equals N60). */
  spt_energy_ratio?: number | null;
  /** Effective vertical stress at the test depth, kPa, for (N1)60. */
  effective_stress_kpa?: number | null;
  /** Measured undrained shear strength, kPa (vane, triaxial, pocket penetrometer). */
  undrained_shear_kpa?: number | null;
  /** Measured bulk unit weight, kN/m3. */
  unit_weight_kn_m3?: number | null;
  /** Depth to groundwater below ground, m. */
  groundwater_depth_m?: number | null;
}

// ── Outputs ───────────────────────────────────────────────────────────────

export type ValueBasis = "measured" | "derived" | "correlation" | "typical";

export interface BasedValue {
  value: number;
  basis: ValueBasis;
  method: string;
}

export interface UscsResult {
  symbol: string;
  name: string;
  /** Present when one more input would settle the group. */
  ambiguous_between?: string[];
}

export interface AashtoResult {
  group: string;
  group_index: number | null;
}

export type DensityState =
  | "very loose"
  | "loose"
  | "medium dense"
  | "dense"
  | "very dense";

export type Consistency =
  | "very soft"
  | "soft"
  | "firm"
  | "stiff"
  | "very stiff"
  | "hard";

export type SwellPotential = "low" | "medium" | "high" | "very high";

export interface SoilClassificationResult {
  uscs: UscsResult | null;
  aashto: AashtoResult | null;
  behaviour: "coarse" | "fine" | "organic" | "unknown";
  plasticity_index: number | null;
  liquidity_index: number | null;
  n60: number | null;
  n1_60: number | null;
  density_state: DensityState | null;
  consistency: Consistency | null;
  swell_potential: SwellPotential | null;
  strength: {
    phi_deg: BasedValue | null;
    cohesion_kpa: BasedValue | null;
    undrained_shear_kpa: BasedValue | null;
    unit_weight_kn_m3: BasedValue | null;
  };
  /** The foundation calculator soil family these results map to, if any. */
  foundation_soil_type: SoilType | null;
  /** Matching Site & Soil Intelligence classification slug. */
  classification_slug: string | null;
  /** Inputs that would sharpen or complete the classification. */
  missing: string[];
  notes: string[];
  errors: string[];
}

// ── Helpers ───────────────────────────────────────────────────────────────

const num = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) ? v : null;
const round = (v: number, dp = 1) => {
  const f = 10 ** dp;
  return Math.round(v * f) / f;
};

/** A-line of the plasticity chart: PI = 0.73 (LL - 20). */
export const aLine = (ll: number) => 0.73 * (ll - 20);

export function validateSoilTests(t: SoilTestInput): string[] {
  const errors: string[] = [];
  const pct = (name: string, v: number | null | undefined) => {
    const n = num(v);
    if (v != null && n == null) errors.push(`${name} must be a number.`);
    if (n != null && (n < 0 || n > 100)) errors.push(`${name} must be between 0 and 100 %.`);
  };
  pct("Fines (passing 0.075 mm)", t.percent_fines);
  pct("Gravel (retained 4.75 mm)", t.percent_gravel);
  pct("Passing 2 mm", t.percent_passing_2mm);
  pct("Passing 0.425 mm", t.percent_passing_0425mm);
  const f = num(t.percent_fines);
  const g = num(t.percent_gravel);
  if (f != null && g != null && f + g > 100.0001) {
    errors.push("Fines plus gravel cannot exceed 100 % of the sample.");
  }
  const p2 = num(t.percent_passing_2mm);
  const p04 = num(t.percent_passing_0425mm);
  if (p2 != null && p04 != null && p04 > p2) errors.push("Passing 0.425 mm cannot exceed passing 2 mm.");
  if (p04 != null && f != null && f > p04) errors.push("Passing 0.075 mm cannot exceed passing 0.425 mm.");
  const d10 = num(t.d10_mm), d30 = num(t.d30_mm), d60 = num(t.d60_mm);
  for (const [n, v] of [["D10", d10], ["D30", d30], ["D60", d60]] as const) {
    if (v != null && v <= 0) errors.push(`${n} must be greater than zero.`);
  }
  if (d10 != null && d30 != null && d30 < d10) errors.push("D30 cannot be smaller than D10.");
  if (d30 != null && d60 != null && d60 < d30) errors.push("D60 cannot be smaller than D30.");
  const ll = num(t.liquid_limit), pl = num(t.plastic_limit);
  if (ll != null && (ll < 0 || ll > 1000)) errors.push("Liquid limit is out of range.");
  if (pl != null && pl < 0) errors.push("Plastic limit cannot be negative.");
  if (ll != null && pl != null && !t.non_plastic && pl > ll) {
    errors.push("Plastic limit cannot exceed the liquid limit.");
  }
  const n = num(t.spt_n);
  if (n != null && (n < 0 || n > 300)) errors.push("SPT N must be between 0 and 300 (record refusal as 50+).");
  const er = num(t.spt_energy_ratio);
  if (er != null && (er < 30 || er > 100)) errors.push("Hammer energy ratio should be between 30 and 100 %.");
  const sv = num(t.effective_stress_kpa);
  if (sv != null && sv <= 0) errors.push("Effective vertical stress must be greater than zero.");
  const cu = num(t.undrained_shear_kpa);
  if (cu != null && (cu <= 0 || cu > 2000)) errors.push("Undrained shear strength must be between 0 and 2000 kPa.");
  const gw = num(t.unit_weight_kn_m3);
  if (gw != null && (gw < 10 || gw > 26)) errors.push("Unit weight should be between 10 and 26 kN/m3.");
  const w = num(t.moisture_content);
  if (w != null && (w < 0 || w > 1500)) errors.push("Moisture content is out of range.");
  return errors;
}

// ── USCS (ASTM D2487) ─────────────────────────────────────────────────────

type FinesType = "M" | "C" | "CM" | null;

function finesType(ll: number | null, pi: number | null, nonPlastic: boolean): FinesType {
  if (nonPlastic) return "M";
  if (ll == null || pi == null) return null;
  const above = pi >= aLine(ll);
  if (pi < 4 || !above) return "M";
  if (pi > 7) return "C";
  return "CM";
}

function grading(
  prefix: "G" | "S",
  d10: number | null,
  d30: number | null,
  d60: number | null,
): { well: boolean | null; cu: number | null; cc: number | null } {
  if (d10 == null || d30 == null || d60 == null) return { well: null, cu: null, cc: null };
  const cu = d60 / d10;
  const cc = (d30 * d30) / (d10 * d60);
  const cuMin = prefix === "G" ? 4 : 6;
  return { well: cu >= cuMin && cc >= 1 && cc <= 3, cu, cc };
}

const COARSE_NAMES: Record<string, string> = {
  GW: "Well-graded gravel", GP: "Poorly graded gravel", GM: "Silty gravel", GC: "Clayey gravel",
  "GC-GM": "Silty, clayey gravel", "GW-GM": "Well-graded gravel with silt", "GW-GC": "Well-graded gravel with clay",
  "GP-GM": "Poorly graded gravel with silt", "GP-GC": "Poorly graded gravel with clay",
  SW: "Well-graded sand", SP: "Poorly graded sand", SM: "Silty sand", SC: "Clayey sand",
  "SC-SM": "Silty, clayey sand", "SW-SM": "Well-graded sand with silt", "SW-SC": "Well-graded sand with clay",
  "SP-SM": "Poorly graded sand with silt", "SP-SC": "Poorly graded sand with clay",
};
const FINE_NAMES: Record<string, string> = {
  CL: "Lean clay", "CL-ML": "Silty clay", ML: "Silt", OL: "Organic clay or silt (low plasticity)",
  CH: "Fat clay", MH: "Elastic silt", OH: "Organic clay or silt (high plasticity)", PT: "Peat",
};

export function classifyUscs(t: SoilTestInput, missing: string[]): UscsResult | null {
  if (t.peat) return { symbol: "PT", name: FINE_NAMES.PT };
  const fines = num(t.percent_fines);
  if (fines == null) {
    missing.push("Percentage passing 0.075 mm (sieve analysis) to classify the soil.");
    return null;
  }
  const ll = num(t.liquid_limit);
  const pl = num(t.plastic_limit);
  const nonPlastic = !!t.non_plastic;
  const pi = nonPlastic ? 0 : ll != null && pl != null ? ll - pl : null;

  if (fines >= 50) {
    if (nonPlastic) return { symbol: "ML", name: FINE_NAMES.ML };
    if (ll == null || pi == null) {
      missing.push("Liquid and plastic limits to place a fine-grained soil on the plasticity chart.");
      return { symbol: "ML/CL/MH/CH", name: "Fine-grained soil (plasticity not tested)", ambiguous_between: ["ML", "CL", "MH", "CH"] };
    }
    const above = pi >= aLine(ll);
    let symbol: string;
    if (ll < 50) {
      if (t.organic) symbol = "OL";
      else if (pi > 7 && above) symbol = "CL";
      else if (pi >= 4 && above) symbol = "CL-ML";
      else symbol = "ML";
    } else {
      symbol = t.organic ? "OH" : above ? "CH" : "MH";
    }
    return { symbol, name: FINE_NAMES[symbol] };
  }

  // Coarse-grained.
  const gravel = num(t.percent_gravel);
  if (gravel == null) {
    missing.push("Percentage retained on 4.75 mm to tell gravel from sand.");
  }
  const sand = gravel == null ? null : 100 - fines - gravel;
  const prefix: "G" | "S" = gravel != null && sand != null && gravel > sand ? "G" : "S";
  const grade = grading(prefix, num(t.d10_mm), num(t.d30_mm), num(t.d60_mm));
  const ft = finesType(ll, pi, nonPlastic);

  const result = (symbol: string, ambiguous?: string[]): UscsResult => ({
    symbol,
    name: COARSE_NAMES[symbol] ?? symbol,
    ...(ambiguous ? { ambiguous_between: ambiguous } : {}),
  });

  if (fines < 5) {
    if (grade.well == null) {
      missing.push("D10, D30 and D60 to decide well or poorly graded.");
      return result(`${prefix}W/${prefix}P`, [`${prefix}W`, `${prefix}P`]);
    }
    return result(`${prefix}${grade.well ? "W" : "P"}`);
  }
  if (fines > 12) {
    if (ft == null) {
      missing.push("Liquid and plastic limits to tell silty from clayey fines.");
      return result(`${prefix}M/${prefix}C`, [`${prefix}M`, `${prefix}C`]);
    }
    return result(ft === "CM" ? `${prefix}C-${prefix}M` : `${prefix}${ft}`);
  }
  // 5–12 % fines: dual symbol.
  const g = grade.well == null ? null : grade.well ? "W" : "P";
  const f = ft == null ? null : ft === "M" ? "M" : "C";
  if (g == null || f == null) {
    if (g == null) missing.push("D10, D30 and D60 to decide well or poorly graded.");
    if (f == null) missing.push("Liquid and plastic limits to tell silty from clayey fines.");
    const gs = g ? [g] : ["W", "P"];
    const fs = f ? [f] : ["M", "C"];
    const options = gs.flatMap((gg) => fs.map((ff) => `${prefix}${gg}-${prefix}${ff}`));
    return result(options.join("/"), options);
  }
  return result(`${prefix}${g}-${prefix}${f}`);
}

// ── AASHTO M 145 ──────────────────────────────────────────────────────────

export function classifyAashto(t: SoilTestInput): AashtoResult | null {
  const f = num(t.percent_fines);
  if (f == null) return null;
  const ll = t.non_plastic ? 0 : num(t.liquid_limit);
  const pl = num(t.plastic_limit);
  const pi = t.non_plastic ? 0 : ll != null && pl != null ? ll - pl : null;
  if (pi == null || ll == null) return null;

  const gi = (fines: number, llv: number, piv: number) =>
    Math.max(0, Math.round((fines - 35) * (0.2 + 0.005 * (llv - 40)) + 0.01 * (fines - 15) * (piv - 10)));
  const partialGi = (fines: number, piv: number) =>
    Math.max(0, Math.round(0.01 * (fines - 15) * (piv - 10)));

  if (f > 35) {
    let group: string;
    if (ll <= 40) group = pi <= 10 ? "A-4" : "A-6";
    else if (pi <= 10) group = "A-5";
    else group = pi <= ll - 30 ? "A-7-5" : "A-7-6";
    return { group, group_index: gi(f, ll, pi) };
  }
  const p2 = num(t.percent_passing_2mm);
  const p04 = num(t.percent_passing_0425mm);
  if (p04 != null) {
    if (p2 != null && p2 <= 50 && p04 <= 30 && f <= 15 && pi <= 6) return { group: "A-1-a", group_index: 0 };
    if (p04 <= 50 && f <= 25 && pi <= 6) return { group: "A-1-b", group_index: 0 };
    if (p04 > 50 && f <= 10 && t.non_plastic) return { group: "A-3", group_index: 0 };
  } else if (f > 25 || pi > 6) {
    // Without the 0.425 mm figure, A-1 and A-3 can only be ruled out, not in.
  } else {
    return null;
  }
  if (ll <= 40) return pi <= 10 ? { group: "A-2-4", group_index: 0 } : { group: "A-2-6", group_index: partialGi(f, pi) };
  return pi <= 10 ? { group: "A-2-5", group_index: 0 } : { group: "A-2-7", group_index: partialGi(f, pi) };
}

// ── Condition and correlations ────────────────────────────────────────────

export function densityFromN60(n: number): DensityState {
  if (n < 4) return "very loose";
  if (n < 10) return "loose";
  if (n < 30) return "medium dense";
  if (n <= 50) return "dense";
  return "very dense";
}

/** BS 5930:1999 consistency terms from undrained shear strength. */
export function consistencyFromCu(cu: number): Consistency {
  if (cu < 20) return "very soft";
  if (cu < 40) return "soft";
  if (cu < 75) return "firm";
  if (cu < 150) return "stiff";
  if (cu < 300) return "very stiff";
  return "hard";
}

/** IS 1498 swell potential bands on plasticity index. */
export function swellFromPi(pi: number): SwellPotential {
  if (pi < 12) return "low";
  if (pi < 23) return "medium";
  if (pi < 32) return "high";
  return "very high";
}

/** Stroud (1974): cu = f1 · N60, f1 falling from about 6.5 at PI 15 to 4.4 at PI 50+. */
export function stroudF1(pi: number | null): number {
  if (pi == null) return 5;
  if (pi <= 15) return 6.5;
  if (pi >= 50) return 4.4;
  return 6.5 - ((pi - 15) / 35) * 2.1;
}

export function phiFromSpt(n60: number, n160: number | null): BasedValue {
  if (n160 != null) {
    return {
      value: round(Math.min(45, Math.sqrt(20 * n160) + 20)),
      basis: "correlation",
      method: "Hatanaka & Uchida (1996), from (N1)60",
    };
  }
  return {
    value: round(Math.min(45, 27.1 + 0.3 * n60 - 0.00054 * n60 * n60)),
    basis: "correlation",
    method: "Peck, Hanson & Thornburn (1974), from N60",
  };
}

function typicalUnitWeight(
  behaviour: SoilClassificationResult["behaviour"],
  density: DensityState | null,
  consistency: Consistency | null,
): number | null {
  if (behaviour === "organic") return 14;
  if (behaviour === "coarse" && density) {
    return { "very loose": 16.5, loose: 17.5, "medium dense": 18.5, dense: 19.5, "very dense": 20.5 }[density];
  }
  if (behaviour === "fine" && consistency) {
    return { "very soft": 15.5, soft: 16.5, firm: 17.5, stiff: 18.5, "very stiff": 19.5, hard: 20.5 }[consistency];
  }
  return null;
}

// ── Main entry ────────────────────────────────────────────────────────────

export function classifySoil(t: SoilTestInput): SoilClassificationResult {
  const missing: string[] = [];
  const notes: string[] = [];
  const errors = validateSoilTests(t);
  const empty: SoilClassificationResult = {
    uscs: null, aashto: null, behaviour: "unknown", plasticity_index: null, liquidity_index: null,
    n60: null, n1_60: null, density_state: null, consistency: null, swell_potential: null,
    strength: { phi_deg: null, cohesion_kpa: null, undrained_shear_kpa: null, unit_weight_kn_m3: null },
    foundation_soil_type: null, classification_slug: null, missing, notes, errors,
  };
  if (errors.length) return empty;

  const uscs = classifyUscs(t, missing);
  const aashto = classifyAashto(t);
  const ll = num(t.liquid_limit);
  const pl = num(t.plastic_limit);
  const pi = t.non_plastic ? 0 : ll != null && pl != null ? round(ll - pl) : null;
  const w = num(t.moisture_content);
  const li = w != null && pl != null && pi != null && pi > 0 ? round((w - pl) / pi, 2) : null;

  const sym = uscs?.symbol ?? "";
  const behaviour: SoilClassificationResult["behaviour"] =
    t.peat || t.organic || sym.startsWith("O") || sym === "PT"
      ? "organic"
      : uscs == null
        ? "unknown"
        : /^[GS]/.test(sym)
          ? "coarse"
          : "fine";

  // SPT corrections.
  const nField = num(t.spt_n);
  const er = num(t.spt_energy_ratio) ?? 60;
  const n60 = nField != null ? round((nField * er) / 60) : null;
  const sv = num(t.effective_stress_kpa);
  const n160 = n60 != null && sv != null ? round(n60 * Math.min(2, Math.sqrt(100 / sv))) : null;
  if (nField != null && num(t.spt_energy_ratio) == null) {
    notes.push("Hammer energy ratio not stated: N was taken as N60.");
  }

  // Condition.
  const granular = behaviour === "coarse";
  const density = granular && n60 != null ? densityFromN60(n160 ?? n60) : null;
  if (granular && n60 == null) missing.push("SPT N to judge how dense the granular soil is.");

  let cu: BasedValue | null = null;
  const cuMeasured = num(t.undrained_shear_kpa);
  if (cuMeasured != null) cu = { value: cuMeasured, basis: "measured", method: "Supplied undrained shear strength" };
  else if (!granular && behaviour !== "unknown" && n60 != null) {
    const f1 = stroudF1(pi);
    cu = { value: round(f1 * n60), basis: "correlation", method: `Stroud (1974), cu ≈ ${round(f1, 2)} × N60` };
  }
  const consistency = !granular && cu ? consistencyFromCu(cu.value) : null;
  if (!granular && behaviour !== "unknown" && !cu) {
    missing.push("Undrained shear strength or SPT N to judge the clay's consistency.");
  }
  if (li != null) {
    if (li > 1) notes.push("Liquidity index above 1: the soil is wetter than its liquid limit and may behave as a slurry when disturbed.");
    else if (li < 0) notes.push("Liquidity index below 0: drier than the plastic limit, typical of stiff or desiccated soil.");
  }

  // Swell is a property of clay fines: plastic fine soils, or coarse soils
  // carrying more than 12 % clayey fines.
  const clayeyCoarse = granular && (num(t.percent_fines) ?? 0) > 12 && /C/.test(sym);
  const swell =
    pi != null && pi > 0 && (behaviour === "fine" || behaviour === "organic" || clayeyCoarse)
      ? swellFromPi(pi)
      : null;
  if (swell === "high" || swell === "very high") {
    notes.push(`${swell[0].toUpperCase()}${swell.slice(1)} swell potential: seasonal shrink and swell can lift or crack shallow foundations.`);
  }

  // Strength parameters.
  let phi: BasedValue | null = null;
  let cohesion: BasedValue | null = null;
  if (granular && n60 != null) {
    phi = phiFromSpt(n60, n160);
    cohesion = { value: 0, basis: "typical", method: "Drained granular soil taken as cohesionless" };
  } else if ((behaviour === "fine" || behaviour === "organic") && cu) {
    phi = { value: 0, basis: "typical", method: "Undrained (short-term) analysis, φu = 0" };
    cohesion = { value: cu.value, basis: cu.basis, method: cu.method };
  }
  const measuredGamma = num(t.unit_weight_kn_m3);
  const typicalGamma = typicalUnitWeight(behaviour, density, consistency);
  const unitWeight: BasedValue | null = measuredGamma != null
    ? { value: measuredGamma, basis: "measured", method: "Supplied bulk unit weight" }
    : typicalGamma != null
      ? { value: typicalGamma, basis: "typical", method: "Typical value for the class and condition; measure it to replace" }
      : null;

  // Map to the foundation calculator and Site & Soil classification.
  let foundationType: SoilType | null = null;
  let slug: string | null = null;
  if (t.lateritic) {
    foundationType = "lateritic";
    slug = "lateritic";
  } else if (t.peat || sym === "PT") {
    foundationType = "soft_clay_swamp";
    slug = "peat";
  } else if (behaviour === "organic") {
    foundationType = "soft_clay_swamp";
    slug = "organic";
  } else if (granular) {
    const fines = num(t.percent_fines) ?? 0;
    slug = sym.startsWith("G") ? "gravel" : "sandy";
    if (fines > 12 && sym.includes("C")) foundationType = "sandy_clay";
    else if (density) {
      // Medium dense is mapped to the conservative family on purpose: the
      // table's dense-sand pressure assumes properly dense ground.
      foundationType = density === "dense" || density === "very dense" ? "dense_sand" : "loose_sand";
      if (density === "medium dense") notes.push("Medium dense ground is screened against the loose-sand family to stay conservative.");
    }
  } else if (behaviour === "fine") {
    slug = sym.startsWith("M") || sym === "ML" ? "silty" : "clay";
    if (consistency) {
      foundationType =
        consistency === "very soft" || consistency === "soft"
          ? "soft_clay_swamp"
          : consistency === "firm"
            ? "firm_clay"
            : "stiff_clay";
    }
  }

  return {
    uscs, aashto, behaviour, plasticity_index: pi, liquidity_index: li,
    n60, n1_60: n160, density_state: density, consistency, swell_potential: swell,
    strength: { phi_deg: phi, cohesion_kpa: cohesion, undrained_shear_kpa: cu, unit_weight_kn_m3: unitWeight },
    foundation_soil_type: foundationType, classification_slug: slug,
    missing: [...new Set(missing)], notes, errors,
  };
}

// ── Regional screening estimate ──────────────────────────────────────────

/** Foundation soil families a regional classification is compatible with. */
export const REGIONAL_SOIL_CANDIDATES: Record<string, SoilType[]> = {
  clay: ["soft_clay_swamp", "firm_clay", "stiff_clay"],
  sandy: ["loose_sand", "dense_sand"],
  silty: ["soft_clay_swamp", "firm_clay", "sandy_clay"],
  lateritic: ["lateritic"],
  gravel: ["loose_sand", "dense_sand"],
  rock: ["rock"],
  organic: ["soft_clay_swamp"],
  peat: ["soft_clay_swamp"],
  waterlogged: ["soft_clay_swamp", "loose_sand"],
  reclaimed: ["soft_clay_swamp", "loose_sand"],
  mixed: [],
};

export interface RegionalSoilEstimate {
  classification_slug: string;
  candidates: SoilType[];
  /** Range of the calculator's assumed allowable pressures over the candidates. */
  table_range_kpa: { min: number; max: number } | null;
  confidence: "regional_screening";
  source: string;
  limitation: string;
}

export function regionalSoilEstimate(
  slug: string | null | undefined,
  sourceReference: string | null | undefined,
): RegionalSoilEstimate | null {
  if (!slug || !(slug in REGIONAL_SOIL_CANDIDATES)) return null;
  const candidates = REGIONAL_SOIL_CANDIDATES[slug];
  const values = candidates.map((c) => SOIL_BEARING_CAPACITY[c]).filter((v) => v > 0);
  return {
    classification_slug: slug,
    candidates,
    table_range_kpa: values.length ? { min: Math.min(...values), max: Math.max(...values) } : null,
    confidence: "regional_screening",
    source: sourceReference ?? "Regional site profile",
    limitation:
      "Typical ground recorded for the area, not a test of this plot. Ground can change within metres; use it to plan the investigation, never to size a foundation.",
  };
}

// ── Combined basis and foundation screening ──────────────────────────────

export type SoilBasisLevel = "report_verified" | "test_derived" | "user_selection" | "regional_screening" | "none";

export interface SoilBasis {
  level: SoilBasisLevel;
  foundation_soil_type: SoilType | null;
  classification_slug: string | null;
  contradictions: string[];
  explanation: string;
}

/**
 * Picks the strongest soil evidence available. A verified report beats site
 * tests, tests beat a user's own selection, and a regional profile is used only
 * when nothing about the plot itself is known.
 */
export function resolveSoilBasis(input: {
  verified_report_soil_type?: SoilType | null;
  tests?: SoilClassificationResult | null;
  user_selection_slug?: string | null;
  regional?: RegionalSoilEstimate | null;
}): SoilBasis {
  const contradictions: string[] = [];
  const tests = input.tests && !input.tests.errors.length && input.tests.classification_slug ? input.tests : null;
  const regional = input.regional ?? null;

  if (tests && regional && regional.classification_slug !== "mixed") {
    const fits =
      regional.classification_slug === tests.classification_slug ||
      (tests.foundation_soil_type != null && regional.candidates.includes(tests.foundation_soil_type));
    if (!fits) {
      contradictions.push(
        `Site tests indicate ${tests.uscs?.name ?? tests.classification_slug} but the regional profile records ${regional.classification_slug} ground. The site tests take precedence; the difference is worth raising with whoever logged the investigation.`,
      );
    }
  }
  if (tests && input.user_selection_slug && input.user_selection_slug !== tests.classification_slug) {
    contradictions.push(
      `The soil selected for the site (${input.user_selection_slug}) differs from what the tests indicate (${tests.classification_slug}).`,
    );
  }

  if (input.verified_report_soil_type) {
    return { level: "report_verified", foundation_soil_type: input.verified_report_soil_type, classification_slug: tests?.classification_slug ?? null, contradictions, explanation: "From a geotechnical report a reviewer verified." };
  }
  if (tests) {
    return { level: "test_derived", foundation_soil_type: tests.foundation_soil_type, classification_slug: tests.classification_slug, contradictions, explanation: "Classified from the site test results entered, using published procedures. Correlated strengths are estimates." };
  }
  if (input.user_selection_slug) {
    const est = regionalSoilEstimate(input.user_selection_slug, null);
    return { level: "user_selection", foundation_soil_type: est && est.candidates.length === 1 ? est.candidates[0] : null, classification_slug: input.user_selection_slug, contradictions, explanation: "The soil type you selected, without test data behind it." };
  }
  if (regional) {
    return { level: "regional_screening", foundation_soil_type: null, classification_slug: regional.classification_slug, contradictions, explanation: "Only a regional profile is available. It cannot pick a foundation soil for this plot." };
  }
  return { level: "none", foundation_soil_type: null, classification_slug: null, contradictions, explanation: "No soil information yet." };
}

export interface FoundationScreeningFlag {
  key: string;
  severity: "info" | "caution" | "critical";
  message: string;
}

export interface FoundationScreening {
  flags: FoundationScreeningFlag[];
  /** Foundation types worth pricing in the scenario comparison. Not a design choice. */
  candidate_foundations: Array<"strip" | "pad" | "raft" | "pile" | "ground_improvement">;
  investigation_priority: "standard" | "elevated" | "essential";
  /** Preliminary Terzaghi check from test-derived strength, when there is one. */
  preliminary_bearing: {
    allowable_kpa: number;
    ultimate_kpa: number;
    width_m: number;
    depth_m: number;
    basis: string;
  } | null;
}

export function screenFoundation(input: {
  basis: SoilBasis;
  tests?: SoilClassificationResult | null;
  regional?: RegionalSoilEstimate | null;
  foundation_depth_m?: number | null;
  footing_width_m?: number | null;
  groundwater_depth_m?: number | null;
}): FoundationScreening {
  const flags: FoundationScreeningFlag[] = [];
  const t = input.tests && !input.tests.errors.length ? input.tests : null;
  const soil = input.basis.foundation_soil_type;
  const depth = num(input.foundation_depth_m) ?? 1;
  const width = num(input.footing_width_m) ?? 1;
  const gw = num(input.groundwater_depth_m);
  let priority: FoundationScreening["investigation_priority"] = "standard";
  const raise = (p: FoundationScreening["investigation_priority"]) => {
    const order = { standard: 0, elevated: 1, essential: 2 };
    if (order[p] > order[priority]) priority = p;
  };
  const candidates = new Set<FoundationScreening["candidate_foundations"][number]>();

  if (input.basis.level === "none" || input.basis.level === "regional_screening") {
    raise("elevated");
    flags.push({ key: "no_site_data", severity: "caution", message: "No test data for this plot yet. A trial pit or borehole with SPT and classification tests is the next step before any foundation is sized." });
  }
  if (input.basis.level === "regional_screening" && input.regional) {
    const r = input.regional;
    flags.push({
      key: "regional_estimate",
      severity: "info",
      message: r.table_range_kpa
        ? `The area is recorded as ${r.classification_slug} ground. For those soil families the calculator's assumed allowable pressures span ${r.table_range_kpa.min} to ${r.table_range_kpa.max} kPa, which is why a site test is needed to choose between them.`
        : `The area is recorded as ${r.classification_slug} ground, which does not narrow the foundation soil family.`,
    });
    if (r.candidates.includes("soft_clay_swamp")) raise("essential");
  }

  switch (soil) {
    case "rock":
      candidates.add("strip").add("pad");
      break;
    case "dense_sand":
    case "stiff_clay":
    case "lateritic":
      candidates.add("strip").add("pad").add("raft");
      break;
    case "firm_clay":
    case "sandy_clay":
      candidates.add("strip").add("pad").add("raft");
      raise("elevated");
      break;
    case "loose_sand":
      candidates.add("raft").add("ground_improvement").add("strip");
      raise("elevated");
      flags.push({ key: "loose_granular", severity: "caution", message: "Loose granular ground settles under load and vibration. Compaction or a raft is commonly compared against wider strips." });
      break;
    case "soft_clay_swamp":
      candidates.add("raft").add("pile").add("ground_improvement");
      raise("essential");
      flags.push({ key: "soft_ground", severity: "critical", message: "Soft or organic ground: low capacity and large long-term settlement. Shallow strip footings are rarely suitable; a site investigation and engineer's design are essential." });
      break;
    default:
      break;
  }

  if (t?.swell_potential === "high" || t?.swell_potential === "very high") {
    raise("essential");
    candidates.add("raft").add("pile");
    flags.push({ key: "expansive", severity: "critical", message: `${t.swell_potential === "very high" ? "Very high" : "High"} swell potential (PI ${t.plasticity_index}). Found below the zone of seasonal moisture change, or use a stiffened raft or piles, and control drainage around the building.` });
  } else if (t?.swell_potential === "medium") {
    raise("elevated");
    flags.push({ key: "expansive_medium", severity: "caution", message: `Medium swell potential (PI ${t.plasticity_index}). Keep founding depth below seasonal drying and avoid trees and leaks near footings.` });
  }
  if (t?.liquidity_index != null && t.liquidity_index > 1) {
    raise("essential");
    flags.push({ key: "sensitive", severity: "critical", message: "Natural moisture is above the liquid limit: the soil can lose most of its strength when disturbed during excavation." });
  }
  if (gw != null) {
    if (gw <= depth) {
      raise("elevated");
      flags.push({ key: "groundwater_above_base", severity: "caution", message: `Groundwater at ${gw} m is at or above the ${depth} m founding level. Allow for dewatering, and expect a reduced bearing capacity in granular soil.` });
    } else if (gw <= depth + width) {
      flags.push({ key: "groundwater_near_base", severity: "info", message: `Groundwater at ${gw} m lies within one footing width of the base, which reduces the capacity of granular soil. The preliminary check below accounts for it.` });
    }
    if (gw <= depth + width && (soil === "loose_sand" || t?.density_state === "very loose")) {
      raise("essential");
      flags.push({ key: "liquefaction", severity: "critical", message: "Loose saturated sand: in a seismic area this combination needs a liquefaction assessment." });
    }
  }

  let preliminary: FoundationScreening["preliminary_bearing"] = null;
  if (t?.strength.phi_deg && t.strength.cohesion_kpa && t.strength.unit_weight_kn_m3) {
    const r = terzaghiAllowablePressure({
      shape: "strip",
      widthM: width,
      depthM: depth,
      phiDeg: t.strength.phi_deg.value,
      cohesionKpa: t.strength.cohesion_kpa.value,
      unitWeightKnM3: t.strength.unit_weight_kn_m3.value,
      waterDepthM: gw,
      factorOfSafety: 3,
    });
    const bases = [t.strength.phi_deg, t.strength.cohesion_kpa, t.strength.unit_weight_kn_m3];
    const weakest = bases.some((b) => b.basis === "correlation") ? "correlated" : bases.some((b) => b.basis === "typical") ? "partly typical" : "measured";
    preliminary = {
      allowable_kpa: round(r.allowable),
      ultimate_kpa: round(r.ultimate),
      width_m: width,
      depth_m: depth,
      basis: `Terzaghi strip footing, factor of safety 3, from ${weakest} strength parameters. Bearing only: settlement is not checked. A preliminary figure to compare with a reviewed report, not a design value.`,
    };
    if (weakest !== "measured") raise("elevated");
  }

  if (!candidates.size) candidates.add("strip").add("pad").add("raft");
  for (const c of input.basis.contradictions) flags.push({ key: "contradiction", severity: "caution", message: c });
  if (input.basis.contradictions.length) raise("elevated");

  return { flags, candidate_foundations: [...candidates], investigation_priority: priority, preliminary_bearing: preliminary };
}
