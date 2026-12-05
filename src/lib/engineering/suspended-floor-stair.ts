/**
 * Suspended floor slab and staircase takeoff, market by market.
 *
 * A storey above the ground needs a floor to stand on and a stair to reach it.
 * Build-to-Roof used to multiply the wall height by the storey count and stop
 * there, so a duplex was priced without either. This engine sizes both and
 * returns every material they consume: concrete (and, for a site-batched mix,
 * the cement bags, sand and coarse aggregate in it), reinforcement bar by bar
 * diameter with laps and anchorage, binding wire, formwork and props.
 *
 * Nothing here is a typed-in quantity:
 *
 * - The slab is designed by the site's own slab designer (designSlab in
 *   structural-calculator.ts, BS 8110 / ACI / IS 456 by market) over panels cut
 *   from the footprint. Its thickness, bar diameter and spacings drive the
 *   concrete and the steel.
 * - The stair is laid out to the stair rules of the market's building code
 *   (riser, going, 2R + G and pitch limits), then its waist is designed by the
 *   same slab designer as a simply supported inclined slab.
 * - Bag mass, bar stock length, concrete standard and imposed loads are the
 *   market's own; a market with no configured stair code gets the strictest
 *   envelope of the codes that are configured, and says so.
 *
 * It is a preliminary takeoff for costing. The beam grid it assumes under the
 * slab, and the slab and stair it designs, must be replaced by a structural
 * engineer's design before anything is built or ordered.
 */

import {
  designSlab,
  getConcreteStandardForMarket,
  resolveConcreteGrade,
  type SlabDesignResult,
} from "@/lib/engineering/structural-calculator";
import { resolveCementBag } from "@/config/cement-bag";
import { resolveRebarStockLength } from "@/config/steel-stock";
import { rebarMassPerM } from "@/lib/estimation/shared/rebar-mass";

// ── Stair codes ──────────────────────────────────────────────────────────

export interface StairCodeRules {
  /** Short code name printed with the layout. */
  code: string;
  /** Markets the rules are configured for; empty for the fallback envelope. */
  markets: string[];
  maxRiserMm: number;
  minRiserMm: number;
  minGoingMm: number;
  maxGoingMm: number;
  /** 2R + G comfort range, when the code sets one. */
  stepRuleMm: { min: number; max: number } | null;
  /** Maximum pitch in degrees, when the code sets one. */
  maxPitchDeg: number | null;
  /** Minimum clear width for a stair serving one dwelling, mm. */
  minWidthMm: number;
  /** Where the rule comes from. */
  reference: string;
  /** True when the market has its own configured code. */
  isMarketSpecific: boolean;
}

const UK_STYLE_MARKETS = [
  "GB",
  "IE",
  "NG",
  "GH",
  "KE",
  "UG",
  "TZ",
  "RW",
  "ZM",
  "ZW",
  "MW",
  "BW",
  "SL",
  "LR",
  "GM",
  "CM",
  "MY",
  "SG",
  "HK",
  "MT",
  "CY",
  "JM",
  "TT",
  "BB",
];

const STAIR_CODES: StairCodeRules[] = [
  {
    code: "BS / Approved Document K (private stair)",
    markets: UK_STYLE_MARKETS,
    maxRiserMm: 220,
    minRiserMm: 150,
    minGoingMm: 220,
    maxGoingMm: 300,
    stepRuleMm: { min: 550, max: 700 },
    maxPitchDeg: 42,
    minWidthMm: 900,
    reference:
      "Approved Document K, Table 1.1 (private stair: rise 150 to 220 mm, going 220 to 300 mm, 2R + G 550 to 700 mm, pitch at most 42°), followed where BS practice is adopted. The 900 mm width is common practice; Part K sets no minimum for a private stair.",
    isMarketSpecific: true,
  },
  {
    code: "IRC R311.7 (dwelling stair)",
    markets: ["US"],
    maxRiserMm: 196,
    minRiserMm: 100,
    minGoingMm: 254,
    maxGoingMm: 355,
    stepRuleMm: null,
    maxPitchDeg: null,
    minWidthMm: 914,
    reference:
      "International Residential Code R311.7: riser at most 7¾ in (196 mm), tread at least 10 in (254 mm), width at least 36 in (914 mm).",
    isMarketSpecific: true,
  },
  {
    code: "NCC Volume Two (Class 1 stair)",
    markets: ["AU"],
    maxRiserMm: 190,
    minRiserMm: 115,
    minGoingMm: 240,
    maxGoingMm: 355,
    stepRuleMm: { min: 550, max: 700 },
    maxPitchDeg: null,
    minWidthMm: 900,
    reference:
      "National Construction Code Volume Two, riser and going table: riser 115 to 190 mm, going 240 to 355 mm, 2R + G 550 to 700 mm. The 900 mm width is common practice.",
    isMarketSpecific: true,
  },
  {
    code: "DIN 18065 (building with up to two dwellings)",
    markets: ["DE", "AT"],
    maxRiserMm: 200,
    minRiserMm: 140,
    minGoingMm: 230,
    maxGoingMm: 370,
    stepRuleMm: { min: 590, max: 650 },
    maxPitchDeg: null,
    minWidthMm: 800,
    reference:
      "DIN 18065, Table 1, buildings with no more than two dwellings: riser 140 to 200 mm, going 230 to 370 mm, usable width 800 mm; step rule 2R + G 590 to 650 mm.",
    isMarketSpecific: true,
  },
];

/**
 * The stair rules for a market. A market without a configured code gets the
 * strictest envelope of the codes above, so a layout that satisfies it also
 * satisfies every configured one, and the result says the local code governs.
 */
export function stairRulesForMarket(marketCode: string): StairCodeRules {
  const code = (marketCode || "").trim().toUpperCase();
  const match = STAIR_CODES.find((rules) => rules.markets.includes(code));
  if (match) return match;
  return {
    code: "Strictest common envelope (no local stair code configured)",
    markets: [],
    maxRiserMm: Math.min(...STAIR_CODES.map((r) => r.maxRiserMm)),
    minRiserMm: Math.max(...STAIR_CODES.map((r) => r.minRiserMm)),
    minGoingMm: Math.max(...STAIR_CODES.map((r) => r.minGoingMm)),
    maxGoingMm: Math.min(...STAIR_CODES.map((r) => r.maxGoingMm)),
    stepRuleMm: { min: 590, max: 650 },
    maxPitchDeg: 42,
    minWidthMm: Math.max(...STAIR_CODES.map((r) => r.minWidthMm)),
    reference: `No stair code is configured for ${code || "this market"}. The layout meets the strictest limits of the configured codes (${STAIR_CODES.map((r) => r.code).join("; ")}); confirm it against the local building code.`,
    isMarketSpecific: false,
  };
}

// ── Loads ────────────────────────────────────────────────────────────────

interface MarketLoads {
  floorImposedKpa: number;
  stairImposedKpa: number;
  partitionKpa: number;
  reference: string;
}

/** Residential imposed loads by the market's loading code. */
export function residentialLoadsForMarket(marketCode: string): MarketLoads {
  const code = (marketCode || "").trim().toUpperCase();
  if (code === "US" || code === "CA") {
    return {
      floorImposedKpa: 1.92,
      stairImposedKpa: 1.92,
      partitionKpa: 0.72,
      reference:
        "ASCE 7 Table 4.3-1: dwelling floors and stairs 40 psf (1.92 kN/m²); 15 psf (0.72 kN/m²) partition allowance",
    };
  }
  if (code === "IN") {
    return {
      floorImposedKpa: 2.0,
      stairImposedKpa: 3.0,
      partitionKpa: 1.0,
      reference:
        "IS 875 (Part 2) Table 1: dwelling floors 2.0 kN/m², stairs 3.0 kN/m²; 1.0 kN/m² partition allowance",
    };
  }
  return {
    floorImposedKpa: 1.5,
    stairImposedKpa: 1.5,
    partitionKpa: 1.0,
    reference:
      "EN 1991-1-1 / BS 6399-1 domestic floors and stairs 1.5 kN/m²; 1.0 kN/m² partition allowance",
  };
}

// ── Concrete mix ─────────────────────────────────────────────────────────

/** Dry-to-wet volume ratio, the same factor every engine on the site uses. */
const DRY_WET_RATIO = 1.54;
const CEMENT_BULK_DENSITY_KG_M3 = 1440;

export interface ConcreteSpec {
  gradeId: string;
  gradeLabel: string;
  standard: string;
  /** Site-batched nominal mix, or null when the grade is ordered ready-mixed. */
  nominalMix: { cement: number; sand: number; aggregate: number } | null;
  mixNote: string;
}

/**
 * The concrete the slab and stair are designed in, from the market's standard.
 * Grades up to a 30 MPa cube strength have a recognised site-batched nominal
 * mix of 1:1.5:3; stronger grades are ordered ready-mixed by grade, so only the
 * cubic metres are given.
 */
export function concreteSpecForMarket(
  marketCode: string,
  gradeId?: string,
): ConcreteSpec {
  const standard = getConcreteStandardForMarket(marketCode);
  const grade = resolveConcreteGrade(gradeId, marketCode);
  const batchable = grade.fcu <= 30;
  return {
    gradeId: grade.id,
    gradeLabel: grade.label,
    standard: standard.name,
    nominalMix: batchable ? { cement: 1, sand: 1.5, aggregate: 3 } : null,
    mixNote: batchable
      ? `${grade.label}: site-batched at the nominal 1:1.5:3 mix, or ordered ready-mixed by grade`
      : `${grade.label}: order ready-mixed by grade; no site-batched nominal mix is given for this strength`,
  };
}

// ── Inputs and results ───────────────────────────────────────────────────

export interface SuspendedFloorStairInput {
  marketCode: string;
  /** Plan dimensions of one suspended floor, metres. */
  floorLengthM: number;
  floorWidthM: number;
  /** Number of suspended floors (storeys above the ground floor). */
  suspendedFloors: number;
  /** Floor-to-floor height the stair climbs, metres. */
  floorToFloorM: number;
  /** Stair clear width, metres. Defaults to the code's minimum. */
  stairWidthM?: number;
  /**
   * Largest panel span the assumed beam grid allows, metres. The footprint is
   * divided into equal panels no larger than this. Defaults to 4.5 m.
   */
  maxPanelSpanM?: number;
  /** Concrete grade id; defaults to the market standard's default grade. */
  concreteGrade?: string;
  /** Concrete waste allowance, percent. Defaults to 5. */
  concreteWastePercent?: number;
  /** Reinforcement waste and offcut allowance, percent. Defaults to 5. */
  rebarWastePercent?: number;
  /** Nominal cover to reinforcement, mm. Defaults to 25. */
  coverMm?: number;
}

export interface StairLayout {
  rules: StairCodeRules;
  risers: number;
  riserMm: number;
  goingMm: number;
  stepRuleMm: number;
  pitchDeg: number;
  /** Two flights with a half landing (dog-leg). */
  flights: [number, number];
  treadsPerFlight: [number, number];
  widthM: number;
  landingDepthM: number;
  landingLengthM: number;
  flightRunM: number;
  waistMm: number;
  checks: string[];
}

export interface BarLine {
  diameterMm: number;
  use: string;
  /** Number of bars cut. */
  bars: number;
  /** Cut length of one bar including anchorage, metres. */
  cutLengthM: number;
  /** Laps added where a bar is longer than the stock length, metres. */
  lapLengthM: number;
  /** Total length to buy before waste, metres. */
  totalLengthM: number;
  massKg: number;
}

export interface RebarByDiameter {
  diameterMm: number;
  lengthM: number;
  massKg: number;
  /** Stock lengths to buy, after waste. */
  stockLengths: number;
  stockLengthM: number;
}

export interface ElementTakeoff {
  concreteM3: number;
  formworkM2: number;
  props: number;
  bars: BarLine[];
}

export interface MaterialTotals {
  concreteM3: number;
  /** Concrete to order or batch, after waste. */
  concreteOrderM3: number;
  cementBags: number | null;
  cementBagKg: number;
  sandM3: number | null;
  aggregateM3: number | null;
  rebar: RebarByDiameter[];
  rebarMassKg: number;
  bindingWireKg: number;
  formworkM2: number;
  props: number;
}

export interface SuspendedFloorStairResult {
  marketCode: string;
  concrete: ConcreteSpec;
  loads: MarketLoads;
  slab: {
    design: SlabDesignResult;
    panels: {
      alongLength: number;
      alongWidth: number;
      spanXM: number;
      spanYM: number;
    };
    grossAreaM2: number;
    stairOpeningM2: number;
    netAreaM2: number;
    thicknessMm: number;
    perFloor: ElementTakeoff;
  };
  stair: {
    layout: StairLayout;
    design: SlabDesignResult;
    perStair: ElementTakeoff;
  };
  floors: number;
  totals: MaterialTotals;
  assumptions: string[];
  warnings: string[];
}

// ── Helpers ──────────────────────────────────────────────────────────────

const round = (n: number, dp = 3) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

/** Tension anchorage and lap length as a multiple of bar diameter. */
const ANCHORAGE_DIAMETERS = 40;
const LAP_DIAMETERS = 45;
/**
 * Prop grid under fresh concrete, metres.
 *
 * Exported because the quick prop and formwork calculator props the same slab
 * with the same grid: two tools propping one slab at different spacings would
 * be two answers to one question.
 */
export const DEFAULT_PROP_GRID_M = 1.2;
const PROP_GRID_M = DEFAULT_PROP_GRID_M;
/** Binding wire as a share of bar mass, the same 2% the frame stage uses. */
const BINDING_WIRE_SHARE = 0.02;

function barLine(
  diameterMm: number,
  use: string,
  bars: number,
  clearLengthM: number,
  stockLengthM: number,
): BarLine {
  const d = diameterMm / 1000;
  const cutLengthM = clearLengthM + 2 * ANCHORAGE_DIAMETERS * d;
  const lapsPerBar = Math.max(0, Math.ceil(cutLengthM / stockLengthM) - 1);
  const lapLengthM = lapsPerBar * LAP_DIAMETERS * d;
  const totalLengthM = bars * (cutLengthM + lapLengthM);
  return {
    diameterMm,
    use,
    bars,
    cutLengthM: round(cutLengthM),
    lapLengthM: round(lapLengthM),
    totalLengthM: round(totalLengthM),
    massKg: round(totalLengthM * rebarMassPerM(diameterMm)),
  };
}

/** Spacing for a required steel area, rounded down to 25 mm and capped. */
function spacingFor(areaMm2PerM: number, diameterMm: number, capMm: number) {
  const barArea = (Math.PI * diameterMm * diameterMm) / 4;
  const raw = (1000 * barArea) / Math.max(areaMm2PerM, 1);
  return Math.max(75, Math.min(capMm, Math.floor(raw / 25) * 25));
}

const barsAcross = (lengthM: number, spacingMm: number) =>
  Math.ceil((lengthM * 1000) / spacingMm) + 1;

// ── Stair layout ─────────────────────────────────────────────────────────

export function layoutStair(
  marketCode: string,
  floorToFloorM: number,
  widthM?: number,
): Omit<StairLayout, "waistMm"> {
  const rules = stairRulesForMarket(marketCode);
  const heightMm = floorToFloorM * 1000;
  const checks: string[] = [];

  // Fewest risers the maximum rise allows, then one more at a time until the
  // going that the step rule asks for fits the code's going range.
  let risers = Math.ceil(heightMm / rules.maxRiserMm);
  let riserMm = heightMm / risers;
  let goingMm = rules.minGoingMm;
  for (let guard = 0; guard < 20; guard += 1) {
    riserMm = heightMm / risers;
    const target = rules.stepRuleMm
      ? (rules.stepRuleMm.min + rules.stepRuleMm.max) / 2 - 2 * riserMm
      : rules.minGoingMm;
    goingMm = Math.min(
      rules.maxGoingMm,
      Math.max(rules.minGoingMm, Math.ceil(target / 5) * 5),
    );
    const pitch = (Math.atan(riserMm / goingMm) * 180) / Math.PI;
    const pitchOk = rules.maxPitchDeg === null || pitch <= rules.maxPitchDeg;
    if (riserMm >= rules.minRiserMm && pitchOk) break;
    risers += 1;
  }
  const pitchDeg = (Math.atan(riserMm / goingMm) * 180) / Math.PI;
  const stepRule = 2 * riserMm + goingMm;

  if (riserMm > rules.maxRiserMm + 1e-6)
    checks.push(`Rise ${riserMm.toFixed(1)} mm exceeds ${rules.maxRiserMm} mm`);
  if (riserMm < rules.minRiserMm - 1e-6)
    checks.push(
      `Rise ${riserMm.toFixed(1)} mm is below ${rules.minRiserMm} mm`,
    );
  if (
    rules.stepRuleMm &&
    (stepRule < rules.stepRuleMm.min || stepRule > rules.stepRuleMm.max)
  )
    checks.push(
      `2R + G = ${stepRule.toFixed(0)} mm is outside ${rules.stepRuleMm.min} to ${rules.stepRuleMm.max} mm`,
    );
  if (rules.maxPitchDeg !== null && pitchDeg > rules.maxPitchDeg + 1e-6)
    checks.push(`Pitch ${pitchDeg.toFixed(1)}° exceeds ${rules.maxPitchDeg}°`);

  const first = Math.ceil(risers / 2);
  const flights: [number, number] = [first, risers - first];
  // The last riser of each flight lands on the landing or the floor, so a
  // flight of n risers has n - 1 treads.
  const treadsPerFlight: [number, number] = [flights[0] - 1, flights[1] - 1];
  const stairWidthM = Math.max(widthM ?? 0, rules.minWidthMm / 1000);
  const flightRunM = (Math.max(...treadsPerFlight) * goingMm) / 1000;
  // A half landing at least as deep as the stair is wide, across both flights
  // and a 100 mm gap between them.
  const landingDepthM = stairWidthM;
  const landingLengthM = 2 * stairWidthM + 0.1;

  return {
    rules,
    risers,
    riserMm: round(riserMm, 1),
    goingMm,
    stepRuleMm: round(stepRule, 1),
    pitchDeg: round(pitchDeg, 1),
    flights,
    treadsPerFlight,
    widthM: round(stairWidthM),
    landingDepthM: round(landingDepthM),
    landingLengthM: round(landingLengthM),
    flightRunM: round(flightRunM),
    checks,
  };
}

// ── The engine ───────────────────────────────────────────────────────────

export function calculateSuspendedFloorAndStair(
  input: SuspendedFloorStairInput,
): SuspendedFloorStairResult {
  const market = (input.marketCode || "").trim().toUpperCase();
  if (!market) throw new RangeError("A market code is required.");
  const L = input.floorLengthM;
  const W = input.floorWidthM;
  const H = input.floorToFloorM;
  const floors = Math.floor(input.suspendedFloors);
  if (!(L > 0 && W > 0))
    throw new RangeError("Floor length and width must be positive.");
  if (!(H >= 2 && H <= 6))
    throw new RangeError("Floor-to-floor height must be between 2 and 6 m.");
  if (!(floors >= 1))
    throw new RangeError("At least one suspended floor is required.");

  const cover = input.coverMm ?? 25;
  const maxSpan = input.maxPanelSpanM ?? 4.5;
  const concreteWaste = input.concreteWastePercent ?? 5;
  const rebarWaste = input.rebarWastePercent ?? 5;
  const concrete = concreteSpecForMarket(market, input.concreteGrade);
  const loads = residentialLoadsForMarket(market);
  const stock = resolveRebarStockLength(market);
  const bag = resolveCementBag(market);
  const steelGrade = "Fe500" as const;
  const assumptions: string[] = [];
  const warnings: string[] = [];

  // ── Slab ──
  // A 9 m slab typed as 29.53 ft is 9.0007 m; unit rounding below 5 mm must
  // not add a whole extra beam line and panel.
  const PANEL_TOLERANCE_M = 0.005;
  const alongLength = Math.max(1, Math.ceil((L - PANEL_TOLERANCE_M) / maxSpan));
  const alongWidth = Math.max(1, Math.ceil((W - PANEL_TOLERANCE_M) / maxSpan));
  const px = L / alongLength;
  const py = W / alongWidth;
  const shortSpan = Math.min(px, py);
  const longSpan = Math.max(px, py);
  const panelsContinuous = alongLength * alongWidth > 1;
  const slabDesign = designSlab({
    span_x: round(shortSpan, 3),
    span_y: round(longSpan, 3),
    slab_type: longSpan / shortSpan < 2 ? "two_way" : "one_way",
    support_condition: panelsContinuous ? "continuous" : "simply_supported",
    live_load: loads.floorImposedKpa + loads.partitionKpa,
    dead_load: 1.5,
    concrete_grade: concrete.gradeId as never,
    steel_grade: steelGrade,
    cover_mm: cover,
    market_code: market,
  });
  const t = slabDesign.recommended_thickness / 1000;
  const dEff =
    slabDesign.recommended_thickness -
    cover -
    slabDesign.recommended_bar_diameter / 2;
  const spacingCap = Math.min(3 * dEff, 400);

  // ── Stair ──
  const base = layoutStair(market, H, input.stairWidthM);
  const goingM = base.goingMm / 1000;
  const riserM = base.riserMm / 1000;
  const cos = goingM / Math.hypot(goingM, riserM);
  // Effective span: the longer flight's run plus the half landing it bears on.
  const stairSpan = base.flightRunM + base.landingDepthM;
  const stepsKpa = (24 * riserM) / 2;
  let waistMm = 150;
  let stairDesign: SlabDesignResult = designSlab({
    span_x: round(stairSpan, 3),
    span_y: round(Math.max(stairSpan * 2.5, base.widthM * 4), 3),
    slab_type: "one_way",
    support_condition: "simply_supported",
    live_load: loads.stairImposedKpa,
    dead_load: stepsKpa + 1.0 + 24 * (waistMm / 1000) * (1 / cos - 1),
    concrete_grade: concrete.gradeId as never,
    steel_grade: steelGrade,
    cover_mm: cover,
    market_code: market,
  });
  // The designer takes self weight on plan; the inclined waist weighs 1/cos
  // more. Two passes settle the waist against its own sloped weight.
  for (let pass = 0; pass < 2; pass += 1) {
    waistMm = stairDesign.recommended_thickness;
    stairDesign = designSlab({
      span_x: round(stairSpan, 3),
      span_y: round(Math.max(stairSpan * 2.5, base.widthM * 4), 3),
      slab_type: "one_way",
      support_condition: "simply_supported",
      live_load: loads.stairImposedKpa,
      dead_load: stepsKpa + 1.0 + 24 * (waistMm / 1000) * (1 / cos - 1),
      concrete_grade: concrete.gradeId as never,
      steel_grade: steelGrade,
      cover_mm: cover,
      market_code: market,
    });
  }
  waistMm = stairDesign.recommended_thickness;
  const layout: StairLayout = { ...base, waistMm };
  const waist = waistMm / 1000;

  // Stair concrete: two inclined waists, the step triangles above them, the
  // half landing.
  const flightIncline = (treads: number, risers: number) =>
    Math.hypot(treads * goingM, risers * riserM);
  const inclines = [
    flightIncline(layout.treadsPerFlight[0], layout.flights[0]),
    flightIncline(layout.treadsPerFlight[1], layout.flights[1]),
  ];
  const treadsTotal = layout.treadsPerFlight[0] + layout.treadsPerFlight[1];
  const waistVol = (inclines[0] + inclines[1]) * layout.widthM * waist;
  const stepVol = treadsTotal * 0.5 * riserM * goingM * layout.widthM;
  const landingVol = layout.landingLengthM * layout.landingDepthM * waist;
  const stairConcrete = waistVol + stepVol + landingVol;
  const stairSoffit =
    (inclines[0] + inclines[1]) * layout.widthM +
    layout.landingLengthM * layout.landingDepthM;
  const riserBoards = layout.risers * riserM * layout.widthM;
  const stringerSides =
    2 *
    ((inclines[0] + inclines[1]) * waist + treadsTotal * 0.5 * riserM * goingM);
  const landingEdges =
    (2 * layout.landingDepthM + layout.landingLengthM) * waist;
  const stairFormwork =
    stairSoffit + riserBoards + stringerSides + landingEdges;

  // Stair steel: main bars down each flight, continuing into the landing;
  // distribution bars across; landing bars both ways.
  const sd = stairDesign.recommended_bar_diameter;
  const sMain = stairDesign.recommended_bar_spacing;
  const dEffStair = waistMm - cover - sd / 2;
  const distArea = 0.0013 * 1000 * waistMm; // BS 8110 Table 3.25, high yield
  const distDia = 10;
  const sDist = spacingFor(distArea, distDia, Math.min(3 * dEffStair, 400));
  const clearW = layout.widthM - (2 * cover) / 1000;
  const stairBars: BarLine[] = [];
  for (let i = 0; i < 2; i += 1) {
    stairBars.push(
      barLine(
        sd,
        `Stair flight ${i + 1}, main bars`,
        barsAcross(clearW, sMain),
        inclines[i] + layout.landingDepthM,
        stock.lengthM,
      ),
      barLine(
        distDia,
        `Stair flight ${i + 1}, distribution bars`,
        barsAcross(inclines[i], sDist),
        clearW,
        stock.lengthM,
      ),
    );
  }
  stairBars.push(
    barLine(
      sd,
      "Half landing, bars across",
      barsAcross(layout.landingDepthM - (2 * cover) / 1000, sMain),
      layout.landingLengthM - (2 * cover) / 1000,
      stock.lengthM,
    ),
  );
  const stairProps = Math.ceil(stairSoffit / (PROP_GRID_M * PROP_GRID_M));

  // ── Slab quantities ──
  const opening = Math.min(
    L * W * 0.5,
    layout.landingLengthM * layout.flightRunM,
  );
  const gross = L * W;
  const net = gross - opening;
  const slabConcrete = net * t;
  const slabEdges =
    (2 * (L + W) + 2 * (layout.landingLengthM + layout.flightRunM)) * t;
  const slabFormwork = net + slabEdges;
  const md = slabDesign.recommended_bar_diameter;
  const sShort = slabDesign.recommended_bar_spacing;
  const sLong = slabDesign.recommended_bar_spacing_secondary ?? sShort;
  // Short-span bars run parallel to the short panel span.
  const shortRunsAlongLength = px <= py ? true : false;
  const lenForShortBars = shortRunsAlongLength ? L : W;
  const otherDim = shortRunsAlongLength ? W : L;
  const clear = (m: number) => m - (2 * cover) / 1000;
  const slabBars: BarLine[] = [
    barLine(
      md,
      "Slab bottom bars, short span",
      barsAcross(clear(otherDim), sShort),
      clear(lenForShortBars),
      stock.lengthM,
    ),
    barLine(
      md,
      "Slab bottom bars, long span",
      barsAcross(clear(lenForShortBars), sLong),
      clear(otherDim),
      stock.lengthM,
    ),
  ];
  const supportArea =
    slabDesign.support_steel_area ?? slabDesign.steel_area_required;
  const sTop = spacingFor(supportArea, md, spacingCap);
  // Top bars over each internal beam line, 0.3 of the span each side.
  if (alongLength > 1) {
    slabBars.push(
      barLine(
        md,
        "Slab top bars over internal supports (across the length)",
        (alongLength - 1) * barsAcross(clear(W), sTop),
        0.6 * px,
        stock.lengthM,
      ),
    );
  }
  if (alongWidth > 1) {
    slabBars.push(
      barLine(
        md,
        "Slab top bars over internal supports (across the width)",
        (alongWidth - 1) * barsAcross(clear(L), sTop),
        0.6 * py,
        stock.lengthM,
      ),
    );
  }
  // Edge top bars against cracking at the restrained perimeter: half the
  // span steel, so twice the spacing, over 0.15 of the span.
  const sEdge = Math.min(2 * sTop, 400);
  slabBars.push(
    barLine(
      md,
      "Slab top bars at the edges",
      2 * barsAcross(clear(W), sEdge),
      0.15 * px,
      stock.lengthM,
    ),
    barLine(
      md,
      "Slab top bars at the edges",
      2 * barsAcross(clear(L), sEdge),
      0.15 * py,
      stock.lengthM,
    ),
    // Trimming bars round the stair opening: two each side.
    barLine(
      md + (md < 12 ? 2 : 0),
      "Trimming bars round the stair opening",
      8,
      Math.max(layout.landingLengthM, layout.flightRunM) + 0.6,
      stock.lengthM,
    ),
  );
  const slabProps = Math.ceil(net / (PROP_GRID_M * PROP_GRID_M));

  // ── Totals over every suspended floor and every stair ──
  const perFloor: ElementTakeoff = {
    concreteM3: round(slabConcrete),
    formworkM2: round(slabFormwork),
    props: slabProps,
    bars: slabBars,
  };
  const perStair: ElementTakeoff = {
    concreteM3: round(stairConcrete),
    formworkM2: round(stairFormwork),
    props: stairProps,
    bars: stairBars,
  };
  const concreteM3 = floors * (slabConcrete + stairConcrete);
  const concreteOrderM3 = concreteM3 * (1 + concreteWaste / 100);
  let cementBags: number | null = null;
  let sandM3: number | null = null;
  let aggregateM3: number | null = null;
  if (concrete.nominalMix) {
    const { cement, sand, aggregate } = concrete.nominalMix;
    const parts = cement + sand + aggregate;
    const dry = concreteOrderM3 * DRY_WET_RATIO;
    cementBags = Math.ceil(
      (dry * (cement / parts) * CEMENT_BULK_DENSITY_KG_M3) / bag.bagKg,
    );
    sandM3 = round(dry * (sand / parts), 2);
    aggregateM3 = round(dry * (aggregate / parts), 2);
  }
  const byDia = new Map<number, { lengthM: number; massKg: number }>();
  for (const b of [...slabBars, ...stairBars]) {
    const e = byDia.get(b.diameterMm) ?? { lengthM: 0, massKg: 0 };
    e.lengthM += b.totalLengthM * floors;
    e.massKg += b.massKg * floors;
    byDia.set(b.diameterMm, e);
  }
  const rebar: RebarByDiameter[] = [...byDia.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([diameterMm, e]) => ({
      diameterMm,
      lengthM: round(e.lengthM, 2),
      massKg: round(e.massKg, 1),
      stockLengths: Math.ceil(
        (e.lengthM * (1 + rebarWaste / 100)) / stock.lengthM,
      ),
      stockLengthM: stock.lengthM,
    }));
  const rebarMassKg =
    rebar.reduce((s, r) => s + r.massKg, 0) * (1 + rebarWaste / 100);

  assumptions.push(
    `Slab: ${alongLength} x ${alongWidth} panels of ${round(px, 2)} x ${round(py, 2)} m on an assumed beam grid at no more than ${maxSpan} m; the beams themselves belong to the structural frame.`,
    `Slab designed by the site's slab designer to ${concrete.standard}: ${slabDesign.recommended_thickness} mm, ${md} mm bars at ${sShort} mm (short span) and ${sLong} mm (long span).`,
    `Stair: dog-leg with a half landing, ${layout.risers} risers of ${layout.riserMm} mm and ${layout.goingMm} mm goings to ${layout.rules.code}; waist ${waistMm} mm designed as a simply supported inclined slab over ${round(stairSpan, 2)} m.`,
    `Loads: ${loads.reference}.`,
    `Concrete: ${concrete.mixNote}; ${concreteWaste}% waste.`,
    `Reinforcement: anchorage ${ANCHORAGE_DIAMETERS} and laps ${LAP_DIAMETERS} bar diameters, ${stock.lengthM} m stock lengths${stock.isMarketSpecific ? "" : " (fallback; no local stock length configured)"}, ${rebarWaste}% offcut waste; binding wire at 2% of bar mass.`,
    `Props at a ${PROP_GRID_M} m grid under every soffit.`,
    concrete.nominalMix
      ? `Cement in ${bag.bagKg} kg bags${bag.isMarketSpecific ? "" : " (fallback; no local bag size configured)"}.`
      : "Ready-mixed concrete: no cement, sand or aggregate split is given.",
  );
  if (!layout.rules.isMarketSpecific) warnings.push(layout.rules.reference);
  if (layout.checks.length > 0) warnings.push(...layout.checks);
  if (!slabDesign.deflection_check_pass)
    warnings.push("Slab fails its deflection check at the designed thickness.");
  if (!stairDesign.deflection_check_pass)
    warnings.push("Stair waist fails its deflection check.");
  warnings.push(
    "Preliminary takeoff for costing only. A structural engineer must design the slab, stair and the beams that carry them before construction or ordering.",
  );

  return {
    marketCode: market,
    concrete,
    loads,
    slab: {
      design: slabDesign,
      panels: { alongLength, alongWidth, spanXM: round(px), spanYM: round(py) },
      grossAreaM2: round(gross, 2),
      stairOpeningM2: round(opening, 2),
      netAreaM2: round(net, 2),
      thicknessMm: slabDesign.recommended_thickness,
      perFloor,
    },
    stair: { layout, design: stairDesign, perStair },
    floors,
    totals: {
      concreteM3: round(concreteM3, 2),
      concreteOrderM3: round(concreteOrderM3, 2),
      cementBags,
      cementBagKg: bag.bagKg,
      sandM3,
      aggregateM3,
      rebar,
      rebarMassKg: round(rebarMassKg, 1),
      bindingWireKg: round(rebarMassKg * BINDING_WIRE_SHARE, 1),
      formworkM2: round(floors * (slabFormwork + stairFormwork), 2),
      // The slab and the stair need their props at the same time, and the stair
      // soffit sits in the opening already deducted from the slab net area, so
      // the two sets do not overlap: they add. Taking the larger of the two
      // (the previous behaviour) dropped the stair's props entirely and
      // understated the hire count by about 10%. Props are reused floor to
      // floor, which is why this is not multiplied by floors, unlike formwork.
      props: slabProps + stairProps,
    },
    assumptions,
    warnings,
  };
}
