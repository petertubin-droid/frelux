/**
 * Joinery, glass and metalwork quantities.
 *
 * Kitchen runs, wardrobes, balustrades, burglary proof, security doors and
 * aluminium windows are fabricated to order, so no market price book can carry
 * a rate for them. This engine therefore returns what a fabricator quotes
 * against: counts, runs, areas and the bar and post lengths behind them. The
 * user's own rate turns those quantities into money, and with no rate the line
 * stays a quantity rather than an invented figure.
 *
 * Every rule here is a module size, not an engineering decision: cabinets are
 * counted at the 600 mm module the trade uses, balustrade posts at the 1.8 m
 * maximum spacing, burglary bars at 100 mm centres and 300 mm horizontals.
 * Nothing sizes a member for load, and the page says so.
 */
import {
  planFabrication,
  type FabricationOptions,
  type FabricationPlan,
} from "./joinery-fabrication";

/** A repeated opening: width, height and how many of them. */
export interface OpeningRun {
  widthM: number;
  heightM: number;
  count: number;
}

/** What the fabricator charges, per unit of the quantity shown beside it. */
export interface JoineryRates {
  baseCabinet?: number;
  wallUnit?: number;
  worktopPerM?: number;
  wardrobeDoor?: number;
  railingPerM?: number;
  burglaryPerM2?: number;
  securityDoor?: number;
  aluminiumWindowPerM2?: number;
}

export interface JoineryInput {
  kitchenBaseRunM?: number;
  kitchenWallUnitCount?: number;
  worktopRunM?: number;
  wardrobeRunM?: number;
  wardrobeHeightM?: number;
  railingRunM?: number;
  railingHeightM?: number;
  burglaryOpenings?: OpeningRun[];
  securityDoorCount?: number;
  aluminiumWindowOpenings?: OpeningRun[];
  rates?: JoineryRates;
  /** Steel and board options for the cutting plan; omit for counts only. */
  fabrication?: FabricationOptions;
}

export interface JoineryLine {
  key: string;
  label: string;
  quantity: number;
  unit: string;
  detail: string;
  /** Null when the visitor has not entered a rate for this line. */
  amount: number | null;
}

export interface JoineryResult {
  lines: JoineryLine[];
  /** Sum of the priced lines, null when nothing is priced. */
  total: number | null;
  pricedLines: number;
  unpricedLines: number;
  assumptions: string[];
  /** Stock lengths, steel weight, sheets and code checks, when requested. */
  fabrication: FabricationPlan | null;
}

export const BASE_CABINET_MODULE_M = 0.6;
export const WARDROBE_DOOR_MODULE_M = 0.6;
export const WARDROBE_BAY_M = 1.2;
export const RAILING_POST_SPACING_M = 1.8;
export const RAILING_BAR_SPACING_M = 0.11;
export const BURGLARY_VERTICAL_SPACING_M = 0.1;
export const BURGLARY_HORIZONTAL_SPACING_M = 0.3;

/**
 * Whole counts that survive floating point. 2.1 / 0.3 is 7.000000000000001 in
 * binary, so a plain ceil gave a 2.1 m opening an eighth horizontal bar, and
 * 3.3 / 0.11 is 29.999999999999996, so a plain floor dropped a baluster. The
 * tolerance is far below any real measurement.
 */
const ceilCount = (value: number) => Math.ceil(value - 1e-9);
const floorCount = (value: number) => Math.floor(value + 1e-9);

const round = (value: number, places = 2) => {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
};

function positive(value: number | undefined, label: string): number {
  if (value === undefined || Number.isNaN(value)) return 0;
  if (!Number.isFinite(value) || value < 0) {
    throw new Error(`${label} cannot be negative or invalid.`);
  }
  return value;
}

function openingTotals(openings: OpeningRun[] | undefined) {
  let count = 0;
  let area = 0;
  let verticalBars = 0;
  let horizontalBars = 0;
  let barLength = 0;
  for (const opening of openings ?? []) {
    const width = positive(opening.widthM, "Opening width");
    const height = positive(opening.heightM, "Opening height");
    const repeats = Math.floor(positive(opening.count, "Opening count"));
    if (width === 0 || height === 0 || repeats === 0) continue;
    const vertical = ceilCount(width / BURGLARY_VERTICAL_SPACING_M) + 1;
    const horizontal = ceilCount(height / BURGLARY_HORIZONTAL_SPACING_M) + 1;
    count += repeats;
    area += width * height * repeats;
    verticalBars += vertical * repeats;
    horizontalBars += horizontal * repeats;
    barLength += (vertical * height + horizontal * width) * repeats;
  }
  return { count, area, verticalBars, horizontalBars, barLength };
}

/**
 * Turn the measured runs and openings into fabricator quantities.
 *
 * Throws on a negative figure so a mistyped minus cannot quietly reduce a
 * quote; a zero run simply produces no line.
 */
export function calculateJoineryMetalwork(input: JoineryInput): JoineryResult {
  const baseRun = positive(input.kitchenBaseRunM, "Kitchen base run");
  const wallUnits = Math.floor(
    positive(input.kitchenWallUnitCount, "Wall units"),
  );
  const worktopRun = positive(input.worktopRunM, "Worktop run") || baseRun;
  const wardrobeRun = positive(input.wardrobeRunM, "Wardrobe run");
  const wardrobeHeight = positive(input.wardrobeHeightM, "Wardrobe height");
  const railingRun = positive(input.railingRunM, "Railing run");
  const railingHeight = positive(input.railingHeightM, "Railing height");
  const securityDoors = Math.floor(
    positive(input.securityDoorCount, "Security doors"),
  );
  const burglary = openingTotals(input.burglaryOpenings);
  const windows = openingTotals(input.aluminiumWindowOpenings);
  const rates = input.rates ?? {};

  const lines: JoineryLine[] = [];
  const push = (
    key: string,
    label: string,
    quantity: number,
    unit: string,
    detail: string,
    rate: number | undefined,
  ) => {
    if (quantity <= 0) return;
    const amount =
      rate !== undefined && Number.isFinite(rate) && rate > 0
        ? round(quantity * rate)
        : null;
    lines.push({ key, label, quantity: round(quantity), unit, detail, amount });
  };

  // Kitchen. One cabinet per 600 mm module, and the worktop follows the run.
  const baseCabinets =
    baseRun > 0 ? ceilCount(baseRun / BASE_CABINET_MODULE_M) : 0;
  push(
    "base-cabinets",
    "Base cabinets",
    baseCabinets,
    "units",
    "One per 600 mm module of base run",
    rates.baseCabinet,
  );
  push(
    "wall-units",
    "Wall units",
    wallUnits,
    "units",
    "Counted as entered",
    rates.wallUnit,
  );
  push(
    "worktop",
    "Worktop",
    worktopRun,
    "m",
    "Worktop run, defaulting to the base run",
    rates.worktopPerM,
  );
  push(
    "plinth",
    "Plinth",
    baseRun,
    "m",
    "Plinth runs the full base run",
    undefined,
  );
  push(
    "end-panels",
    "End panels",
    baseRun > 0 ? 2 : 0,
    "units",
    "One finished panel at each exposed end",
    undefined,
  );

  // Wardrobes. Doors at the 600 mm module, one bay per 1.2 m.
  const wardrobeDoors =
    wardrobeRun > 0 ? ceilCount(wardrobeRun / WARDROBE_DOOR_MODULE_M) : 0;
  const wardrobeBays =
    wardrobeRun > 0 ? ceilCount(wardrobeRun / WARDROBE_BAY_M) : 0;
  push(
    "wardrobe-doors",
    "Wardrobe doors",
    wardrobeDoors,
    "units",
    "One per 600 mm module of run",
    rates.wardrobeDoor,
  );
  push(
    "wardrobe-bays",
    "Wardrobe bays",
    wardrobeBays,
    "bays",
    "One bay per 1.2 m of run",
    undefined,
  );
  push(
    "wardrobe-rail",
    "Hanging rails",
    wardrobeRun,
    "m",
    "Full run of rail, one per bay",
    undefined,
  );
  push(
    "wardrobe-boards",
    "Carcass board",
    wardrobeRun * wardrobeHeight * 2,
    "m²",
    "Two faces of the run at the height entered",
    undefined,
  );

  // Balustrade. Posts at the 1.8 m maximum spacing, bars at 110 mm.
  const posts =
    railingRun > 0 ? ceilCount(railingRun / RAILING_POST_SPACING_M) + 1 : 0;
  const railingBars =
    railingRun > 0 ? floorCount(railingRun / RAILING_BAR_SPACING_M) : 0;
  push(
    "railing-posts",
    "Railing posts",
    posts,
    "units",
    "One every 1.8 m plus one at the end",
    undefined,
  );
  push(
    "railing-run",
    "Railing",
    railingRun,
    "m",
    "Run as measured",
    rates.railingPerM,
  );
  push(
    "railing-bars",
    "Infill bars",
    railingBars,
    "units",
    "Bars at 110 mm centres, the balustrade gap limit",
    undefined,
  );
  push(
    "railing-bar-length",
    "Infill bar length",
    railingBars * railingHeight,
    "m",
    "Bars at the height entered",
    undefined,
  );
  push(
    "railing-top-rail",
    "Top rail",
    railingRun,
    "m",
    "Top rail runs the full length",
    undefined,
  );

  // Burglary proof and windows: bars and glazed area from the openings.
  push(
    "burglary-area",
    "Burglary proof",
    burglary.area,
    "m²",
    "Glazed or open area protected",
    rates.burglaryPerM2,
  );
  push(
    "burglary-bars",
    "Burglary bars",
    burglary.barLength,
    "m",
    "Vertical bars at 100 mm and horizontals at 300 mm, per opening",
    undefined,
  );
  push(
    "security-doors",
    "Security doors",
    securityDoors,
    "units",
    "Counted as entered",
    rates.securityDoor,
  );
  push(
    "window-area",
    "Aluminium window area",
    windows.area,
    "m²",
    "Width times height times the count, per opening",
    rates.aluminiumWindowPerM2,
  );
  push(
    "window-count",
    "Aluminium windows",
    windows.count,
    "units",
    "Counted from the openings entered",
    undefined,
  );

  const priced = lines.filter((line) => line.amount !== null);
  const total = priced.length
    ? round(priced.reduce((sum, line) => sum + (line.amount ?? 0), 0))
    : null;

  const assumptions = [
    "Cabinets and wardrobe doors are counted at the 600 mm trade module, so a 3.6 m run is six units.",
    "Balustrade posts are counted at the 1.8 m maximum spacing and infill bars at 110 mm centres.",
    "Burglary bars are counted at 100 mm vertical and 300 mm horizontal centres.",
    "No member is sized for load here: glass thickness, balustrade fixing, bar diameter and door ratings are the fabricator's or engineer's decision.",
  ];

  const fabrication = input.fabrication
    ? planFabrication(
        {
          burglaryOpenings: (input.burglaryOpenings ?? []).map((o) => ({
            widthM: positive(o.widthM, "Opening width"),
            heightM: positive(o.heightM, "Opening height"),
            count: Math.floor(positive(o.count, "Opening count")),
          })),
          burglaryVerticalSpacingM: BURGLARY_VERTICAL_SPACING_M,
          burglaryHorizontalSpacingM: BURGLARY_HORIZONTAL_SPACING_M,
          railingRunM: railingRun,
          railingHeightM: railingHeight,
          railingPosts: posts,
          railingBars,
          baseCabinets,
          wallUnits,
          wardrobeRunM: wardrobeRun,
          wardrobeHeightM: wardrobeHeight,
          wardrobeBays,
          wardrobeDoors,
        },
        input.fabrication,
      )
    : null;

  return {
    fabrication,
    lines,
    total,
    pricedLines: priced.length,
    unpricedLines: lines.length - priced.length,
    assumptions,
  };
}
