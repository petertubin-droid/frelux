import { ceilCount } from "./rounding";
/**
 * Excavation volumes: how much comes out of the ground, how much goes back, and
 * how much is carted away.
 *
 * The quantity that gets priced is not the hole. A trench is dug wider than the
 * concrete it holds so a person can work in it, the spoil bulks up when it is
 * loosened, and only what is not needed for backfill is disposed of. Estimating
 * the hole alone under-orders both the labour and the lorries.
 *
 *   plan area      = L x W
 *   dug width      = W + 2 x working space (one each side)
 *   dug length     = L for a trench run (its ends are in the next run),
 *                    L + 2 x working space for an isolated pit
 *   bank volume    = dug length x dug width x D x number of runs or pits
 *   loose volume   = bank volume x (1 + bulking)
 *   backfill       = bank volume x backfill fraction
 *   disposal       = (bank volume - backfill) x (1 + bulking)
 *
 * Bulking is the increase in volume once soil is disturbed. The factors below
 * are conventional estimating allowances, mid-range of the published spans
 * (sand and gravel 5-10%, common earth 20-25%, clay 25-35%, rock 40-60%), and
 * are inputs rather than constants: a caller who has measured their own soil
 * passes its factor.
 */

export type SoilType = "sand" | "common_earth" | "clay" | "rock";

/** Conventional bulking allowances, as a fraction of bank volume. */
export const BULKING_FACTOR: Record<SoilType, number> = {
  sand: 0.1,
  common_earth: 0.25,
  clay: 0.3,
  rock: 0.5,
};

export const SOIL_LABELS: Record<SoilType, string> = {
  sand: "Sand or gravel",
  common_earth: "Common earth",
  clay: "Clay",
  rock: "Rock (blasted or ripped)",
};

/** Working space per side for a concrete footing, metres. */
export const DEFAULT_WORKING_SPACE_M = 0.3;
/** A tipper load, cubic metres. */
export const DEFAULT_TRUCK_CAPACITY_M3 = 8;

/**
 * A trench is a run of a continuous footing or pipe: working space is needed
 * on both long sides, and its ends run on into the next length. A pit is an
 * isolated base dug on all four sides, so working space goes on the length too.
 */
export type ExcavationShape = "trench" | "pit";

export interface ExcavationInput {
  /** Length of one pit or trench run, metres. */
  length_m: number;
  /** Width of the concrete or pipe it holds, metres. */
  width_m: number;
  /** Depth, metres. */
  depth_m: number;
  /** How many identical runs or pits, default 1. A whole number. */
  count?: number;
  /** Trench run (default) or isolated pit, which takes working space on all four sides. */
  shape?: ExcavationShape;
  /** Working space each side, metres. Default 0.3, pass 0 for a bulk cut. */
  working_space_m?: number;
  soil?: SoilType;
  /** Fraction of the dug volume returned as backfill, 0 to 1. */
  backfill_fraction?: number;
  truck_capacity_m3?: number;
}

export interface ExcavationResult {
  /** Plan area of the concrete or pipe, m2. */
  plan_area_m2: number;
  /** Width actually dug, including working space, m. */
  dug_width_m: number;
  /** Length actually dug: L for a trench, L + 2 x working space for a pit, m. */
  dug_length_m: number;
  /** In-situ volume removed, m3. */
  bank_volume_m3: number;
  /** Volume once loosened, m3. */
  loose_volume_m3: number;
  backfill_volume_m3: number;
  /** Volume leaving site, loose, m3. */
  disposal_volume_m3: number;
  /** Whole tipper loads for the disposal volume. */
  loads: number;
  /** The same volumes in cubic yards, for imperial schedules. */
  bank_volume_yd3: number;
  disposal_volume_yd3: number;
  /** The arithmetic, for the page to print. */
  expression: string;
}

const CUBIC_METRES_TO_CUBIC_YARDS = 1.30795062;

function positive(value: number | undefined, label: string): number {
  if (value === undefined || !Number.isFinite(value) || value <= 0) {
    throw new Error(`${label} must be a positive number.`);
  }
  return value;
}

function fraction(value: number | undefined, label: string): number {
  const v = value ?? 0;
  if (!Number.isFinite(v) || v < 0 || v > 1) {
    throw new Error(`${label} must be between 0 and 1.`);
  }
  return v;
}

export function excavate(input: ExcavationInput): ExcavationResult {
  const length = positive(input.length_m, "Length");
  const width = positive(input.width_m, "Width");
  const depth = positive(input.depth_m, "Depth");
  const count = positive(input.count ?? 1, "Number of runs or pits");
  if (!Number.isInteger(count)) {
    throw new Error("Number of runs or pits must be a whole number.");
  }
  const shape: ExcavationShape = input.shape ?? "trench";
  const workingSpace = input.working_space_m ?? DEFAULT_WORKING_SPACE_M;
  if (!Number.isFinite(workingSpace) || workingSpace < 0) {
    throw new Error("Working space cannot be negative.");
  }
  const soil = input.soil ?? "common_earth";
  const bulking = BULKING_FACTOR[soil];
  const backfillFraction = fraction(
    input.backfill_fraction,
    "Backfill fraction",
  );
  const truck = positive(
    input.truck_capacity_m3 ?? DEFAULT_TRUCK_CAPACITY_M3,
    "Truck capacity",
  );

  const dugWidth = width + workingSpace * 2;
  const dugLength = shape === "pit" ? length + workingSpace * 2 : length;
  const planArea = length * width;
  const bank = dugLength * dugWidth * depth * count;
  const loose = bank * (1 + bulking);
  const backfill = bank * backfillFraction;
  const disposal = (bank - backfill) * (1 + bulking);

  return {
    plan_area_m2: planArea,
    dug_width_m: dugWidth,
    dug_length_m: dugLength,
    bank_volume_m3: bank,
    loose_volume_m3: loose,
    backfill_volume_m3: backfill,
    disposal_volume_m3: disposal,
    loads: ceilCount(disposal / truck),
    bank_volume_yd3: bank * CUBIC_METRES_TO_CUBIC_YARDS,
    disposal_volume_yd3: disposal * CUBIC_METRES_TO_CUBIC_YARDS,
    expression:
      `${shape === "pit" ? dugLength.toFixed(2) : length} x ${dugWidth.toFixed(2)} x ${depth}` +
      (count === 1 ? "" : ` x ${count}`) +
      ` = ${bank.toFixed(2)} m3 bank, x (1 + ${(bulking * 100).toFixed(0)}% bulking) = ${loose.toFixed(2)} m3 loose, ` +
      `disposal ${disposal.toFixed(2)} m3 loose in ${ceilCount(disposal / truck)} load(s)`,
  };
}
