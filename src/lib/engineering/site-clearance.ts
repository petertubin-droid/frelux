import { ceilCount } from "./rounding";
/**
 * Site clearance: what has to come off the site before anything is set out.
 *
 * Clearing is priced on area, but the money is in the spoil: the vegetation and
 * the topsoil have to be stripped, and the stripped soil bulks up when it is
 * loosened. Two figures are reported, the cleared area and the volume that
 * leaves site, because one is a labour rate and the other is a cart-away rate.
 *
 *   topsoil volume = area x strip depth
 *   loose volume   = topsoil volume x (1 + bulking)
 *   loads          = ceil(loose volume / truck capacity)
 *   machine days   = area / productivity for the vegetation class
 *
 * Productivities are planning allowances, not measured rates: they assume one
 * machine with an operator working a normal day on unobstructed ground, and a
 * caller with site data passes their own. The classes and the spans they sit in
 * (grass and weeds 1,500-2,500 m2/day, light shrub 800-1,500, medium bush
 * 400-800, trees and stumps 150-350) follow the usual estimating ranges.
 */

export type VegetationClass =
  "grass" | "light_shrub" | "medium_bush" | "heavy_trees";

/** Square metres cleared per machine day, by vegetation class. */
export const VEGETATION_PRODUCTIVITY_M2_PER_DAY: Record<
  VegetationClass,
  number
> = {
  grass: 2000,
  light_shrub: 1200,
  medium_bush: 700,
  heavy_trees: 300,
};

export const VEGETATION_LABELS: Record<VegetationClass, string> = {
  grass: "Grass and weeds",
  light_shrub: "Light shrub",
  medium_bush: "Medium bush",
  heavy_trees: "Trees and stumps",
};

/** Topsoil strip depth, metres. 150 mm is the usual strip before setting out. */
export const DEFAULT_STRIP_DEPTH_M = 0.15;
/** Topsoil bulks more than subsoil because it is loose and organic. */
export const TOPSOIL_BULKING = 0.3;
export const DEFAULT_TRUCK_CAPACITY_M3 = 8;

export interface SiteClearanceInput {
  /** Area to clear, square metres. */
  area_m2: number;
  vegetation?: VegetationClass;
  /** Depth of topsoil stripped, metres. Pass 0 to clear without stripping. */
  strip_depth_m?: number;
  /** Override the class productivity, m2 per machine day. */
  productivity_m2_per_day?: number;
  truck_capacity_m3?: number;
}

export interface SiteClearanceResult {
  area_m2: number;
  /** Area in square feet, for imperial schedules. */
  area_ft2: number;
  topsoil_volume_m3: number;
  /** Topsoil once loosened, m3. */
  loose_volume_m3: number;
  /** Whole tipper loads. */
  loads: number;
  /** Machine days for the clearing itself, to one decimal. */
  machine_days: number;
  expression: string;
}

const M2_TO_FT2 = 10.7639104;

function positive(value: number | undefined, label: string): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return value;
}

export function clearSite(input: SiteClearanceInput): SiteClearanceResult {
  const area = positive(input.area_m2, "Area");
  const vegetation = input.vegetation ?? "light_shrub";
  const stripDepth = input.strip_depth_m ?? DEFAULT_STRIP_DEPTH_M;
  if (!Number.isFinite(stripDepth) || stripDepth < 0) {
    throw new Error("Strip depth cannot be negative.");
  }
  const productivity = positive(
    input.productivity_m2_per_day ??
      VEGETATION_PRODUCTIVITY_M2_PER_DAY[vegetation],
    "Productivity",
  );
  const truck = positive(
    input.truck_capacity_m3 ?? DEFAULT_TRUCK_CAPACITY_M3,
    "Truck capacity",
  );

  const topsoil = area * stripDepth;
  const loose = topsoil * (1 + TOPSOIL_BULKING);

  return {
    area_m2: area,
    area_ft2: area * M2_TO_FT2,
    topsoil_volume_m3: topsoil,
    loose_volume_m3: loose,
    loads: ceilCount(loose / truck),
    machine_days: Math.round((area / productivity) * 10) / 10,
    expression:
      `strip ${area} m2 x ${stripDepth} m = ${topsoil.toFixed(2)} m3 topsoil, ` +
      `x (1 + ${(TOPSOIL_BULKING * 100).toFixed(0)}% bulking) = ${loose.toFixed(2)} m3 loose, ` +
      `${ceilCount(loose / truck)} load(s); clearing ${area} m2 / ${productivity} m2 per day = ` +
      `${(area / productivity).toFixed(1)} machine day(s)`,
  };
}
