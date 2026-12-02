/**
 * US residential assemblies, built the way an American contractor bids them.
 *
 * The rest of the site is organised around masonry-first methods: screeding,
 * POP ceilings, sandcrete blockwork. That is honest for Nigeria and the UK, and
 * it is the wrong vocabulary and the wrong assemblies for a US wood-frame house,
 * where the wall is studs and drywall and the roof is asphalt shingles.
 *
 * This module is the arithmetic those methods need, and nothing else. It does
 * not carry prices: a rate is the estimator's, and the market data that would
 * fill it in is proposed separately for review. What it carries is the count of
 * material a US schedule asks for, from coverage rates that are stated, named
 * and overridable:
 *
 *   studs        = ceil(length_in / spacing_in) + 1, plus corners and openings
 *   plates       = 3 x length (sole plate plus a double top plate)
 *   sheets       = ceil(area x (1 + waste) / 32)     4 ft x 8 ft = 32 sqft
 *   tape         = area x 0.37 ft per sqft           3 coats, 16 in o.c.
 *   compound     = area x 0.01 gal per sqft          3 coats
 *   screws       = sheets x 32                       32 per 4 x 8 sheet
 *   squares      = roof area / 100                   100 sqft = 1 square
 *   bundles      = squares x 3                       three-tab or architectural
 *   underlayment = ceil(squares / 4)                 one 400 sqft roll per 4 squares
 *   roof nails   = squares x 320                     hand-nailed, 4 per shingle
 *
 * Every constant below is a conventional allowance rather than a measured
 * figure, so each one is an input: an estimator with their own coverage passes
 * it and the expression prints the number they used.
 */

const SQFT_PER_SHEET = 32;

/**
 * Ceiling that survives floating point.
 *
 * 3,300 sqft is 33 squares, and 33 x 3 is 99 bundles exactly. Binary floating
 * point makes that 99.00000000000001, and a plain Math.ceil would order a
 * hundredth bundle. The tolerance is far below any real quantity and removes
 * the rounding artefact rather than hiding it.
 */
const ceil = (value: number) => Math.ceil(value - 1e-9);
const SHEET_LENGTH_FT = 8;
const SHEET_WIDTH_FT = 4;

export interface Coverage {
  /** Joint tape, linear feet per square foot of board. */
  tape_ft_per_sqft?: number;
  /** Joint compound, US gallons per square foot of board. */
  compound_gal_per_sqft?: number;
  /** Screws per 4 x 8 sheet. */
  screws_per_sheet?: number;
}

export const DEFAULT_COVERAGE: Required<Coverage> = {
  tape_ft_per_sqft: 0.37,
  compound_gal_per_sqft: 0.01,
  screws_per_sheet: 32,
};

export interface StudWallInput {
  /** Wall length, feet. */
  length_ft: number;
  /** Wall height, feet. */
  height_ft: number;
  /** Stud spacing, inches. 16 is the US default, 24 for advanced framing. */
  spacing_in?: number;
  /** Waste allowance as a fraction, default 0.1. */
  waste?: number;
  /** Extra studs for corners, intersections and cripples around openings. */
  extra_studs?: number;
  /** Board one side only (a partition seen from one room) or both. */
  sides?: 1 | 2;
  coverage?: Coverage;
}

export interface StudWallResult {
  /** Wall area, sqft, one face. */
  face_area_sqft: number;
  studs: number;
  /** Plate material, linear feet. */
  plate_lf: number;
  /** Sheathing or drywall sheets, over the stated sides. */
  sheets: number;
  tape_lf: number;
  compound_gal: number;
  screws: number;
  expression: string;
}

function positive(value: number, label: string): number {
  if (!Number.isFinite(value) || value <= 0) {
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

/**
 * A stud wall, its sheathing or board, and the finishing material that follows.
 *
 * The count is per face, so `sides: 2` doubles the board and its tape,
 * compound and screws while leaving the framing once.
 */
export function studWall(input: StudWallInput): StudWallResult {
  const length = positive(input.length_ft, "Wall length");
  const height = positive(input.height_ft, "Wall height");
  const spacing = positive(input.spacing_in ?? 16, "Stud spacing");
  const waste = fraction(input.waste ?? 0.1, "Waste");
  const extra = input.extra_studs ?? 0;
  if (!Number.isFinite(extra) || extra < 0) {
    throw new Error("Extra studs cannot be negative.");
  }
  const sides = input.sides ?? 1;
  if (sides !== 1 && sides !== 2) {
    throw new Error("A wall has one face or two.");
  }
  const coverage = { ...DEFAULT_COVERAGE, ...(input.coverage ?? {}) };

  const faceArea = length * height;
  const studs = Math.ceil((length * 12) / spacing) + 1 + Math.round(extra);
  const plateLf = length * 3;
  const boardArea = faceArea * sides;
  const sheets = ceil((boardArea * (1 + waste)) / SQFT_PER_SHEET);
  const tapeLf = boardArea * coverage.tape_ft_per_sqft;
  const compoundGal = boardArea * coverage.compound_gal_per_sqft;
  const screws = sheets * coverage.screws_per_sheet;

  return {
    face_area_sqft: faceArea,
    studs,
    plate_lf: plateLf,
    sheets,
    tape_lf: tapeLf,
    compound_gal: compoundGal,
    screws,
    expression:
      `wall ${length} ft x ${height} ft = ${faceArea.toFixed(2)} sqft; ` +
      `studs ceil(${length} x 12 / ${spacing}) + 1${extra ? ` + ${extra}` : ""} = ${studs}; ` +
      `plates 3 x ${length} = ${plateLf.toFixed(2)} lf; ` +
      `board ${boardArea.toFixed(2)} sqft x (1 + ${(waste * 100).toFixed(0)}% waste) / ${SQFT_PER_SHEET} sqft per ${SHEET_WIDTH_FT} x ${SHEET_LENGTH_FT} sheet = ${sheets} sheets; ` +
      `tape ${coverage.tape_ft_per_sqft} lf/sqft = ${tapeLf.toFixed(1)} lf; ` +
      `compound ${coverage.compound_gal_per_sqft} gal/sqft = ${compoundGal.toFixed(2)} gal; ` +
      `screws ${coverage.screws_per_sheet} per sheet = ${screws}`,
  };
}

export interface ShingleRoofInput {
  /** Roof area measured on the slope, sqft. Use the plan area divided by cos(pitch). */
  area_sqft: number;
  /** Waste allowance as a fraction, default 0.1 for hips and valleys. */
  waste?: number;
  /** Bundles per square. Three for three-tab and architectural shingles. */
  bundles_per_square?: number;
  /** Nails per square. 320 is four per shingle. */
  nails_per_square?: number;
  /** Ridge and hip length, feet, for cap shingles. */
  ridge_lf?: number;
}

export interface ShingleRoofResult {
  /** Roof area with waste, sqft. */
  area_with_waste_sqft: number;
  /** Roofing squares, 100 sqft each. */
  squares: number;
  bundles: number;
  /** 400 sqft underlayment rolls. */
  underlayment_rolls: number;
  nails: number;
  /** Ridge cap bundles: 1 bundle covers about 20 lf of ridge. */
  ridge_cap_bundles: number;
  expression: string;
}

export const UNDERLAYMENT_ROLL_SQFT = 400;
export const RIDGE_CAP_LF_PER_BUNDLE = 20;

export function shingleRoof(input: ShingleRoofInput): ShingleRoofResult {
  const area = positive(input.area_sqft, "Roof area");
  const waste = fraction(input.waste ?? 0.1, "Waste");
  const bundlesPerSquare = positive(
    input.bundles_per_square ?? 3,
    "Bundles per square",
  );
  const nailsPerSquare = positive(
    input.nails_per_square ?? 320,
    "Nails per square",
  );
  const ridge = input.ridge_lf ?? 0;
  if (!Number.isFinite(ridge) || ridge < 0) {
    throw new Error("Ridge length cannot be negative.");
  }

  const withWaste = area * (1 + waste);
  const squares = withWaste / 100;
  const bundles = ceil(squares * bundlesPerSquare);
  const rolls = ceil(withWaste / UNDERLAYMENT_ROLL_SQFT);
  const nails = ceil(squares * nailsPerSquare);
  const ridgeBundles = ridge > 0 ? ceil(ridge / RIDGE_CAP_LF_PER_BUNDLE) : 0;

  return {
    area_with_waste_sqft: withWaste,
    squares,
    bundles,
    underlayment_rolls: rolls,
    nails,
    ridge_cap_bundles: ridgeBundles,
    expression:
      `roof ${area} sqft x (1 + ${(waste * 100).toFixed(0)}% waste) = ${withWaste.toFixed(2)} sqft; ` +
      `${withWaste.toFixed(2)} / 100 = ${squares.toFixed(2)} squares; ` +
      `bundles ${squares.toFixed(2)} x ${bundlesPerSquare} = ${bundles}; ` +
      `underlayment ceil(${withWaste.toFixed(2)} / ${UNDERLAYMENT_ROLL_SQFT}) = ${rolls} roll(s); ` +
      `nails ${squares.toFixed(2)} x ${nailsPerSquare} = ${nails}` +
      (ridge > 0
        ? `; ridge cap ceil(${ridge} / ${RIDGE_CAP_LF_PER_BUNDLE}) = ${ridgeBundles} bundle(s)`
        : ""),
  };
}

export interface DrywallInput {
  /** Boarded area, sqft, both faces of a partition if both are boarded. */
  area_sqft: number;
  waste?: number;
  coverage?: Coverage;
}

export interface DrywallResult {
  sheets: number;
  tape_lf: number;
  compound_gal: number;
  screws: number;
  expression: string;
}

/** Board and finish for a ceiling or a wall face already measured. */
export function drywall(input: DrywallInput): DrywallResult {
  const area = positive(input.area_sqft, "Board area");
  const waste = fraction(input.waste ?? 0.1, "Waste");
  const coverage = { ...DEFAULT_COVERAGE, ...(input.coverage ?? {}) };
  const sheets = ceil((area * (1 + waste)) / SQFT_PER_SHEET);
  return {
    sheets,
    tape_lf: area * coverage.tape_ft_per_sqft,
    compound_gal: area * coverage.compound_gal_per_sqft,
    screws: sheets * coverage.screws_per_sheet,
    expression:
      `${area} sqft x (1 + ${(waste * 100).toFixed(0)}% waste) / ${SQFT_PER_SHEET} = ${sheets} sheets; ` +
      `tape ${(area * coverage.tape_ft_per_sqft).toFixed(1)} lf; ` +
      `compound ${(area * coverage.compound_gal_per_sqft).toFixed(2)} gal; ` +
      `screws ${sheets * coverage.screws_per_sheet}`,
  };
}
