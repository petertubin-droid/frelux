import {
  calculateTypologyAssembly,
  resolveDefaultTypology,
  type StructuralTypologyType,
  type TypologyAssemblyResult,
} from "./typology-assemblies";
import {
  normaliseOpenings,
  openingTotals,
  structuralDeduction,
  OPENING_LIMITS,
} from "./openings";
// =========================================================
// FRELUX Build-to-Roof Construction Cost Estimator
// Calculation Engine, Phase 30 (Audited & Corrected)
//
// SITE → FOUNDATION → GROUND FLOOR → WALLS → STRUCTURAL FRAME → ROOF → READY FOR FINISHING
//
// All formulas are transparent and testable.
// Every quantity shows: inputs, formula, base qty, wastage, final qty.
// Nigerian construction units: bags, m³, pcs, tonnes, linear meters.
//
// AUDIT FIXES APPLIED:
// 1. Foundation concrete depth is now configurable (footing_thickness input)
// 2. Roofing sheet coverage varies by roofing_material type
// 3. DPM membrane uses dpm_per_m2 price (not dpc_per_meter)
// 4. Timber slope length includes overhang
// 5. Hardcore filling has material cost (hardcore_per_m3)
// 6. Added site clearing, setting out, backfilling, compaction
// 7. Stirrup link length includes hook length (10×bar_diameter)
// 8. Foundation blockwork height includes mortar joints
// 9. Removed redundant slab/beam if-else (unified formula)
// 10. Roof area quantity line shows 0% wastage (wastage is on sheets only)
// 11. Sand filling added to ground floor (under DPM)
// 12. Compaction labour added for hardcore/filling
// =========================================================

import {
  sandConfigFor,
  sandPurchaseLabel,
  sandTonnes,
  tripCubicMetres,
} from "@/lib/materials/sand-units";
import type {
  BuildToRoofInput,
  BuildToRoofResult,
  StageResult,
  QuantityLine,
  MaterialLine,
  LabourLine,
  ConsolidatedMaterial,
  ConfidenceLevel,
  StructuralMemberInput,
  RoofingMaterial,
  PriceConfig,
  ReinforcementBreakdown,
  ReinforcementBreakdownItem,
  LabourConfig,
  WastageConfig,
  MeasuredRoof,
} from "@/types/build-to-roof";
import { rebarMassPerM } from "./shared/rebar-mass";
import {
  TIMBER_SECTIONS,
  crossSectionRatio,
} from "@/lib/plans/timber-sections";
import { resolveCementBag } from "@/config/cement-bag";
import { resolveRebarStockLength } from "@/config/steel-stock";
import {
  calculateSuspendedFloorAndStair,
  type SuspendedFloorStairResult,
} from "@/lib/engineering/suspended-floor-stair";

/**
 * Bag mass for the run. An entered bag size wins; otherwise the market's own
 * pack. A market with no known pack is refused with a message that names the
 * field to fill in, rather than a silent 50 kg.
 */
function bagKg(input: BuildToRoofInput): number {
  const entered = input.cement_bag_kg;
  if (typeof entered === "number" && Number.isFinite(entered) && entered > 0) {
    return entered;
  }
  return bagKgForMarket(input.market_code);
}

/**
 * The cement bag size the engine prices this input in. Exported so a
 * quantity priced beside the engine (a bay's own works) buys cement in the
 * same bag.
 */
export function cementBagKgFor(input: BuildToRoofInput): number {
  return bagKg(input);
}

function bagKgForMarket(market: string | undefined): number {
  if (!market) {
    throw new RangeError(
      "A market code is required before cement bags are priced: packs are 25, 40, 42.6 and 50 kg by market.",
    );
  }
  const resolved = resolveCementBag(market);
  if (!resolved.isMarketSpecific) {
    throw new RangeError(
      `No cement bag size is known for ${market || "the supplied market"}. Enter your local cement bag size (kg) to calculate cement.`,
    );
  }
  return resolved.bagKg;
}

// ── Constants ──

// Cement: 1 bag = 50 kg at a loose bulk density of 1440 kg/m³, so the bag is
// 0.03472 m³. Derived rather than typed in, so a change to the bag mass or the
// density cannot leave a stale literal behind.
// Default bag mass. The real one comes from resolveCementBag(market): 50 kg is
// the Nigerian and most of the Commonwealth, while a US 94 lb sack is 42.6 kg
// and a French, German or Italian sack is 25 kg. Engines must not assume this.
export const CEMENT_BAG_KG = 50;
export const CEMENT_BULK_DENSITY_KG_M3 = 1440;
export const CEMENT_VOLUME_PER_BAG = CEMENT_BAG_KG / CEMENT_BULK_DENSITY_KG_M3;

// Dry-to-wet concrete volume ratio (1.54, standard)
export const DRY_WET_RATIO = 1.54;

// Dry-to-wet mortar volume ratio (1.33, standard)
export const MORTAR_DRY_WET_RATIO = 1.33;

// Mortar joint thickness (m), used for course height calculations.
// 12 mm matches the masonry engine and ordinary blocklaying practice; the old
// 25 mm value understated blocks per m² by about 11 percent and contradicted
// the masonry calculator on the same wall.
export const MORTAR_JOINT_THICKNESS = 0.012;

// Standard hook length for stirrups = 10 × bar_diameter
export const STIRRUP_HOOK_MULTIPLIER = 10;

// Roofing sheet coverage by material type (m² per piece of the size the engine
// counts). Long span is not counted here (see LONG_SPAN_COVER_WIDTH_M): it is
// ordered by the metre and cut to the slope, so a fixed area per piece cannot
// describe it.
export const SHEET_COVERAGE: Record<RoofingMaterial, number> = {
  long_span_aluminium: 1.5, // 0.5m width × 3.0m length
  // 0.46 m², not 0.53: a published stone-coated panel covers 1250 x 368 mm and
  // is specified at 2.2 panels per m². The 0.53 figure counted 1.89 panels per
  // m², so every stone-coated roof was short by about 15 per cent of its panels.
  stone_coated: 0.46, // 1.25 m x 0.368 m cover per panel, 2.2 panels/m²
  gi_sheet: 1.52, // 0.83m × 1.83m per sheet
  shingle: 0.93, // ~0.93m × 1.0m per strip
  custom: 1.5, // fallback
};

/**
 * Roofing material names arrive from three places (the page, the AI defaults,
 * saved projects) and two spellings were in circulation: "long_span_aluminium"
 * and "long-span_aluminium". An unknown value silently fell through to the
 * custom sheet coverage, so the same building could get different sheet counts
 * depending on where the input came from. Names are normalised here instead.
 */
export function normalizeRoofingMaterial(
  value: string | undefined,
): RoofingMaterial {
  const key = (value ?? "")
    .trim()
    .toLowerCase()
    .replace(/[-\s]+/g, "_");
  if (
    key === "long_span_aluminium" ||
    key === "longspan" ||
    key === "longspan_aluminium"
  )
    return "long_span_aluminium";
  if (key === "stone_coated" || key === "stonecoated") return "stone_coated";
  if (key === "gi_sheet" || key === "gi" || key === "corrugated")
    return "gi_sheet";
  if (key === "shingle" || key === "shingles") return "shingle";
  return "custom";
}

/**
 * Effective cover width of a long-span aluminium sheet, in metres.
 * A 1.0 m nominal sheet laps 0.1 m, so consecutive sheets cover 0.9 m. Long
 * span is ordered by the metre and cut to the slope length, which is why a
 * fixed m² per piece cannot describe it: a 1.5 m² "sheet" gave 134 pieces for
 * a 200 m² roof where 36 cut sheets do the job.
 */
export const LONG_SPAN_COVER_WIDTH_M = 0.9;

/** Panel area the per-piece sheet price was surveyed for (₦6,500/m² × 1.5 m²). */
export const ROOFING_SHEET_PRICE_REFERENCE_M2 = 1.5;

/**
 * Long-span price per running metre of a 0.9 m cover sheet. Uses the entered
 * per-metre price when there is one, otherwise converts the per-piece panel
 * price through its reference area.
 */
export function longSpanPricePerMetre(prices: {
  roofing_sheet_per_piece: number;
  roofing_long_span_per_m?: number;
}): number {
  if (prices.roofing_long_span_per_m && prices.roofing_long_span_per_m > 0) {
    return prices.roofing_long_span_per_m;
  }
  return (
    (prices.roofing_sheet_per_piece / ROOFING_SHEET_PRICE_REFERENCE_M2) *
    LONG_SPAN_COVER_WIDTH_M
  );
}

/**
 * Long-span price per m² of sheet cover, in this order: the entered
 * per-running-metre price over the 0.9 m cover width, the per-m² price, or
 * the per-piece panel price over its 1.5 m² reference area. A long-span length
 * is then charged at this rate times its own cover area, so a 6 m length costs
 * more than a 3 m one.
 */
export function longSpanPricePerM2(prices: {
  roofing_sheet_per_piece: number;
  roofing_sheet_per_m2?: number;
  roofing_long_span_per_m?: number;
}): number {
  if (prices.roofing_long_span_per_m && prices.roofing_long_span_per_m > 0) {
    return prices.roofing_long_span_per_m / LONG_SPAN_COVER_WIDTH_M;
  }
  if (prices.roofing_sheet_per_m2 && prices.roofing_sheet_per_m2 > 0) {
    return prices.roofing_sheet_per_m2;
  }
  return longSpanPricePerMetre(prices) / LONG_SPAN_COVER_WIDTH_M;
}

// Roofing screws per sheet (approximate)
export const SCREWS_PER_SHEET = 10;

/** Area the ten-fixing rule was written for: one 0.83 m x 1.83 m GI sheet. */
export const SCREW_REFERENCE_PANEL_M2 = 1.52;

/**
 * Fixings per square metre implied by that rule (6.58/m2). Applying the density
 * rather than a flat ten per piece keeps panels where they were and gives a
 * long-span length the fixings its area needs.
 */
export const SCREW_DENSITY_PER_M2 = SCREWS_PER_SHEET / SCREW_REFERENCE_PANEL_M2;

// Purlin spacing along the slope (m). A 0.5 mm long-span sheet needs support
// at about 1.0 m, so a fixed four rows over a 6 m slope (2.06 m apart) left the
// sheets unsupported.
export const PURLIN_SPACING_M = 1.0;

/**
 * Wastage on ridge caps and hip accessories: short trim lengths cut from
 * longer stock, so it is a cutting allowance rather than a coverage allowance.
 */
export const TRIM_WASTAGE_PERCENT = 5;

// Purlin rows per roof slope when no slope length is known (kept for callers
// that only want a nominal count).
export const PURLIN_ROWS_PER_SLOPE = 4;

// Rafter spacing (m)
export const RAFTER_SPACING = 0.9;

/**
 * Lap and turn-up allowance on damp-proof membrane, per cent. Polythene is laid
 * with 150 mm laps and turned up at the edges; it is a physical overlap rather
 * than material waste, so it is a named constant and not a wastage setting.
 */
const MEMBRANE_LAP_PERCENT = 5;

// Ground floor slab thickness when the user does not enter one (m).
export const DEFAULT_SLAB_THICKNESS_M = 0.1;

// Foundation blockwork courses below DPC: the old fixed count. Courses are now
// worked out from the trench (see foundationCourses); this stays exported as
// the figure a 0.9 m trench with a 225 mm footing and 75 mm blinding gives.
export const FOUNDATION_COURSES = 4;

// Blockwork carried above ground to the damp proof course, in metres. One
// course of a 225 mm block with a 12.5 mm joint is 0.2375 m, so 0.15 m is the
// half course that keeps a typical 0.9 m trench at four courses while letting a
// deep trench take five and a shallow one three.
export const DPC_ABOVE_GROUND_M = 0.15;

/**
 * Foundation blockwork course height and count for a trench, using the
 * default DPC height. A thin wrapper over `foundationCourses` so there is one
 * course rule.
 */
export function foundationCoursesFor(input: {
  foundation_depth: number;
  blinding_thickness: number;
  footing_thickness: number;
  block_height: number;
  dpc_height_above_ground_m?: number;
}): { courseHeight: number; courses: number } {
  const courseHeight = input.block_height * 0.0254 + MORTAR_JOINT_THICKNESS;
  return {
    courseHeight,
    courses: Math.max(
      1,
      foundationCourses(
        input.foundation_depth,
        input.blinding_thickness,
        input.footing_thickness,
        input.dpc_height_above_ground_m ?? DPC_ABOVE_GROUND_M,
        courseHeight,
      ),
    ),
  };
}

/** Floor area inside the walls, less internal wall footprints (audit item 6). */
export function insideFloorArea(input: {
  building_length: number;
  building_width: number;
  wall_thickness: number;
  internal_wall_length: number;
  internal_wall_thickness: number;
  ground_floor_extra_area?: number;
}): number {
  return internalFloorArea(input);
}

/** Wet mortar per m² of blockwork; the one joint rule used for every wall. */
export function mortarPerM2For(input: {
  wall_thickness: number;
  block_height: number;
  block_length: number;
}): number {
  return mortarPerM2(
    input.wall_thickness,
    input.block_length,
    input.block_height,
  );
}

/** Default height of the DPC above finished ground. */
export const DEFAULT_DPC_HEIGHT_M = DPC_ABOVE_GROUND_M;

/** Share of a hollow block's gross volume that is core, filled below DPC. */
export const HOLLOW_BLOCK_CORE_FRACTION = 0.4;

/**
 * Courses of foundation blockwork from the top of the footing to the DPC:
 * (trench depth − blinding − footing + DPC height above ground) ÷ course
 * height, rounded up to a whole course.
 */
export function foundationCourses(
  trenchDepthM: number,
  blindingM: number,
  footingM: number,
  dpcAboveGroundM: number,
  courseHeightM: number,
): number {
  if (!(courseHeightM > 0)) return 0;
  const rise = trenchDepthM - blindingM - footingM + dpcAboveGroundM;
  if (!(rise > 0)) return 0;
  // A float hair over a whole course is still that course.
  return Math.ceil(rise / courseHeightM - 1e-9);
}

/**
 * Wet mortar per m² of wall from the joints: one bed joint per course and one
 * head joint per unit, through the wall thickness.
 */
export function mortarPerM2(
  wallThicknessM: number,
  blockLengthIn: number,
  blockHeightIn: number,
  jointM: number = MORTAR_JOINT_THICKNESS,
): number {
  if (!(wallThicknessM > 0) || !(blockLengthIn > 0) || !(blockHeightIn > 0))
    return 0;
  const h = blockHeightIn * 0.0254 + jointM;
  const l = blockLengthIn * 0.0254 + jointM;
  return wallThicknessM * jointM * (1 / h + 1 / l);
}

// Feet to meters conversion
export const M_PER_FT = 0.3048;

// One trip is the standard 5-tonne tipper, measured with the same dry loose
// bulk density (1,600 kg/m³) the mortar and render takeoffs use, so the same
// sand volume never converts to two different trip counts in two calculators.
// 5 t / 1.6 t per m³ = 3.13 m³, not the 3.5 m³ that implied 1,430 kg/m³.
export const M3_PER_TRIP = tripCubicMetres(5, "NG");

// ── Helpers ──

function round(n: number, dp = 2): number {
  const f = Math.pow(10, dp);
  return Math.round(n * f) / f;
}

// Convert m³ to trips (Nigerian construction unit)
export function m3ToTrips(m3: number): number {
  return m3 / M3_PER_TRIP;
}

// Round up to full trips (you can't buy 0.7 of a trip)
function m3ToTripCeil(m3: number): number {
  return Math.ceil(m3 / M3_PER_TRIP);
}

// Material line for a load sold by the trip: the quantity is the measured
// volume, the money is that volume at the confirmed trip rate, and the trip
// plan beside it is the same recommendation every other calculator gives.
function matLineTrips(
  label: string,
  volumeM3: number,
  wastagePercent: number,
  pricePerTrip: number,
  pricePerM3: number,
  priceSource: string,
  market: string = "NG",
): MaterialLine {
  const finalM3 = applyWastage(volumeM3, wastagePercent);
  // Only sand has a confirmed bulk density here; a granite load states its
  // volume without a tonnage we would have to guess.
  const isSand = /sand/i.test(label);
  const cleanLabel = label.replace(/ \(m³\)/, "").trim();

  // A trip price is quoted for the 5-tonne tipper, so the per-m³ rate it implies
  // is what the buyer actually pays; larger trips are a loading decision, not a
  // price we have confirmed. Fall back to the reference per-m³ price when no
  // trip price is given.
  // Only a market that actually sells by the trip converts a trip price; the
  // Nigerian 5-tonne tipper is not a unit anywhere else.
  const sellsByTrip = sandConfigFor(market).trips.length > 0;
  const tripM3 = sellsByTrip ? tripCubicMetres(5, market) : 0;
  const ratePerM3 =
    sellsByTrip && pricePerTrip > 0 && tripM3 > 0
      ? pricePerTrip / tripM3
      : Math.max(0, pricePerM3);

  const orderLabel = isSand ? sandPurchaseLabel(finalM3, market) : null;

  return {
    label: cleanLabel,
    unit: "m³",
    base_quantity: round(volumeM3),
    wastage_percent: wastagePercent,
    final_quantity: round(finalM3),
    unit_price: round(ratePerM3),
    total_cost: round(finalM3 * ratePerM3),
    price_source: priceSource,
    volume_m3: round(finalM3),
    weight_tonnes: isSand ? sandTonnes(finalM3, market) : undefined,
    order_label: orderLabel ?? undefined,
  };
}

function applyWastage(baseQty: number, wastagePercent: number): number {
  return baseQty * (1 + wastagePercent / 100);
}

function qtyLine(
  label: string,
  formula: string,
  inputs: Record<string, number>,
  baseQty: number,
  unit: string,
  wastagePercent: number,
): QuantityLine {
  return {
    label,
    formula,
    inputs,
    base_quantity: round(baseQty),
    unit,
    wastage_percent: wastagePercent,
    final_quantity: round(applyWastage(baseQty, wastagePercent)),
  };
}

function matLine(
  label: string,
  unit: string,
  baseQty: number,
  wastagePercent: number,
  unitPrice: number,
  priceSource: string,
): MaterialLine {
  const withWastage = applyWastage(baseQty, wastagePercent);
  // Discrete pieces (blocks, sheets, screws) are bought whole, one
  // purchase rounding at the end. Continuous materials keep 2 dp.
  const finalQty = unit === "pcs" ? Math.ceil(withWastage) : withWastage;
  const printedQty = round(finalQty);
  return {
    label,
    unit,
    base_quantity: round(baseQty),
    wastage_percent: wastagePercent,
    final_quantity: printedQty,
    unit_price: unitPrice,
    // Round the quantity to what is actually bought before pricing it, so the
    // figure on the line reproduces the money on the line (251.229 m of timber
    // printed as 251.23 m used to be priced as 251.229 m).
    total_cost: round(printedQty * unitPrice),
    price_source: priceSource,
  };
}

function labLine(
  label: string,
  unit: string,
  qty: number,
  rate: number,
): LabourLine {
  return {
    label,
    unit,
    quantity: round(qty),
    rate: round(rate),
    total_cost: round(qty * rate),
  };
}

// ── Concrete mix → material breakdown ──

/**
 * Convert wet concrete volume (m³) into cement (bags), sand (m³), granite (m³)
 * using a mix ratio like 1:2:4 (cement:sand:granite by volume).
 *
 * Formula:
 *   dryVolume = wetVolume × 1.54
 *   totalParts = cement + sand + aggregate
 *   cementVol = dryVolume × (cement / totalParts)
 *   sandVol   = dryVolume × (sand / totalParts)
 *   graniteVol    = dryVolume × (aggregate / totalParts)
 *   cementBags = cementVol / 0.0347
 *
 * Verification: cementVol + sandVol + graniteVol = dryVolume (mass balance holds)
 */
export function concreteToMaterials(
  wetVolumeM3: number,
  mixCement: number,
  mixSand: number,
  mixGranite: number,
  bagKg: number = CEMENT_BAG_KG,
): { cement_bags: number; sand_m3: number; granite_m3: number } {
  if (wetVolumeM3 <= 0) return { cement_bags: 0, sand_m3: 0, granite_m3: 0 };
  const dryVolume = wetVolumeM3 * DRY_WET_RATIO;
  const totalParts = mixCement + mixSand + mixGranite;
  if (totalParts <= 0) return { cement_bags: 0, sand_m3: 0, granite_m3: 0 };

  const cementVol = dryVolume * (mixCement / totalParts);
  const sandVol = dryVolume * (mixSand / totalParts);
  const graniteVol = dryVolume * (mixGranite / totalParts);

  return {
    cement_bags: cementVol / (bagKg / CEMENT_BULK_DENSITY_KG_M3),
    sand_m3: sandVol,
    granite_m3: graniteVol,
  };
}

// ── Mortar mix → material breakdown ──

/**
 * Convert wet mortar volume (m³) into cement (bags) and sand (m³)
 * using a mix ratio like 1:6 (cement:sand by volume).
 *
 * Formula:
 *   dryVolume = wetVolume × 1.33
 *   totalParts = cement + sand
 *   cementVol = dryVolume × (cement / totalParts)
 *   sandVol   = dryVolume × (sand / totalParts)
 *   cementBags = cementVol / 0.0347
 */
export function mortarToMaterials(
  mortarVolumeM3: number,
  mixCement: number,
  mixSand: number,
  bagKg: number = CEMENT_BAG_KG,
): { cement_bags: number; sand_m3: number } {
  if (mortarVolumeM3 <= 0) return { cement_bags: 0, sand_m3: 0 };
  const dryVolume = mortarVolumeM3 * MORTAR_DRY_WET_RATIO;
  const totalParts = mixCement + mixSand;
  if (totalParts <= 0) return { cement_bags: 0, sand_m3: 0 };

  const cementVol = dryVolume * (mixCement / totalParts);
  const sandVol = dryVolume * (mixSand / totalParts);

  return {
    cement_bags: cementVol / (bagKg / CEMENT_BULK_DENSITY_KG_M3),
    sand_m3: sandVol,
  };
}

// ── Block calculation ──

/**
 * Calculate blocks per m² based on block dimensions INCLUDING mortar joints.
 *
 * blocks_per_m² = 1 / ((blockLength_m + joint) × (blockHeight_m + joint))
 *
 * Model: blocks laid in courses have ONE mortar joint per block in each
 * direction (bed joints between courses, vertical joints between blocks),
 * so the repeating module is (block + joint) in both directions. This is
 * consistent with the foundation course height used elsewhere in the engine
 * (courseHeight = blockHeight + MORTAR_JOINT_THICKNESS) and matches a
 * direct course count exactly:
 *   blocks in a P×H wall = (P/(L+j)) × (H/(h+j)) = P·H × blocksPerM2
 *
 * For the standard 18″×9″ block with the 12 mm engine joint this gives
 * ≈ 8.86 blocks/m² (the joint-free face-area figure was 9.57/m², a ~15%
 * over-estimate that did not account for mortar).
 *
 * mortarJointM defaults to the engine constant; pass 0 for the joint-free
 * theoretical rate.
 */
export function blocksPerM2(
  blockLengthInches: number,
  blockHeightInches: number,
  mortarJointM: number = MORTAR_JOINT_THICKNESS,
): number {
  // Convert inches to meters: 1 inch = 0.0254 m
  if (blockLengthInches <= 0 || blockHeightInches <= 0) return 0;
  const joint = Math.max(0, mortarJointM);
  const moduleArea =
    (blockLengthInches * 0.0254 + joint) * (blockHeightInches * 0.0254 + joint); // m²
  if (moduleArea <= 0) return 0;
  return 1 / moduleArea;
}

// ── Roof geometry: explicit roof-plane model ──

/**
 * ONE explicit roof plane. Every supported roof is decomposed into a list
 * of these; the total roof area is the SUM of the plane areas, no plane
 * is counted twice and none is omitted.
 */
export interface RoofPlane {
  id: string; // unique within the decomposition
  roof_type: string;
  label: string;
  /** Horizontal projected area of the plane (m²) */
  projected_area_m2: number;
  pitch_degrees: number;
  /** Sloped (true surface) area of the plane (m²) */
  sloped_area_m2: number;
  /** Human-readable projected boundary of the plane */
  boundary: string;
}

/**
 * Decompose a roof into its explicit roof planes.
 *
 * CONVENTIONS (the geometric model of the engine):
 * - Building: rectangular footprint, L (length) × W (width).
 * - Overhang: ONE uniform HORIZONTAL eave overhang, applied once to each
 *   of the four footprint edges (so the eave rectangle is (L+2OH)×(W+2OH)).
 *   Longitudinal and transverse overhangs are not specified separately :
 *   the single value is used for both.
 * - Pitch: inclination angle θ in DEGREES relative to horizontal, converted
 *   internally via θ_rad = θ_deg × π/180. All planes of a roof share the
 *   same pitch (uniform-pitch model).
 * - Sloped area of a plane = projected area / cos(θ) (exact for a plane of
 *   constant pitch, independent of the plane's horizontal shape).
 *
 * PER-TYPE GEOMETRY (eave rectangle Le = L+2OH, We = W+2OH):
 *
 * GABLE, two rectangular planes, ridge along the LENGTH:
 *   each plane: projected Le × (We/2)   → sloped / cos θ
 *   (2 × Le × We/2 = Le·We, equivalent to the closed form Le·We/cos θ)
 *   ridge length = Le; ridge caps = Le.
 *
 * HIP, 4 planes, ridge along the LONGER eave side, R = |Le − We|
 *   (Le = We → pyramid, R = 0):
 *   2 trapezoid side planes: parallel sides Le and R, height We/2
 *     → projected (Le + R)/2 × We/2
 *   2 triangular end planes: base We, depth We/2
 *     → projected We²/4 each
 *   Projection conservation: 2 × (Le+R)/2 × We/2 + 2 × We²/4 = Le·We ✓
 *   (For uniform pitch the sloped total = Le·We/cos θ, which is EXACT for
 *   this geometry, proven by plane decomposition, not assumed.)
 *
 * MONO-PITCH, ONE rectangular plane spanning the FULL width:
 *   projected Le × We → sloped / cos θ. High and low edges run along Le.
 *
 * FLAT, one plane at 0°: sloped area = projected area = Le·We.
 *
 * CUSTOM, the engine explicitly applies the GABLE-EQUIVALENT model
 *   (2 planes, single ridge along the length) with the user-supplied
 *   pitch. This is a documented modelling choice, disclosed in the UI;
 *   complex roof geometry (L/T-shaped, cross-gable, intersecting hips,
 *   multiple ridges/valleys) is NOT supported and is not silently
 *   approximated by this tool.
 */
export function decomposeRoofPlanes(
  buildingLength: number,
  buildingWidth: number,
  pitchDegrees: number,
  overhang: number,
  roofType: string,
): RoofPlane[] {
  const Le = buildingLength + 2 * overhang; // eave length (along ridge)
  const We = buildingWidth + 2 * overhang; // eave width (across ridge)

  if (roofType === "flat") {
    return [
      {
        id: "flat-1",
        roof_type: "flat",
        label: "Flat roof plane",
        projected_area_m2: Le * We,
        pitch_degrees: 0,
        sloped_area_m2: Le * We,
        boundary: `Eave rectangle ${round(Le, 2)}m × ${round(We, 2)}m`,
      },
    ];
  }

  const pitchRad = (pitchDegrees * Math.PI) / 180;

  // Guard against pitch = 90° (vertical), a wall, not a roof. The plane
  // is undefined for sheeting; the horizontal projection is returned so
  // the estimate degrades to the limiting flat case.
  if (Math.abs(pitchDegrees - 90) < 0.01) {
    return [
      {
        id: "vertical-1",
        roof_type: roofType,
        label: "Vertical plane (pitch 90°, not a roof)",
        projected_area_m2: Le * We,
        pitch_degrees: pitchDegrees,
        sloped_area_m2: Le * We,
        boundary: "Undefined, vertical pitch is not a roof plane",
      },
    ];
  }

  const slopeFactor = 1 / Math.cos(pitchRad);
  const plane = (
    id: string,
    label: string,
    projectedArea: number,
    boundary: string,
  ): RoofPlane => ({
    id,
    roof_type: roofType,
    label,
    // Full precision, rounding happens only on the total (see
    // calculateRoofArea) and at purchase-quantity stage. Rounding plane
    // areas before summing leaked up to 0.02 m² into the total.
    projected_area_m2: projectedArea,
    pitch_degrees: pitchDegrees,
    sloped_area_m2: projectedArea * slopeFactor,
    boundary,
  });

  if (roofType === "mono_pitch") {
    return [
      plane(
        "mono-1",
        "Mono-pitch plane (full width)",
        Le * We,
        `Eave rectangle ${round(Le, 2)}m × ${round(We, 2)}m, high edge along Le`,
      ),
    ];
  }

  if (roofType === "hip") {
    // Ridge along the longer eave side; R = 0 gives a pyramid.
    const long = Math.max(Le, We);
    const short = Math.min(Le, We);
    const R = long - short;
    const trapProjected = ((long + R) / 2) * (short / 2);
    const triProjected = (short * short) / 4;
    const ridgeNote = R === 0 ? " (pyramid, no ridge)" : "";
    return [
      plane(
        "hip-side-1",
        `Hip trapezoid plane 1${ridgeNote}`,
        trapProjected,
        `Trapezoid: parallel sides ${round(long, 2)}m (eave) and ${round(R, 2)}m (ridge), height ${round(short / 2, 2)}m`,
      ),
      plane(
        "hip-side-2",
        `Hip trapezoid plane 2${ridgeNote}`,
        trapProjected,
        `Trapezoid: parallel sides ${round(long, 2)}m (eave) and ${round(R, 2)}m (ridge), height ${round(short / 2, 2)}m`,
      ),
      plane(
        "hip-end-1",
        `Hip triangular end plane 1${ridgeNote}`,
        triProjected,
        `Triangle: base ${round(short, 2)}m, depth ${round(short / 2, 2)}m`,
      ),
      plane(
        "hip-end-2",
        `Hip triangular end plane 2${ridgeNote}`,
        triProjected,
        `Triangle: base ${round(short, 2)}m, depth ${round(short / 2, 2)}m`,
      ),
    ];
  }

  // GABLE, and CUSTOM, which explicitly uses the gable-equivalent model
  const typeLabel =
    roofType === "custom" ? "Custom (gable-equivalent)" : "Gable";
  const halfSpan = We / 2;
  return [
    plane(
      `${roofType}-1`,
      `${typeLabel} plane 1 (half-span)`,
      Le * halfSpan,
      `Rectangle ${round(Le, 2)}m (ridge/eave) × ${round(halfSpan, 2)}m (horizontal half-span)`,
    ),
    plane(
      `${roofType}-2`,
      `${typeLabel} plane 2 (half-span)`,
      Le * halfSpan,
      `Rectangle ${round(Le, 2)}m (ridge/eave) × ${round(halfSpan, 2)}m (horizontal half-span)`,
    ),
  ];
}

/**
 * Total roof surface area = the sum of the explicitly decomposed roof-plane
 * areas (conservation invariant, no plane counted twice, none omitted).
 */
export function calculateRoofArea(
  buildingLength: number,
  buildingWidth: number,
  pitchDegrees: number,
  overhang: number,
  roofType: string,
): number {
  const planes = decomposeRoofPlanes(
    buildingLength,
    buildingWidth,
    pitchDegrees,
    overhang,
    roofType,
  );
  return round(planes.reduce((sum, p) => sum + p.sloped_area_m2, 0));
}

// ── Roofing sheets ──

/**
 * Calculate number of roofing sheets needed.
 * Coverage varies by roofing material type.
 */
export function roofingSheetsCount(
  roofAreaM2: number,
  sheetCoverageM2: number,
): number {
  // Nothing to cover is zero sheets. A negative or unreadable area is not a
  // negative order: it used to return minus thirty-two sheets for minus fifty
  // square metres, which reads as a credit against the roof.
  if (!Number.isFinite(roofAreaM2) || roofAreaM2 <= 0) return 0;
  if (!Number.isFinite(sheetCoverageM2) || sheetCoverageM2 <= 0) return 0;
  return Math.ceil(roofAreaM2 / sheetCoverageM2);
}

/**
 * Get sheet coverage based on roofing material type.
 */
export function getSheetCoverage(material: RoofingMaterial | string): number {
  return (
    SHEET_COVERAGE[normalizeRoofingMaterial(material)] ?? SHEET_COVERAGE.custom
  );
}

// ── Ridge length ──

export function calculateRidgeLength(
  buildingLength: number,
  buildingWidth: number,
  roofType: string,
  overhang = 0,
): number {
  switch (roofType) {
    case "gable":
      // Ridge cap runs the full apex, the sloped planes extend 2 x overhang
      // beyond the gable walls, so the apex (and its cap) is L + 2 x overhang.
      return buildingLength + 2 * overhang;
    case "hip": {
      // Ridge runs along the LONGER side; its length is |L - W|.
      // (L = W gives a pyramid, no ridge.)
      return Math.abs(buildingLength - buildingWidth);
    }
    case "mono_pitch":
      return 0; // no ridge
    case "flat":
      return 0;
    default:
      return buildingLength + 2 * overhang;
  }
}

// ── Hip length (for hip roofs) ──

export function calculateHipLength(
  buildingLength: number,
  buildingWidth: number,
  pitchDegrees: number,
  overhang = 0,
): number {
  // True hip-rafter geometry (standard roofing math):
  //   plan run per direction = min(L, W)/2 + overhang  (hips sit at 45 deg
  //   in plan when all pitches are equal, and start at the eave corners)
  //   rise = plan run x tan(pitch)
  //   hip length per hip = sqrt(run^2 + run^2 + rise^2) = run x sqrt(2 + tan^2(pitch))
  // A hip is NOT a common rafter: using (run / cos(pitch)) understates the
  // true hip length by 18-34% over typical pitches.
  const pitchRad = (pitchDegrees * Math.PI) / 180;
  const run = Math.min(buildingLength, buildingWidth) / 2 + overhang;
  const hipLength = run * Math.sqrt(2 + Math.pow(Math.tan(pitchRad), 2));
  // 4 hips in a standard hip roof (one from each corner)
  return 4 * hipLength;
}

// ── Fascia length ──

export function calculateFasciaLength(
  buildingLength: number,
  buildingWidth: number,
  overhang: number,
): number {
  return (
    2 * (buildingLength + 2 * overhang) + 2 * (buildingWidth + 2 * overhang)
  );
}

// ── Timber estimation (rafters + purlins) ──

/**
 * Estimate timber for roof structure.
 * For gable/hip: rafters at ~900mm spacing, purlins along the slope.
 * Rafter length includes overhang extension.
 *
 * FIX: slope_length now includes overhang in the rafter length.
 */
export interface TimberFramingSummary {
  totalM: number;
  rafterSpacingM: number;
  rafterRuns: number;
  rafterLengthM: number;
  purlinRowsPerPlane: number;
  purlinPlanes: number;
  purlinLengthM: number;
}

/**
 * The same arithmetic as estimateTimberMeters, reported with its counts so the
 * estimate can state the spacing and row count it actually used instead of a
 * fixed sentence that goes stale.
 */
export function summariseTimberFraming(
  roofAreaM2: number,
  buildingLength: number,
  buildingWidth: number,
  pitchDegrees: number,
  overhang: number,
  roofType: string,
): TimberFramingSummary {
  const totalM = estimateTimberMeters(
    roofAreaM2,
    buildingLength,
    buildingWidth,
    pitchDegrees,
    overhang,
    roofType,
  );
  const pitchRad = (pitchDegrees * Math.PI) / 180;
  const eaveLength = buildingLength + 2 * overhang;
  const eaveWidth = buildingWidth + 2 * overhang;
  if (roofType === "flat") {
    // Joists at rafter centres spanning the eave width, reported the same way
    // rafters are so the line states its count instead of "minimal allowance".
    const joists = Math.ceil(eaveLength / RAFTER_SPACING) + 1;
    return {
      totalM,
      rafterSpacingM: RAFTER_SPACING,
      rafterRuns: joists,
      rafterLengthM: round(joists * eaveWidth),
      purlinRowsPerPlane: 0,
      purlinPlanes: 0,
      purlinLengthM: 0,
    };
  }
  if (roofType === "mono_pitch") {
    const slopeLength = eaveWidth / Math.cos(pitchRad);
    const runs = Math.ceil(eaveLength / RAFTER_SPACING) + 1;
    const rows = Math.max(2, Math.ceil(slopeLength / PURLIN_SPACING_M));
    return {
      totalM,
      rafterSpacingM: RAFTER_SPACING,
      rafterRuns: runs,
      rafterLengthM: round(runs * slopeLength),
      purlinRowsPerPlane: rows,
      purlinPlanes: 1,
      purlinLengthM: round(rows * eaveLength),
    };
  }
  const slopeLength = eaveWidth / 2 / Math.cos(pitchRad);
  const rowsGable = Math.max(2, Math.ceil(slopeLength / PURLIN_SPACING_M));
  if (roofType === "hip") {
    const commons = Math.max(
      1,
      Math.ceil((eaveLength - eaveWidth) / RAFTER_SPACING) + 1,
    );
    const jacks = Math.ceil(eaveWidth / RAFTER_SPACING) + 1;
    return {
      totalM,
      rafterSpacingM: RAFTER_SPACING,
      rafterRuns: commons * 2 + jacks * 4,
      rafterLengthM: round(
        commons * 2 * slopeLength + jacks * 4 * (slopeLength / 2),
      ),
      purlinRowsPerPlane: rowsGable,
      purlinPlanes: 4,
      purlinLengthM: round(
        rowsGable * 2 * eaveLength + rowsGable * 2 * (eaveWidth / 2),
      ),
    };
  }
  const runs = Math.ceil(eaveLength / RAFTER_SPACING) + 1;
  return {
    totalM,
    rafterSpacingM: RAFTER_SPACING,
    rafterRuns: runs * 2,
    rafterLengthM: round(runs * 2 * slopeLength),
    purlinRowsPerPlane: rowsGable,
    purlinPlanes: 2,
    purlinLengthM: round(rowsGable * 2 * eaveLength),
  };
}

export function estimateTimberMeters(
  roofAreaM2: number,
  buildingLength: number,
  buildingWidth: number,
  pitchDegrees: number,
  overhang: number,
  roofType: string,
): number {
  if (roofType === "flat") {
    // A flat roof is still framed: joists at the same centres as rafters,
    // spanning the eave width, with one at each end. It used to be charged two
    // metres of timber per square metre of area, a rate with no derivation
    // behind it that ignored span, spacing and every input except area.
    const flatLength = buildingLength + 2 * overhang;
    const flatWidth = buildingWidth + 2 * overhang;
    const joists = Math.ceil(flatLength / RAFTER_SPACING) + 1;
    return round(joists * flatWidth);
  }

  const pitchRad = (pitchDegrees * Math.PI) / 180;

  // The framing supports the sheets, so it is measured on the EAVE rectangle
  // (the actual roof extent incl. overhang), not the wall rectangle.
  const eaveLength = buildingLength + 2 * overhang; // along the ridge
  const eaveWidth = buildingWidth + 2 * overhang; // across the ridge

  if (roofType === "mono_pitch") {
    // Single plane spanning the FULL width: rafter run = eave width.
    const slopeLength = eaveWidth / Math.cos(pitchRad);
    const rafterCount = Math.ceil(eaveLength / RAFTER_SPACING) + 1;
    const rafterTotalM = rafterCount * slopeLength; // ONE plane
    const monoPurlinRows = Math.max(
      2,
      Math.ceil(slopeLength / PURLIN_SPACING_M),
    );
    const purlinTotalM = monoPurlinRows * eaveLength; // ONE plane
    return round(rafterTotalM + purlinTotalM);
  }

  // Gable / hip: common-rafter slope covers half the eave width
  const slopeLength = eaveWidth / 2 / Math.cos(pitchRad);

  let rafterTotalM: number;
  let purlinTotalM: number;

  if (roofType === "hip") {
    // Commons step down toward the hips: full-height section runs between
    // the hip planes, i.e. along (eaveLength - eaveWidth).
    const commonPositions = Math.max(
      1,
      Math.ceil((eaveLength - eaveWidth) / RAFTER_SPACING) + 1,
    );
    rafterTotalM = commonPositions * 2 * slopeLength; // 2 side planes
    // Jack rafters radiate on the 2 end planes: spaced along the eave width,
    // average length ~ half the common slope.
    const jacksPerEnd = Math.ceil(eaveWidth / RAFTER_SPACING) + 1;
    rafterTotalM += jacksPerEnd * 2 * (slopeLength / 2);
    // The two side planes have jacks too, from each hip down to the eaves
    // over the end half-widths: eaveWidth / spacing per side, half a common
    // on average.
    rafterTotalM += jacksPerEnd * 2 * (slopeLength / 2);
    // Purlins on all 4 planes: side planes run eaveLength; end-plane rows
    // average half the eave width (triangular planes taper to the ridge).
    // The row count follows the slope like the gable branch. A fixed four rows
    // is what left a 6 m slope with rows 2.06 m apart, which the sheet support
    // rule exists to prevent, so it cannot be right on a hip either.
    const hipPurlinRows = Math.max(
      2,
      Math.ceil(slopeLength / PURLIN_SPACING_M),
    );
    purlinTotalM =
      hipPurlinRows * 2 * eaveLength + hipPurlinRows * 2 * (eaveWidth / 2);
  } else {
    // Gable (and custom): 2 planes, rafters at spacing along the eave length
    const rafterCount = Math.ceil(eaveLength / RAFTER_SPACING) + 1;
    rafterTotalM = rafterCount * 2 * slopeLength; // both slopes
    const purlinRows = Math.max(2, Math.ceil(slopeLength / PURLIN_SPACING_M));
    purlinTotalM = purlinRows * 2 * eaveLength;
  }

  return round(rafterTotalM + purlinTotalM);
}

export interface RoofTimberPart {
  label: string;
  size: "2x4" | "2x6";
  lengthM: number;
  basis: string;
}

/**
 * The roof carcass piece by piece, beyond rafters and purlins: wall plates,
 * tie beams (ceiling joists), king posts and struts, and hip rafters. Rafters
 * and purlins come from estimateTimberMeters. Every pitched rafter pair is
 * framed as a truss with its tie, king post and two struts.
 */
export function roofTimberParts(
  buildingLength: number,
  buildingWidth: number,
  pitchDegrees: number,
  overhang: number,
  roofType: string,
): RoofTimberPart[] {
  const parts: RoofTimberPart[] = [];
  const L = buildingLength;
  const W = buildingWidth;
  const tan = Math.tan((pitchDegrees * Math.PI) / 180);
  const perimeter = 2 * (L + W);

  if (roofType === "flat") {
    parts.push({
      label: "wall plates",
      size: "2x4",
      lengthM: round(2 * L),
      basis: "2 × Length (joists bear on the long walls)",
    });
    return parts;
  }

  parts.push({
    label: "wall plates",
    size: "2x4",
    lengthM: round(roofType === "hip" ? perimeter : 2 * L),
    basis:
      roofType === "hip"
        ? "Perimeter (rafters bear on all four walls)"
        : "2 × Length (rafters bear on the eaves walls)",
  });

  if (roofType === "mono_pitch") {
    // One plane spanning wall to wall: a strut from the inner wall line to
    // each rafter at mid-span, no ties.
    const runs = Math.ceil(L / RAFTER_SPACING) + 1;
    const strut = (W / 2) * tan;
    parts.push({
      label: "struts",
      size: "2x4",
      lengthM: round(runs * strut),
      basis: `${runs} rafters × mid-span strut ${round(strut)} m`,
    });
    return parts;
  }

  // Trusses along the length (a hip has them only between its hips).
  const trussRun = roofType === "hip" ? Math.max(0, L - W) : L;
  const trusses = Math.ceil(trussRun / RAFTER_SPACING) + 1;
  const rise = (W / 2) * tan;
  const strut = Math.sqrt((W / 4) ** 2 + (rise / 2) ** 2);
  parts.push({
    label: "tie beams / ceiling joists",
    size: "2x6",
    lengthM: round(trusses * W),
    basis: `${trusses} trusses at ${RAFTER_SPACING} m × Width ${round(W)} m`,
  });
  parts.push({
    label: "king posts and struts",
    size: "2x4",
    lengthM: round(trusses * (rise + 2 * strut)),
    basis: `${trusses} trusses × (king post ${round(rise)} m + 2 struts × ${round(strut)} m)`,
  });
  if (roofType === "hip") {
    const hip = calculateHipLength(L, W, pitchDegrees, overhang);
    parts.push({
      label: "hip rafters",
      size: "2x4",
      lengthM: round(hip),
      basis: "4 hip rafters, eaves corner to ridge",
    });
  }
  return parts;
}

// ── Reinforcement ──
// Steel weight per meter comes from @/lib/estimation/shared/rebar-mass: the
// BS 4449 nominal mass 0.006165 d² kg/m. The local d²/162 approximation ran
// 0.13 per cent heavy against the published bar masses.
// ── Reinforcement breakdown by bar diameter ──

interface RebarAggregate {
  diameter_mm: number;
  source: "main" | "links";
  total_length_m: number;
  weight_kg: number;
}

// Fallback only: the market's own stock length is resolved per run.
const REBAR_STANDARD_LENGTH = 12;

export function getRebarPriceForDiameter(
  diameter_mm: number,
  prices: PriceConfig,
  stockLengthM: number = REBAR_STANDARD_LENGTH,
): number {
  switch (diameter_mm) {
    case 12:
      return prices.rebar_12mm_per_length;
    case 16:
      return prices.rebar_16mm_per_length;
    case 20:
      return prices.rebar_20mm_per_length;
    case 25:
      return prices.rebar_25mm_per_length;
    default: {
      // For non-standard diameters, estimate from per-tonne price
      const weightPerLength = rebarMassPerM(diameter_mm) * stockLengthM;
      return Math.round(
        (prices.reinforcement_per_tonne / 1000) * weightPerLength,
      );
    }
  }
}

/** Tension lap between stock lengths, in bar diameters. */
export const LAP_DIAMETERS = 45;
/** Anchorage at each end of a beam bar, in bar diameters. */
export const ANCHORAGE_DIAMETERS = 40;
/** Bend of a column starter bar into the footing, in bar diameters. */
export const STARTER_BEND_DIAMETERS = 12;

/**
 * Length of one main bar as it is fixed. An engineer's bar length is used as
 * entered. Otherwise the member length gets a lap wherever a stock length
 * runs out, beams get anchorage at both ends, and columns get a starter bar
 * down into the footing with its bend.
 */
export function mainBarLength(
  member: StructuralMemberInput,
  stockLengthM: number,
  footingThicknessM = 0,
): number {
  if (member.bar_length_main !== undefined) return member.bar_length_main;
  const d = (member.bar_diameter_mm ?? 0) / 1000;
  const L = Math.max(0, member.length);
  let extra = 0;
  if (member.type === "column") {
    extra += Math.max(0, footingThicknessM) + STARTER_BEND_DIAMETERS * d;
  } else if (
    member.type === "ring_beam" ||
    member.type === "ground_beam" ||
    member.type === "suspended_beam"
  ) {
    extra += 2 * ANCHORAGE_DIAMETERS * d;
  }
  const run = L + extra;
  const laps =
    stockLengthM > 0
      ? Math.max(0, Math.ceil(run / stockLengthM - 1e-9) - 1)
      : 0;
  return run + laps * LAP_DIAMETERS * d;
}

export function buildReinforcementBreakdown(
  members: StructuralMemberInput[],
  wastagePercent: number,
  prices: PriceConfig,
  stockLengthM: number = REBAR_STANDARD_LENGTH,
  options: { footingThicknessM?: number } = {},
): ReinforcementBreakdown {
  const aggregates = new Map<string, RebarAggregate>();

  for (const member of members) {
    // Main bars
    if (member.bar_diameter_mm && member.bar_count_main) {
      const key = `${member.bar_diameter_mm}_main`;
      const mainBarLengthM = mainBarLength(
        member,
        stockLengthM,
        options.footingThicknessM ?? 0,
      );
      const totalLength =
        member.bar_count_main * mainBarLengthM * member.quantity;
      const weightPerM = rebarMassPerM(member.bar_diameter_mm);
      const weight = totalLength * weightPerM;

      const existing = aggregates.get(key);
      if (existing) {
        existing.total_length_m += totalLength;
        existing.weight_kg += weight;
      } else {
        aggregates.set(key, {
          diameter_mm: member.bar_diameter_mm,
          source: "main",
          total_length_m: totalLength,
          weight_kg: weight,
        });
      }
    }

    // Links/stirrups
    if (member.link_diameter_mm && member.bar_count_links) {
      const key = `${member.link_diameter_mm}_links`;
      const cover = (member.cover_mm ?? 25) / 1000;
      const linkBodyLength = 2 * (member.width + member.depth - 4 * cover);
      const hookLength =
        2 * STIRRUP_HOOK_MULTIPLIER * (member.link_diameter_mm / 1000);
      const linkTotalLength = linkBodyLength + hookLength;
      const linksTotal =
        member.bar_count_links * member.length * member.quantity;
      const totalLength = linksTotal * linkTotalLength;
      const weightPerM = rebarMassPerM(member.link_diameter_mm);
      const weight = totalLength * weightPerM;

      const existing = aggregates.get(key);
      if (existing) {
        existing.total_length_m += totalLength;
        existing.weight_kg += weight;
      } else {
        aggregates.set(key, {
          diameter_mm: member.link_diameter_mm,
          source: "links",
          total_length_m: totalLength,
          weight_kg: weight,
        });
      }
    }
  }

  const items: ReinforcementBreakdownItem[] = [];
  let totalWeightKg = 0;
  let totalLengthM = 0;
  let totalCost = 0;

  for (const agg of aggregates.values()) {
    const lengthWithWastage = applyWastage(agg.total_length_m, wastagePercent);
    const standardLengths = Math.ceil(lengthWithWastage / stockLengthM);
    const weightWithWastage = applyWastage(agg.weight_kg, wastagePercent);
    const unitPrice = getRebarPriceForDiameter(
      agg.diameter_mm,
      prices,
      stockLengthM,
    );
    const cost = standardLengths * unitPrice;

    const sourceLabel = agg.source === "main" ? "Main Bars" : "Stirrups/Links";
    const label = `${agg.diameter_mm}mm ${sourceLabel}`;

    items.push({
      diameter_mm: agg.diameter_mm,
      label,
      base_length_m: round(agg.total_length_m),
      total_length_m: round(lengthWithWastage),
      standard_lengths: standardLengths,
      stock_length_m: stockLengthM,
      weight_kg: round(weightWithWastage),
      weight_tonnes: round(weightWithWastage / 1000),
      unit_price: unitPrice,
      total_cost: round(cost),
      source: agg.source,
    });

    totalWeightKg += weightWithWastage;
    totalLengthM += lengthWithWastage;
    totalCost += cost;
  }

  // Sort by diameter (ascending), main bars before links
  items.sort((a, b) => {
    if (a.diameter_mm !== b.diameter_mm) return a.diameter_mm - b.diameter_mm;
    return a.source === "main" ? -1 : 1;
  });

  // Binding wire (~2% of steel weight)
  const bindingWireKg = totalWeightKg * 0.02;
  const bindingWireCost = bindingWireKg * prices.binding_wire_per_kg;

  return {
    items,
    total_weight_tonnes: round(totalWeightKg / 1000),
    total_length_m: round(totalLengthM),
    binding_wire_kg: round(bindingWireKg),
    binding_wire_cost: round(bindingWireCost),
    total_cost: round(totalCost + bindingWireCost),
  };
}

// ── Stage A: Site & Foundation ──

/** Blinding mix when none is entered: a lean 1:3:6. */
export const DEFAULT_BLINDING_MIX = { cement: 1, sand: 3, granite: 6 } as const;

function blindingMix(input: BuildToRoofInput): {
  cement: number;
  sand: number;
  granite: number;
} {
  return {
    cement: input.blinding_mix_cement ?? DEFAULT_BLINDING_MIX.cement,
    sand: input.blinding_mix_sand ?? DEFAULT_BLINDING_MIX.sand,
    granite: input.blinding_mix_granite ?? DEFAULT_BLINDING_MIX.granite,
  };
}

/**
 * The frame's own mix when one is entered (all three parts), otherwise the
 * concrete mix. A half-entered frame mix is refused by validation.
 */
export function frameMix(input: BuildToRoofInput): {
  cement: number;
  sand: number;
  granite: number;
} {
  if (input.frame_mix_cement === undefined) return mainMix(input);
  return {
    cement: input.frame_mix_cement,
    sand: input.frame_mix_sand ?? input.concrete_mix_sand,
    granite: input.frame_mix_granite ?? input.concrete_mix_granite,
  };
}

function mainMix(input: BuildToRoofInput): {
  cement: number;
  sand: number;
  granite: number;
} {
  return {
    cement: input.concrete_mix_cement,
    sand: input.concrete_mix_sand,
    granite: input.concrete_mix_granite,
  };
}

/**
 * Cement, sand and granite for a wet concrete volume. The concrete wastage
 * allowance is applied once, to the wet volume, so every constituent carries
 * the same allowance the concrete line shows. Cement, sand and granite
 * wastage are for mortar and loose materials, not for concrete.
 */
function pushConcreteMaterials(
  materials: MaterialLine[],
  element: string,
  wetVolumeM3: number,
  mix: { cement: number; sand: number; granite: number },
  input: BuildToRoofInput,
): void {
  if (!(wetVolumeM3 > 0)) return;
  const mats = concreteToMaterials(
    wetVolumeM3,
    mix.cement,
    mix.sand,
    mix.granite,
    bagKg(input),
  );
  const w = input.wastage.concrete;
  materials.push(
    matLine(
      `Cement (${element})`,
      "bags",
      mats.cement_bags,
      w,
      input.prices.cement_per_bag,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      `Sand (${element})`,
      mats.sand_m3,
      w,
      input.prices.sand_per_trip,
      input.prices.sand_per_m3,
      input.prices.price_source,
      input.market_code,
    ),
  );
  materials.push(
    matLineTrips(
      `Granite (${element})`,
      mats.granite_m3,
      w,
      input.prices.granite_per_trip,
      input.prices.granite_per_m3,
      input.prices.price_source,
      input.market_code,
    ),
  );
}

/** Price of the partition block, or the external block price when none. */
function internalBlockPrice(input: BuildToRoofInput): number {
  const p = input.prices.internal_block_per_piece;
  return typeof p === "number" && Number.isFinite(p) && p > 0
    ? p
    : input.prices.block_per_piece;
}

/**
 * Floor area inside the walls: the slab, hardcore, sand bed and DPM sit
 * between the walls, not under them.
 *   (L − 2t)(W − 2t) − internal wall length × internal wall thickness
 */
export function internalFloorArea(input: {
  building_length: number;
  building_width: number;
  wall_thickness: number;
  internal_wall_length: number;
  internal_wall_thickness: number;
  /** Ground floor outside the rectangle (bay windows), m². */
  ground_floor_extra_area?: number;
}): number {
  const t = Math.max(0, input.wall_thickness);
  const inner =
    Math.max(0, input.building_length - 2 * t) *
    Math.max(0, input.building_width - 2 * t);
  const partitions =
    Math.max(0, input.internal_wall_length) *
    Math.max(0, input.internal_wall_thickness);
  const extra = Math.max(0, Number(input.ground_floor_extra_area) || 0);
  return Math.max(0, inner - partitions) + extra;
}

function calcSiteAndFoundation(input: BuildToRoofInput): StageResult {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];

  const perimeter = 2 * (input.building_length + input.building_width);
  const floorArea = internalFloorArea(input);
  const concreteW = input.wastage.concrete;

  // 1. Site clearing & setting out (allowance-based)
  quantities.push(
    qtyLine(
      "Site clearing & setting out",
      "Allowance, general labour days",
      { days: input.labour.general_labour_days },
      input.labour.general_labour_days,
      "days",
      0,
    ),
  );
  labour.push(
    labLine(
      "Site clearing & setting out",
      "days",
      input.labour.general_labour_days,
      input.labour.general_labour_per_day,
    ),
  );

  // 2. Excavation volume
  const excavationVol =
    perimeter * input.foundation_width * input.foundation_depth;
  quantities.push(
    qtyLine(
      "Excavation volume",
      "Perimeter × Foundation width × Trench depth",
      {
        perimeter,
        foundation_width: input.foundation_width,
        foundation_depth: input.foundation_depth,
      },
      excavationVol,
      "m³",
      0,
    ),
  );
  labour.push(
    labLine(
      "Excavation labour",
      "m³",
      excavationVol,
      input.labour.excavation_per_m3,
    ),
  );

  // 3. Blinding concrete. Blinding is poured across the bottom of the trench,
  // so it is exactly as wide as the trench that was dug for it. The old
  // 100 mm projection each side put blinding outside the excavation.
  const blindingVol =
    perimeter * input.foundation_width * input.blinding_thickness;
  const bMix = blindingMix(input);
  quantities.push(
    qtyLine(
      "Blinding concrete volume",
      `Perimeter × Trench width × Blinding thickness (mix ${bMix.cement}:${bMix.sand}:${bMix.granite})`,
      {
        perimeter,
        blinding_width: round(input.foundation_width),
        blinding_thickness: input.blinding_thickness,
      },
      blindingVol,
      "m³",
      concreteW,
    ),
  );
  pushConcreteMaterials(materials, "blinding", blindingVol, bMix, input);
  labour.push(
    labLine("Blinding labour", "m³", blindingVol, input.labour.blinding_per_m3),
  );

  // 4. Foundation concrete (strip footing)
  const foundationConcreteVol =
    perimeter * input.foundation_width * input.footing_thickness;
  quantities.push(
    qtyLine(
      "Foundation concrete volume",
      "Perimeter × Foundation width × Footing thickness",
      {
        perimeter,
        foundation_width: input.foundation_width,
        footing_thickness: input.footing_thickness,
      },
      foundationConcreteVol,
      "m³",
      concreteW,
    ),
  );
  pushConcreteMaterials(
    materials,
    "foundation",
    foundationConcreteVol,
    mainMix(input),
    input,
  );
  labour.push(
    labLine(
      "Concrete labour",
      "m³",
      foundationConcreteVol,
      input.labour.concrete_per_m3,
    ),
  );

  // 5. Hardcore filling, over the floor area inside the walls
  const hardcoreVol = floorArea * input.hardcore_thickness;
  quantities.push(
    qtyLine(
      "Hardcore filling volume",
      "Floor area inside walls × Hardcore thickness",
      {
        floor_area: round(floorArea),
        hardcore_thickness: input.hardcore_thickness,
      },
      hardcoreVol,
      "m³",
      input.wastage.hardcore,
    ),
  );
  materials.push(
    matLine(
      "Hardcore stone",
      "m³",
      hardcoreVol,
      input.wastage.hardcore,
      input.prices.hardcore_per_m3,
      input.prices.price_source,
    ),
  );
  labour.push(
    labLine("Hardcore labour", "m³", hardcoreVol, input.labour.hardcore_per_m3),
  );

  // 6. Compaction of hardcore
  quantities.push(
    qtyLine(
      "Compaction volume",
      "Hardcore volume (same as filling)",
      { hardcore_volume: hardcoreVol },
      hardcoreVol,
      "m³",
      0,
    ),
  );
  labour.push(
    labLine(
      "Compaction labour",
      "m³",
      hardcoreVol,
      input.labour.compaction_per_m3,
    ),
  );

  // 7. Sand filling (over hardcore, below DPM)
  const sandFillThickness = input.sand_filling_thickness ?? 0.05;
  const sandFillVol = floorArea * sandFillThickness;
  quantities.push(
    qtyLine(
      "Sand filling volume",
      `Floor area inside walls × ${Math.round(sandFillThickness * 1000)} mm`,
      { floor_area: round(floorArea), thickness: sandFillThickness },
      sandFillVol,
      "m³",
      input.wastage.sand,
    ),
  );
  materials.push(
    matLineTrips(
      "Sand (filling)",
      sandFillVol,
      input.wastage.sand,
      input.prices.sand_per_trip,
      input.prices.sand_per_m3,
      input.prices.price_source,
      input.market_code,
    ),
  );
  labour.push(
    labLine(
      "Sand filling labour",
      "m³",
      sandFillVol,
      input.labour.sand_filling_per_m3,
    ),
  );

  // Foundation blockwork geometry, shared by the backfill and the blocks.
  const courseHeight = input.block_height * 0.0254 + MORTAR_JOINT_THICKNESS;
  const dpcAboveGround =
    input.dpc_height_above_ground_m ?? DEFAULT_DPC_HEIGHT_M;
  const courses = foundationCourses(
    input.foundation_depth,
    input.blinding_thickness,
    input.footing_thickness,
    dpcAboveGround,
    courseHeight,
  );
  const foundationBlockHeight = courseHeight * courses;
  // The part of that blockwork below ground displaces soil in the trench.
  const belowGroundBlockHeight = Math.max(
    0,
    Math.min(
      foundationBlockHeight,
      input.foundation_depth -
        input.blinding_thickness -
        input.footing_thickness,
    ),
  );

  // 8. Backfilling: the trench minus everything built in it below ground.
  const extBlockBelowGroundVol =
    perimeter * belowGroundBlockHeight * input.wall_thickness;
  const backfillVol = Math.max(
    0,
    excavationVol -
      foundationConcreteVol -
      blindingVol -
      extBlockBelowGroundVol,
  );
  if (backfillVol > 0) {
    quantities.push(
      qtyLine(
        "Backfilling volume",
        "Excavation − Footing concrete − Blinding − Blockwork below ground",
        {
          excavation: round(excavationVol),
          foundation_concrete: round(foundationConcreteVol),
          blinding: round(blindingVol),
          blockwork_below_ground: round(extBlockBelowGroundVol),
        },
        backfillVol,
        "m³",
        0,
      ),
    );
    labour.push(
      labLine(
        "Backfilling labour",
        "m³",
        backfillVol,
        input.labour.backfilling_per_m3,
      ),
    );
  }

  // 9. DPC, at the length entered.
  if (input.dpc_length > 0) {
    quantities.push(
      qtyLine(
        "DPC length",
        "Entered DPC length (perimeter + internal walls is a usual figure)",
        {
          entered: input.dpc_length,
          perimeter_plus_internal: round(
            perimeter + input.internal_wall_length,
          ),
        },
        input.dpc_length,
        "m",
        0,
      ),
    );
    materials.push(
      matLine(
        "DPC roll",
        "m",
        input.dpc_length,
        0,
        input.prices.dpc_per_meter,
        input.prices.price_source,
      ),
    );
  }

  // 10a. Internal wall foundation: the same detail as the external walls.
  const includeInternalFooting =
    input.include_internal_footings !== false && input.internal_wall_length > 0;
  const internalFootingWidth = Math.min(
    input.foundation_width,
    Math.max(0.45, input.internal_wall_thickness + 0.3),
  );
  const internalExcavationVol = includeInternalFooting
    ? input.internal_wall_length * internalFootingWidth * input.foundation_depth
    : 0;
  const internalBlindingVol = includeInternalFooting
    ? input.internal_wall_length *
      internalFootingWidth *
      input.blinding_thickness
    : 0;
  const internalFoundationConcreteVol = includeInternalFooting
    ? input.internal_wall_length *
      internalFootingWidth *
      input.footing_thickness
    : 0;
  if (includeInternalFooting) {
    quantities.push(
      qtyLine(
        "Internal wall footing excavation",
        "Internal wall length × Internal footing width × Trench depth",
        {
          internal_length: input.internal_wall_length,
          footing_width: round(internalFootingWidth),
          trench_depth: input.foundation_depth,
        },
        internalExcavationVol,
        "m³",
        0,
      ),
    );
    quantities.push(
      qtyLine(
        "Internal wall footing blinding",
        "Internal wall length × Internal trench width × Blinding thickness",
        {
          internal_length: input.internal_wall_length,
          blinding_width: round(internalFootingWidth),
          blinding_thickness: input.blinding_thickness,
        },
        internalBlindingVol,
        "m³",
        concreteW,
      ),
    );
    quantities.push(
      qtyLine(
        "Internal wall footing concrete",
        "Internal wall length × Internal footing width × Footing thickness",
        {
          internal_length: input.internal_wall_length,
          footing_width: round(internalFootingWidth),
          footing_thickness: input.footing_thickness,
        },
        internalFoundationConcreteVol,
        "m³",
        concreteW,
      ),
    );
    pushConcreteMaterials(
      materials,
      "internal blinding",
      internalBlindingVol,
      bMix,
      input,
    );
    pushConcreteMaterials(
      materials,
      "internal footing",
      internalFoundationConcreteVol,
      mainMix(input),
      input,
    );
    labour.push(
      labLine(
        "Internal footing excavation labour",
        "m³",
        internalExcavationVol,
        input.labour.excavation_per_m3,
      ),
    );
    labour.push(
      labLine(
        "Internal footing blinding labour",
        "m³",
        internalBlindingVol,
        input.labour.blinding_per_m3,
      ),
    );
    labour.push(
      labLine(
        "Internal footing concrete labour",
        "m³",
        internalFoundationConcreteVol,
        input.labour.concrete_per_m3,
      ),
    );
    const intBlockBelowGroundVol =
      input.internal_wall_length *
      belowGroundBlockHeight *
      input.internal_wall_thickness;
    const internalBackfillVol = Math.max(
      0,
      internalExcavationVol -
        internalFoundationConcreteVol -
        internalBlindingVol -
        intBlockBelowGroundVol,
    );
    if (internalBackfillVol > 0) {
      quantities.push(
        qtyLine(
          "Internal wall backfilling volume",
          "Internal excavation − Internal footing − Internal blinding − Blockwork below ground",
          {
            excavation: round(internalExcavationVol),
            concrete: round(internalFoundationConcreteVol),
            blinding: round(internalBlindingVol),
            blockwork_below_ground: round(intBlockBelowGroundVol),
          },
          internalBackfillVol,
          "m³",
          0,
        ),
      );
      labour.push(
        labLine(
          "Internal footing backfilling labour",
          "m³",
          internalBackfillVol,
          input.labour.backfilling_per_m3,
        ),
      );
    }
  }

  // 10. Foundation blockwork, from the top of the footing to the DPC.
  const blocksPerM2Val = blocksPerM2(input.block_length, input.block_height);
  const extFoundationArea = perimeter * foundationBlockHeight;
  const intFoundationArea = includeInternalFooting
    ? input.internal_wall_length * foundationBlockHeight
    : 0;
  const extFoundationBlocks = extFoundationArea * blocksPerM2Val;
  const intFoundationBlocks = intFoundationArea * blocksPerM2Val;
  quantities.push(
    qtyLine(
      "Foundation blocks",
      "Foundation wall area × Blocks per m²; courses = ⌈(trench depth − blinding − footing + DPC height) ÷ course height⌉",
      {
        wall_area: round(extFoundationArea + intFoundationArea),
        blocks_per_m2: round(blocksPerM2Val, 3),
        courses,
        course_height: round(courseHeight, 3),
        dpc_above_ground: dpcAboveGround,
      },
      extFoundationBlocks + intFoundationBlocks,
      "pcs",
      input.wastage.blocks,
    ),
  );
  materials.push(
    matLine(
      "Blocks (foundation)",
      "pcs",
      extFoundationBlocks,
      input.wastage.blocks,
      input.prices.block_per_piece,
      input.prices.price_source,
    ),
  );
  if (intFoundationBlocks > 0) {
    materials.push(
      matLine(
        "Blocks (internal foundation)",
        "pcs",
        intFoundationBlocks,
        input.wastage.blocks,
        internalBlockPrice(input),
        input.prices.price_source,
      ),
    );
  }

  // Mortar for foundation blockwork, by the same joint rule as the walls.
  const foundationMortarVol =
    extFoundationArea *
      mortarPerM2(
        input.wall_thickness,
        input.block_length,
        input.block_height,
      ) +
    intFoundationArea *
      mortarPerM2(
        input.internal_wall_thickness,
        input.block_length,
        input.block_height,
      );
  const foundMortarMats = mortarToMaterials(
    foundationMortarVol,
    input.mortar_mix_cement,
    input.mortar_mix_sand,
    bagKg(input),
  );
  materials.push(
    matLine(
      "Cement (foundation mortar)",
      "bags",
      foundMortarMats.cement_bags,
      input.wastage.cement,
      input.prices.cement_per_bag,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Sand (foundation mortar)",
      foundMortarMats.sand_m3,
      input.wastage.sand,
      input.prices.sand_per_trip,
      input.prices.sand_per_m3,
      input.prices.price_source,
      input.market_code,
    ),
  );

  // Concrete filling the cores of the hollow blocks below DPC.
  if (input.fill_foundation_block_cores !== false) {
    const coreFillVol =
      (extFoundationArea * input.wall_thickness +
        intFoundationArea * input.internal_wall_thickness) *
      HOLLOW_BLOCK_CORE_FRACTION;
    if (coreFillVol > 0) {
      quantities.push(
        qtyLine(
          "Block core fill concrete",
          `Foundation blockwork volume × ${HOLLOW_BLOCK_CORE_FRACTION} (hollow cores)`,
          {
            blockwork_volume: round(
              extFoundationArea * input.wall_thickness +
                intFoundationArea * input.internal_wall_thickness,
            ),
            core_fraction: HOLLOW_BLOCK_CORE_FRACTION,
          },
          coreFillVol,
          "m³",
          concreteW,
        ),
      );
      pushConcreteMaterials(
        materials,
        "block core fill",
        coreFillVol,
        mainMix(input),
        input,
      );
      labour.push(
        labLine(
          "Block core fill labour",
          "m³",
          coreFillVol,
          input.labour.concrete_per_m3,
        ),
      );
    }
  }

  labour.push(
    labLine(
      "Blockwork labour (foundation)",
      "blocks",
      extFoundationBlocks + intFoundationBlocks,
      input.labour.blockwork_per_block,
    ),
  );

  const materialsTotal = materials.reduce((s, m) => s + m.total_cost, 0);
  const labourTotal = labour.reduce((s, l) => s + l.total_cost, 0);

  return {
    stage: "site_preparation",
    stage_label: "Site & Foundation",
    quantities,
    materials,
    labour,
    materials_total: round(materialsTotal),
    labour_total: round(labourTotal),
    stage_total: round(materialsTotal + labourTotal),
  };
}

// ── Stage B: Ground Floor ──

function calcGroundFloor(input: BuildToRoofInput): StageResult {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];

  const floorArea = internalFloorArea(input);

  // Sand filling over the hardcore is calculated ONCE, in the Site &
  // Foundation stage. Oversite concrete is cast between the walls.
  const slabThickness = input.slab_thickness_m ?? DEFAULT_SLAB_THICKNESS_M;
  const slabThicknessSource =
    input.slab_thickness_m === undefined ? "default" : "entered";
  const slabVol = floorArea * slabThickness;
  quantities.push(
    qtyLine(
      "Ground floor concrete volume",
      `Floor area inside walls × Slab thickness (${Math.round(slabThickness * 1000)} mm, ${slabThicknessSource})`,
      { floor_area: round(floorArea), slab_thickness: slabThickness },
      slabVol,
      "m³",
      input.wastage.concrete,
    ),
  );
  pushConcreteMaterials(
    materials,
    "ground floor",
    slabVol,
    mainMix(input),
    input,
  );
  labour.push(
    labLine(
      "Concrete labour (ground floor)",
      "m³",
      slabVol,
      input.labour.concrete_per_m3,
    ),
  );

  // DPM under the slab follows the slab.
  if (slabVol > 0) {
    materials.push(
      matLine(
        "DPM membrane",
        "m²",
        floorArea,
        MEMBRANE_LAP_PERCENT,
        input.prices.dpm_per_m2,
        input.prices.price_source,
      ),
    );
  }

  const materialsTotal = materials.reduce((s, m) => s + m.total_cost, 0);
  const labourTotal = labour.reduce((s, l) => s + l.total_cost, 0);

  return {
    stage: "ground_floor",
    stage_label: "Ground Floor",
    quantities,
    materials,
    labour,
    materials_total: round(materialsTotal),
    labour_total: round(labourTotal),
    stage_total: round(materialsTotal + labourTotal),
  };
}

// ── Stage C: Wall Construction ──

/** Maximum spacing of assumed perimeter columns (m). */
export const ASSUMED_COLUMN_SPACING_M = 3.6;
/** Bearing of an assumed lintel past each side of its opening (m). */
export const LINTEL_BEARING_M = 0.15;

/**
 * The frame the estimate prices. An engineer's schedule is used as entered.
 * Without one, a typical RC frame is assumed and labelled as assumed: a column
 * at every corner and at no more than 3.6 m along each wall, a ring beam
 * round the perimeter on every floor, and a lintel over every opening.
 */
export function resolveFrameMembers(input: BuildToRoofInput): {
  members: StructuralMemberInput[];
  assumed: boolean;
} {
  const entered = input.structural_members ?? [];
  if (entered.length > 0) return { members: entered, assumed: false };

  const t = Math.max(0.225, input.wall_thickness);
  const floors = Math.max(1, input.number_of_floors);
  const height = input.floor_to_floor_height * floors;
  const intermediate = (side: number) =>
    Math.max(0, Math.ceil(side / ASSUMED_COLUMN_SPACING_M) - 1);
  const columns =
    4 +
    2 * intermediate(input.building_length) +
    2 * intermediate(input.building_width);
  const perimeter = 2 * (input.building_length + input.building_width);

  const members: StructuralMemberInput[] = [
    {
      id: "assumed-columns",
      type: "column",
      label: "Columns (assumed)",
      length: height,
      width: t,
      depth: t,
      quantity: columns,
      bar_diameter_mm: 12,
      bar_count_main: 4,
      link_diameter_mm: 8,
      bar_count_links: 5,
      cover_mm: 25,
    },
    {
      id: "assumed-ring-beam",
      type: "ring_beam",
      label: "Ring beam (assumed)",
      length: perimeter,
      width: t,
      depth: 0.225,
      quantity: floors,
      bar_diameter_mm: 12,
      bar_count_main: 4,
      link_diameter_mm: 8,
      bar_count_links: 5,
      cover_mm: 25,
    },
  ];

  const schedule = normaliseOpenings(
    input.openingGroups ?? input.openings ?? [],
    { metres: !input.openingGroups },
  );
  schedule.groups.forEach((g, i) => {
    if (!(g.count > 0)) return;
    const internal = g.category === "internal_door";
    members.push({
      id: `assumed-lintel-${i}`,
      type: "lintel",
      label: `Lintel over ${(g.label || g.category.replace(/_/g, " ")).toLowerCase()} (assumed)`,
      length: g.widthMm / 1000 + 2 * LINTEL_BEARING_M,
      width: internal ? input.internal_wall_thickness : t,
      depth: 0.15,
      quantity: g.count,
      bar_diameter_mm: 12,
      bar_count_main: 4,
      link_diameter_mm: 8,
      bar_count_links: 4,
      cover_mm: 25,
    });
  });
  return { members, assumed: true };
}

/**
 * Wall face taken up by concrete: blocks are not laid where a column, beam or
 * lintel is cast. Columns show their width over their height; beams and
 * lintels their length over their depth. Ground beams sit below DPC and slabs
 * are not in the wall.
 */
function frameFaceArea(
  members: StructuralMemberInput[],
  internalWallThickness: number,
  assumed: boolean,
): { external: number; internal: number } {
  let external = 0;
  let internal = 0;
  for (const m of members) {
    let face = 0;
    if (m.type === "column") face = m.width * m.length * m.quantity;
    else if (
      m.type === "ring_beam" ||
      m.type === "lintel" ||
      m.type === "suspended_beam"
    )
      face = m.length * m.depth * m.quantity;
    if (face <= 0) continue;
    // Assumed lintels over internal doors are as thick as the partition.
    if (
      assumed &&
      m.type === "lintel" &&
      m.width === internalWallThickness &&
      m.id.startsWith("assumed-lintel-") &&
      /door/.test(m.label) &&
      !/entrance/.test(m.label)
    ) {
      internal += face;
    } else {
      external += face;
    }
  }
  return { external, internal };
}

/**
 * Wall area above the eaves that the roof shape adds: gable-end triangles,
 * the high wall and side triangles of a mono-pitch, or a flat roof's parapet.
 */
export function roofWallArea(input: BuildToRoofInput): {
  area: number;
  basis: string;
} {
  if (input.roof_measured) {
    return {
      area: Math.max(0, input.roof_measured.wall_above_eaves_m2),
      basis:
        input.roof_type === "flat"
          ? `Parapet round the wall line, measured from ${input.roof_measured.source}`
          : `Gable and high walls at the wall line, measured from ${input.roof_measured.source}`,
    };
  }
  const tan = Math.tan((input.roof_pitch_degrees * Math.PI) / 180);
  const L = input.building_length;
  const W = input.building_width;
  if (input.roof_type === "gable" || input.roof_type === "custom") {
    const rise = (W / 2) * tan;
    return {
      area: W * rise,
      basis: "2 gable triangles × ½ × Width × rise (Width/2 × tan pitch)",
    };
  }
  if (input.roof_type === "mono_pitch") {
    const rise = W * tan;
    return {
      area: L * rise + W * rise,
      basis: "High wall Length × rise + 2 side triangles × ½ × Width × rise",
    };
  }
  if (input.roof_type === "flat") {
    const h = input.parapet_height_m ?? DEFAULT_PARAPET_HEIGHT_M;
    return {
      area: 2 * (L + W) * Math.max(0, h),
      basis: `Perimeter × parapet height (${h} m)`,
    };
  }
  return { area: 0, basis: "Hip roof: no wall above the eaves" };
}

/** Parapet height for a flat roof when none is entered (m). */
export const DEFAULT_PARAPET_HEIGHT_M = 0.6;

function calcWalls(input: BuildToRoofInput): StageResult {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];

  const perimeter = 2 * (input.building_length + input.building_width);
  const wallHeight = input.floor_to_floor_height * input.number_of_floors;

  const roofWall = roofWallArea(input);
  const externalGrossArea = perimeter * wallHeight + roofWall.area;
  const internalRunArea = input.internal_wall_length * wallHeight;
  // Face counted in the run but never built (low partitions, plain openings),
  // never more than the run itself.
  const internalVoidArea = Math.min(
    internalRunArea,
    Math.max(0, input.internal_wall_void_area ?? 0),
  );
  const internalGrossArea = internalRunArea - internalVoidArea;

  // A structural wall deducts an opening in full. Internal doors are in the
  // partitions; windows and entrance doors are in the external walls.
  const openingSchedule = normaliseOpenings(
    input.openingGroups ?? input.openings ?? [],
    { metres: !input.openingGroups },
  );
  const internalOpenings = structuralDeduction(
    openingSchedule.groups.filter((g) => g.category === "internal_door"),
  ).deductionM2;
  const externalOpenings = structuralDeduction(
    openingSchedule.groups.filter((g) => g.category !== "internal_door"),
  ).deductionM2;

  const frame = resolveFrameMembers(input);
  const frameFace = frameFaceArea(
    frame.members,
    input.internal_wall_thickness,
    frame.assumed,
  );

  const netExternal = Math.max(
    0,
    externalGrossArea - externalOpenings - frameFace.external,
  );
  const netInternal = Math.max(
    0,
    internalGrossArea - internalOpenings - frameFace.internal,
  );
  const netWallArea = netExternal + netInternal;

  quantities.push(
    qtyLine(
      "External wall gross area",
      "Perimeter × Wall height × Floors",
      { perimeter, wall_height: wallHeight, floors: input.number_of_floors },
      perimeter * wallHeight,
      "m²",
      0,
    ),
  );
  if (roofWall.area > 0) {
    quantities.push(
      qtyLine(
        input.roof_type === "flat" ? "Parapet wall area" : "Gable wall area",
        roofWall.basis,
        {
          width: input.building_width,
          length: input.building_length,
          pitch: input.roof_pitch_degrees,
        },
        roofWall.area,
        "m²",
        0,
      ),
    );
  }
  quantities.push(
    qtyLine(
      "Internal wall gross area",
      internalVoidArea > 0
        ? "Internal wall length × Wall height × Floors − Unbuilt internal wall face"
        : "Internal wall length × Wall height × Floors",
      internalVoidArea > 0
        ? {
            internal_length: input.internal_wall_length,
            wall_height: wallHeight,
            unbuilt_face: internalVoidArea,
          }
        : {
            internal_length: input.internal_wall_length,
            wall_height: wallHeight,
          },
      internalGrossArea,
      "m²",
      0,
    ),
  );
  quantities.push(
    qtyLine(
      "Opening deductions",
      "Σ (width × height × count): windows and entrance doors from external walls, internal doors from partitions",
      {
        external_openings: round(externalOpenings),
        internal_openings: round(internalOpenings),
      },
      -(externalOpenings + internalOpenings),
      "m²",
      0,
    ),
  );
  quantities.push(
    qtyLine(
      "Concrete frame deductions",
      "Columns (width × height) + beams and lintels (length × depth) inside the walls",
      {
        external: round(frameFace.external),
        internal: round(frameFace.internal),
      },
      -(frameFace.external + frameFace.internal),
      "m²",
      0,
    ),
  );
  quantities.push(
    qtyLine(
      "Net wall area",
      "External + Internal − Openings − Concrete frame",
      {
        external: round(netExternal),
        internal: round(netInternal),
      },
      netWallArea,
      "m²",
      0,
    ),
  );

  const blocksM2 = blocksPerM2(input.block_length, input.block_height);
  const externalBlocks = netExternal * blocksM2;
  const internalBlocks = netInternal * blocksM2;
  quantities.push(
    qtyLine(
      "Blocks required",
      "Net wall area × Blocks per m²",
      { net_area: round(netWallArea), blocks_per_m2: round(blocksM2, 3) },
      externalBlocks + internalBlocks,
      "pcs",
      input.wastage.blocks,
    ),
  );
  materials.push(
    matLine(
      "Blocks (walls)",
      "pcs",
      externalBlocks,
      input.wastage.blocks,
      input.prices.block_per_piece,
      input.prices.price_source,
    ),
  );
  if (internalBlocks > 0) {
    materials.push(
      matLine(
        "Blocks (internal walls)",
        "pcs",
        internalBlocks,
        input.wastage.blocks,
        internalBlockPrice(input),
        input.prices.price_source,
      ),
    );
  }

  // Mortar follows the joints through each wall's own thickness.
  const mortarVol =
    netExternal *
      mortarPerM2(
        input.wall_thickness,
        input.block_length,
        input.block_height,
      ) +
    netInternal *
      mortarPerM2(
        input.internal_wall_thickness,
        input.block_length,
        input.block_height,
      );
  const mortarMats = mortarToMaterials(
    mortarVol,
    input.mortar_mix_cement,
    input.mortar_mix_sand,
    bagKg(input),
  );
  materials.push(
    matLine(
      "Cement (wall mortar)",
      "bags",
      mortarMats.cement_bags,
      input.wastage.cement,
      input.prices.cement_per_bag,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Sand (wall mortar)",
      mortarMats.sand_m3,
      input.wastage.sand,
      input.prices.sand_per_trip,
      input.prices.sand_per_m3,
      input.prices.price_source,
      input.market_code,
    ),
  );

  labour.push(
    labLine(
      "Blockwork labour",
      "blocks",
      externalBlocks + internalBlocks,
      input.labour.blockwork_per_block,
    ),
  );

  const materialsTotal = materials.reduce((s, m) => s + m.total_cost, 0);
  const labourTotal = labour.reduce((s, l) => s + l.total_cost, 0);

  return {
    stage: "walls",
    stage_label: "Wall Construction",
    quantities,
    materials,
    labour,
    materials_total: round(materialsTotal),
    labour_total: round(labourTotal),
    stage_total: round(materialsTotal + labourTotal),
  };
}

// ── Stage D: Structural Frame ──

/** Formwork uses before it is scrapped, when none is entered. */
export const DEFAULT_FORMWORK_REUSES = 3;

function calcStructuralFrame(input: BuildToRoofInput): StageResult {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];

  const frame = resolveFrameMembers(input);
  const members = frame.members;
  if (members.length === 0) {
    return {
      stage: "structural_frame",
      stage_label: "Structural Frame",
      quantities,
      materials,
      labour,
      materials_total: 0,
      labour_total: 0,
      stage_total: 0,
    };
  }

  let totalConcreteVol = 0;
  let totalFormworkArea = 0;

  for (const member of members) {
    const vol = member.length * member.width * member.depth * member.quantity;
    totalConcreteVol += vol;

    // Formwork on the faces that are actually shuttered.
    let formwork: number;
    let formworkBasis: string;
    const L = round(member.length, 3);
    const Wd = round(member.width, 3);
    const D = round(member.depth, 3);
    if (member.type === "column") {
      formwork =
        member.length * 2 * (member.width + member.depth) * member.quantity;
      formworkBasis = `${L} × 2 × (${Wd} + ${D}) × ${member.quantity}`;
    } else if (member.type === "slab") {
      formwork = member.length * member.width * member.quantity;
      formworkBasis = `${L} × ${Wd} × ${member.quantity}`;
    } else {
      formwork =
        member.length * (member.width + 2 * member.depth) * member.quantity;
      formworkBasis = `${L} × (${Wd} + 2 × ${D}) × ${member.quantity}`;
    }
    totalFormworkArea += formwork;
    quantities.push(
      qtyLine(
        `${member.label}, formwork`,
        formworkBasis,
        {
          length: member.length,
          width: member.width,
          depth: member.depth,
          quantity: member.quantity,
        },
        formwork,
        "m²",
        0,
      ),
    );

    quantities.push(
      qtyLine(
        `${member.label}, concrete`,
        `${L} × ${Wd} × ${D} × ${member.quantity}`,
        {
          length: member.length,
          width: member.width,
          depth: member.depth,
          quantity: member.quantity,
        },
        vol,
        "m³",
        input.wastage.concrete,
      ),
    );
  }

  pushConcreteMaterials(
    materials,
    "structural",
    totalConcreteVol,
    frameMix(input),
    input,
  );

  const stockLengthM = resolveRebarStockLength(
    input.market_code ?? "NG",
  ).lengthM;
  const rebarBreakdown = buildReinforcementBreakdown(
    members,
    input.wastage.reinforcement,
    input.prices,
    stockLengthM,
    { footingThicknessM: input.footing_thickness },
  );
  const rebarTonnes = rebarBreakdown.total_weight_tonnes;

  for (const item of rebarBreakdown.items) {
    materials.push({
      label: item.label,
      unit: "lengths",
      // Net length ÷ the market's stock length; wastage is in the purchase.
      base_quantity: round(item.base_length_m / stockLengthM),
      wastage_percent: input.wastage.reinforcement,
      final_quantity: item.standard_lengths,
      unit_price: item.unit_price,
      total_cost: item.total_cost,
      price_source: input.prices.price_source,
    });
  }

  materials.push(
    matLine(
      "Binding wire",
      "kg",
      rebarBreakdown.binding_wire_kg,
      0,
      input.prices.binding_wire_per_kg,
      input.prices.price_source,
    ),
  );

  // Formwork is struck and used again, so material is bought for the area
  // divided by the number of uses.
  const reuses = Math.max(
    1,
    Math.round(input.formwork_reuses ?? DEFAULT_FORMWORK_REUSES),
  );
  const formworkWastage = input.wastage.formwork ?? 10;
  materials.push(
    matLine(
      `Formwork (${reuses} use${reuses === 1 ? "" : "s"})`,
      "m²",
      totalFormworkArea / reuses,
      formworkWastage,
      input.prices.formwork_per_m2,
      input.prices.price_source,
    ),
  );

  labour.push(
    labLine(
      "Concrete labour (structural)",
      "m³",
      totalConcreteVol,
      input.labour.concrete_per_m3,
    ),
  );
  labour.push(
    labLine(
      "Reinforcement labour",
      "tonnes",
      rebarTonnes,
      input.labour.reinforcement_per_tonne,
    ),
  );
  labour.push(
    labLine(
      "Formwork labour",
      "m²",
      totalFormworkArea,
      input.labour.formwork_per_m2,
    ),
  );

  const materialsTotal = materials.reduce((s, m) => s + m.total_cost, 0);
  const labourTotal = labour.reduce((s, l) => s + l.total_cost, 0);

  return {
    stage: "structural_frame",
    stage_label: frame.assumed
      ? "Structural Frame (assumed, no engineer's schedule)"
      : "Structural Frame",
    quantities,
    materials,
    labour,
    materials_total: round(materialsTotal),
    labour_total: round(labourTotal),
    stage_total: round(materialsTotal + labourTotal),
    reinforcement_breakdown: rebarBreakdown,
  };
}

// ── Stage D2: Suspended floors and stairs ──

/**
 * Whether the run gets an RC suspended slab and stair, and why not if not.
 * Only an RC-frame building is costed with them by default: a timber, light
 * steel or cavity-wall house normally has joisted upper floors, which its
 * typology assembly covers.
 */
function suspendedFloorPlan(
  input: BuildToRoofInput,
  typology: StructuralTypologyType,
): { apply: boolean; note: string | null } {
  const floors = Math.floor(input.number_of_floors ?? 1);
  if (floors < 2) return { apply: false, note: null };
  const system = input.suspended_floors?.system;
  if (system === "exclude") {
    return {
      apply: false,
      note: `Suspended floors and stairs excluded by request: ${floors - 1} upper floor${floors > 2 ? "s" : ""} and stair${floors > 2 ? "s" : ""} are not costed.`,
    };
  }
  if (system === "rc_slab" || typology === "rc_frame_block_infill") {
    return { apply: true, note: null };
  }
  return {
    apply: false,
    note: `Upper floors and stairs follow the ${typology.replace(/_/g, " ")} typology (joisted floors), so no RC suspended slab or concrete stair is costed in the core stages. Set suspended_floors.system to "rc_slab" for a concrete upper floor.`,
  };
}

function calcSuspendedFloors(input: BuildToRoofInput): {
  stage: StageResult;
  takeoff: SuspendedFloorStairResult;
} {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];
  const market = input.market_code ?? "NG";
  const takeoff = calculateSuspendedFloorAndStair({
    marketCode: market,
    floorLengthM: input.building_length,
    floorWidthM: input.building_width,
    suspendedFloors: Math.floor(input.number_of_floors) - 1,
    floorToFloorM: input.floor_to_floor_height,
    stairWidthM: input.suspended_floors?.stair_width_m,
    maxPanelSpanM: input.suspended_floors?.max_panel_span_m,
    concreteGrade: input.suspended_floors?.concrete_grade,
    concreteWastePercent: input.wastage.concrete,
    rebarWastePercent: input.wastage.reinforcement,
  });
  const { totals, slab, stair, floors } = takeoff;
  const source = input.prices.price_source;

  quantities.push(
    qtyLine(
      "Suspended slab concrete",
      `${floors} floor(s) × ${slab.netAreaM2} m² net × ${slab.thicknessMm / 1000} m`,
      { floors, net_area: slab.netAreaM2, thickness: slab.thicknessMm / 1000 },
      floors * slab.perFloor.concreteM3,
      "m³",
      0,
    ),
    qtyLine(
      "Stair concrete (waist, steps, half landing)",
      `${floors} stair(s) × ${stair.layout.risers} risers of ${stair.layout.riserMm} mm, ${stair.layout.goingMm} mm going, ${stair.layout.waistMm} mm waist`,
      { stairs: floors, risers: stair.layout.risers },
      floors * stair.perStair.concreteM3,
      "m³",
      0,
    ),
    qtyLine(
      "Props under the slab and stair soffits (hire)",
      "one prop per 1.2 × 1.2 m of soffit, reused floor to floor",
      { props: totals.props },
      totals.props,
      "pcs",
      0,
    ),
  );

  if (totals.cementBags !== null) {
    materials.push(
      matLine(
        `Cement, ${totals.cementBagKg} kg bags (slab and stair)`,
        "bags",
        totals.cementBags,
        0,
        input.prices.cement_per_bag,
        source,
      ),
      matLineTrips(
        "Sand (slab and stair)",
        totals.sandM3 ?? 0,
        0,
        input.prices.sand_per_trip,
        input.prices.sand_per_m3,
        source,
        input.market_code,
      ),
      matLineTrips(
        "Granite (slab and stair)",
        totals.aggregateM3 ?? 0,
        0,
        input.prices.granite_per_trip,
        input.prices.granite_per_m3,
        source,
        input.market_code,
      ),
    );
  } else {
    materials.push(
      matLine(
        `Ready-mixed concrete ${takeoff.concrete.gradeLabel} (slab and stair)`,
        "m³",
        totals.concreteOrderM3,
        0,
        0,
        "No ready-mixed concrete price in this book; enter your supplier's rate",
      ),
    );
  }
  const stockM = totals.rebar[0]?.stockLengthM ?? 12;
  for (const bar of totals.rebar) {
    const unitPrice = getRebarPriceForDiameter(
      bar.diameterMm,
      input.prices,
      stockM,
    );
    materials.push({
      label: `${bar.diameterMm}mm bars (slab and stair)`,
      unit: "lengths",
      base_quantity: round(bar.lengthM / bar.stockLengthM),
      wastage_percent: input.wastage.reinforcement,
      final_quantity: bar.stockLengths,
      unit_price: unitPrice,
      total_cost: round(bar.stockLengths * unitPrice),
      price_source: source,
    });
  }
  materials.push(
    matLine(
      "Binding wire (slab and stair)",
      "kg",
      totals.bindingWireKg,
      0,
      input.prices.binding_wire_per_kg,
      source,
    ),
    matLine(
      "Formwork (slab soffit and edges, stair soffit, risers and sides)",
      "m²",
      totals.formworkM2,
      10,
      input.prices.formwork_per_m2,
      source,
    ),
  );

  // Props were quantified and then left out of the money, because the stage had
  // no rate to apply. A market that hires is charged by the week; one that buys
  // (Nigeria) is charged per piece. Hire wins when both exist, since the
  // quantity is a hire count. With neither, the quantity still shows and the
  // line is simply absent rather than priced at an invented rate.
  const propsHireWeekly = input.prices.props_hire_per_piece_week ?? 0;
  const propsPurchase = input.prices.props_per_piece ?? 0;
  if (propsHireWeekly > 0) {
    const weeks = Math.max(1, input.props_hire_weeks ?? 4);
    materials.push({
      label: `Props hire (slab and stair soffits, ${weeks} weeks)`,
      unit: "piece-weeks",
      base_quantity: totals.props,
      wastage_percent: 0,
      final_quantity: totals.props * weeks,
      unit_price: round(propsHireWeekly),
      total_cost: round(totals.props * weeks * propsHireWeekly),
      price_source: source,
    });
  } else if (propsPurchase > 0) {
    materials.push({
      label: "Props, adjustable steel (slab and stair soffits, bought)",
      unit: "pieces",
      base_quantity: totals.props,
      wastage_percent: 0,
      final_quantity: totals.props,
      unit_price: round(propsPurchase),
      total_cost: round(totals.props * propsPurchase),
      price_source: source,
    });
  }

  labour.push(
    labLine(
      "Concrete labour (slab and stair)",
      "m³",
      totals.concreteM3,
      input.labour.concrete_per_m3,
    ),
    labLine(
      "Reinforcement labour (slab and stair)",
      "tonnes",
      totals.rebarMassKg / 1000,
      input.labour.reinforcement_per_tonne,
    ),
    labLine(
      "Formwork labour (slab and stair)",
      "m²",
      totals.formworkM2,
      input.labour.formwork_per_m2,
    ),
  );

  const materialsTotal = materials.reduce((s, m) => s + m.total_cost, 0);
  const labourTotal = labour.reduce((s, l) => s + l.total_cost, 0);
  return {
    stage: {
      stage: "suspended_floors",
      stage_label: "Suspended Floors & Stairs",
      quantities,
      materials,
      labour,
      materials_total: round(materialsTotal),
      labour_total: round(labourTotal),
      stage_total: round(materialsTotal + labourTotal),
    },
    takeoff,
  };
}

// ── Stage E: Roofing ──

function calcRoofing(input: BuildToRoofInput): StageResult {
  if (input.roof_measured)
    return calcMeasuredRoofing(input, input.roof_measured);
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];

  const roofArea = calculateRoofArea(
    input.building_length,
    input.building_width,
    input.roof_pitch_degrees,
    input.roof_overhang,
    input.roof_type,
  );

  // FIX: roof area quantity shows 0% wastage (wastage is on sheets, not on area)
  quantities.push(
    qtyLine(
      "Roof surface area",
      "(L + 2×overhang) × (W + 2×overhang) / cos(pitch)",
      {
        length: input.building_length,
        width: input.building_width,
        pitch: input.roof_pitch_degrees,
        overhang: input.roof_overhang,
      },
      roofArea,
      "m²",
      0,
    ),
  );

  // Sheet count. Fixed-panel materials (GI, stone coated, shingle) are counted
  // by area because a panel is a fixed size. Long-span aluminium is not: it is
  // ordered by the metre and cut to the slope length, so the count is the
  // number of 0.9 m cover widths across each slope. Counting it by a 1.5 m²
  // "sheet" gave 134 pieces for a 200 m² roof where 36 cut sheets cover it.
  const pitchRad = (input.roof_pitch_degrees * Math.PI) / 180;
  const eaveLength = input.building_length + 2 * input.roof_overhang;
  const eaveWidth = input.building_width + 2 * input.roof_overhang;
  const roofingMaterial = normalizeRoofingMaterial(input.roofing_material);
  const isLongSpan = roofingMaterial === "long_span_aluminium";
  let slopeLengthForSheets = 0;
  let sheetCount: number;
  let sheetCoverage: number;
  if (isLongSpan && input.roof_type !== "flat") {
    // A hip roof's ridge runs along the longer eave (decomposeRoofPlanes):
    // on a building wider than it is long the long slopes run along the
    // width. Counting along the length there cut every sheet too long.
    const isHip = input.roof_type === "hip";
    const alongRidge = isHip ? Math.max(eaveLength, eaveWidth) : eaveLength;
    const acrossRidge = isHip ? Math.min(eaveLength, eaveWidth) : eaveWidth;
    const acrossSlope =
      input.roof_type === "mono_pitch" ? acrossRidge : acrossRidge / 2;
    slopeLengthForSheets = acrossSlope / Math.cos(pitchRad);
    const sheetsPerSlope = Math.ceil(alongRidge / LONG_SPAN_COVER_WIDTH_M);
    const hipEndSheets = isHip
      ? 2 * Math.ceil(acrossRidge / 2 / LONG_SPAN_COVER_WIDTH_M)
      : 0;
    const slopeCount = input.roof_type === "mono_pitch" ? 1 : 2;
    sheetCount = slopeCount * sheetsPerSlope + hipEndSheets;
    sheetCoverage = LONG_SPAN_COVER_WIDTH_M * slopeLengthForSheets;
    quantities.push(
      qtyLine(
        "Sheet linear metres",
        "Sheets × Slope length (eave to ridge, includes overhang)",
        {
          sheets: sheetCount,
          slope_length: round(slopeLengthForSheets),
          cover_width: LONG_SPAN_COVER_WIDTH_M,
        },
        round(sheetCount * slopeLengthForSheets),
        "m",
        0,
      ),
    );
  } else {
    sheetCoverage = getSheetCoverage(roofingMaterial);
    sheetCount = roofingSheetsCount(roofArea, sheetCoverage);
  }
  quantities.push(
    qtyLine(
      "Roofing sheets",
      isLongSpan
        ? `ceil(Slope width / ${LONG_SPAN_COVER_WIDTH_M}m cover) per slope, cut to ${round(slopeLengthForSheets)} m, ${input.roofing_material}`
        : `ceil(Roof area / ${sheetCoverage}m² per sheet), ${input.roofing_material}`,
      {
        roof_area: roofArea,
        coverage: sheetCoverage,
        material: input.roofing_material as unknown as number,
      },
      sheetCount,
      "pcs",
      input.wastage.roofing_sheets,
    ),
  );
  // Purchase quantity: wastage is applied to the MEASURED AREA first, then
  // ONE purchase rounding to whole sheets (ceil(count × 1.05) would compound
  // two roundings and over-order).
  const purchaseSheets = isLongSpan
    ? Math.ceil(sheetCount * (1 + input.wastage.roofing_sheets / 100))
    : Math.ceil(
        applyWastage(roofArea, input.wastage.roofing_sheets) / sheetCoverage,
      );
  // Audit item 2. The reference sheet price is a 1.5 m² panel price (the NG
  // survey is ₦6,500/m² × 1.5 m²), but a long-span piece is a length cut to
  // the slope, about 0.9 m × 4-6 m. Charging the panel price per cut length
  // undercharged the roof by roughly 60%. A long-span length is now priced per
  // running metre: the entered per-metre price when given, otherwise the
  // panel price converted through its 1.5 m² reference area to the 0.9 m
  // cover width. Fixed panels keep the per-piece price.
  const purchasedArea = purchaseSheets * sheetCoverage;
  // Long span is cut to the slope, so a "piece" is a different size on every
  // roof. With a per-m² price it is charged on the cover area of the lengths
  // ordered; a per-piece price only fits fixed panels.
  const sheetUnitPrice =
    isLongSpan && input.roof_type !== "flat"
      ? longSpanPricePerM2(input.prices) * sheetCoverage
      : input.prices.roofing_sheet_per_piece;
  materials.push({
    label: "Roofing sheets",
    unit: "pcs",
    base_quantity: round(sheetCount),
    wastage_percent: input.wastage.roofing_sheets,
    final_quantity: purchaseSheets,
    unit_price: round(sheetUnitPrice),
    total_cost: round(purchaseSheets * round(sheetUnitPrice)),
    price_source: input.prices.price_source,
  });

  // Ridge caps
  const ridgeLength = calculateRidgeLength(
    input.building_length,
    input.building_width,
    input.roof_type,
    input.roof_overhang,
  );
  quantities.push(
    qtyLine(
      "Ridge cap length",
      "Gable: L + 2×overhang · Hip: |L − W|",
      {
        roof_type: input.roof_type as unknown as number,
        length: input.building_length,
        width: input.building_width,
        overhang: input.roof_overhang,
      },
      ridgeLength,
      "m",
      TRIM_WASTAGE_PERCENT,
    ),
  );
  if (ridgeLength > 0) {
    materials.push(
      matLine(
        "Ridge caps",
        "m",
        ridgeLength,
        TRIM_WASTAGE_PERCENT,
        input.prices.ridge_cap_per_meter,
        input.prices.price_source,
      ),
    );
  }

  // Hip accessories (for hip roofs)
  if (input.roof_type === "hip") {
    const hipLength = calculateHipLength(
      input.building_length,
      input.building_width,
      input.roof_pitch_degrees,
      input.roof_overhang,
    );
    quantities.push(
      qtyLine(
        "Hip accessory length",
        "4 × (min(L,W)/2 + overhang) × √(2 + tan²(pitch))",
        {
          length: input.building_length,
          width: input.building_width,
          pitch: input.roof_pitch_degrees,
          overhang: input.roof_overhang,
        },
        hipLength,
        "m",
        TRIM_WASTAGE_PERCENT,
      ),
    );
    materials.push(
      matLine(
        "Hip accessories",
        "m",
        hipLength,
        TRIM_WASTAGE_PERCENT,
        input.prices.ridge_cap_per_meter,
        input.prices.price_source,
      ),
    );
  }

  // Timber: rafters and purlins, then the rest of the carcass part by part.
  const timber = summariseTimberFraming(
    roofArea,
    input.building_length,
    input.building_width,
    input.roof_pitch_degrees,
    input.roof_overhang,
    input.roof_type,
  );
  const timberM = timber.totalM;
  quantities.push(
    qtyLine(
      "Timber (rafters + purlins)",
      timber.rafterRuns > 0 && timber.purlinPlanes > 0
        ? `Rafters at ${timber.rafterSpacingM} m centres (${timber.rafterRuns} rafter runs, ${timber.rafterLengthM} m) + purlins at ${PURLIN_SPACING_M} m along the slope (${timber.purlinRowsPerPlane} rows on ${timber.purlinPlanes} plane(s), ${timber.purlinLengthM} m)`
        : `Joists at ${timber.rafterSpacingM} m centres (${timber.rafterRuns} joists, ${timber.rafterLengthM} m)`,
      {
        roof_area: roofArea,
        rafter_spacing_m: timber.rafterSpacingM,
        purlin_rows: timber.purlinRowsPerPlane,
      },
      timberM,
      "m",
      input.wastage.timber,
    ),
  );
  materials.push(
    matLine(
      input.roof_type === "flat"
        ? "Timber 2×4 (joists)"
        : "Timber 2×4 (rafters and purlins)",
      "m",
      timberM,
      input.wastage.timber,
      input.prices.timber_per_m,
      input.prices.price_source,
    ),
  );
  const timber2x6Price =
    input.prices.timber_2x6_per_m && input.prices.timber_2x6_per_m > 0
      ? input.prices.timber_2x6_per_m
      : input.prices.timber_per_m * 1.5;
  for (const part of roofTimberParts(
    input.building_length,
    input.building_width,
    input.roof_pitch_degrees,
    input.roof_overhang,
    input.roof_type,
  )) {
    if (part.lengthM <= 0) continue;
    const sizeLabel = part.size === "2x6" ? "2×6" : "2×4";
    quantities.push(
      qtyLine(
        `Timber ${sizeLabel} (${part.label})`,
        part.basis,
        { length_m: part.lengthM },
        part.lengthM,
        "m",
        input.wastage.timber,
      ),
    );
    materials.push(
      matLine(
        `Timber ${sizeLabel} (${part.label})`,
        "m",
        part.lengthM,
        input.wastage.timber,
        part.size === "2x6" ? timber2x6Price : input.prices.timber_per_m,
        input.prices.price_source,
      ),
    );
  }

  // Roofing screws: the density is applied to the area actually ordered, which
  // already carries the sheet wastage, so no second allowance is added.
  const screwCount = Math.ceil(purchasedArea * SCREW_DENSITY_PER_M2);
  materials.push(
    matLine(
      "Roofing screws",
      "pcs",
      screwCount,
      0,
      input.prices.roofing_screws_per_piece,
      input.prices.price_source,
    ),
  );

  // Fascia along the eaves, and barge boards up the sloped edges.
  const fasciaWastage = input.wastage.fascia ?? TRIM_WASTAGE_PERCENT;
  const fasciaLength = calculateFasciaLength(
    input.building_length,
    input.building_width,
    input.roof_overhang,
  );
  quantities.push(
    qtyLine(
      "Fascia length",
      "2×(L + 2×overhang) + 2×(W + 2×overhang)",
      {
        length: input.building_length,
        width: input.building_width,
        overhang: input.roof_overhang,
      },
      fasciaLength,
      "m",
      fasciaWastage,
    ),
  );
  materials.push(
    matLine(
      "Fascia board",
      "m",
      fasciaLength,
      fasciaWastage,
      input.prices.fascia_per_meter,
      input.prices.price_source,
    ),
  );

  const slopeLen =
    input.roof_type === "mono_pitch"
      ? eaveWidth / Math.cos(pitchRad)
      : eaveWidth / 2 / Math.cos(pitchRad);
  const vergeLength =
    input.roof_type === "gable" || input.roof_type === "custom"
      ? 4 * slopeLen
      : input.roof_type === "mono_pitch"
        ? 2 * slopeLen
        : 0;
  if (vergeLength > 0) {
    quantities.push(
      qtyLine(
        "Barge board and verge length",
        input.roof_type === "mono_pitch"
          ? "2 sloped edges × slope length"
          : "2 gable ends × 2 slopes × slope length",
        { slope_length: round(slopeLen) },
        vergeLength,
        "m",
        fasciaWastage,
      ),
    );
    materials.push(
      matLine(
        "Barge boards",
        "m",
        vergeLength,
        fasciaWastage,
        input.prices.fascia_per_meter,
        input.prices.price_source,
      ),
    );
  }
  // Flashing: verge strips along the sloped edges, plus the top edge of a
  // mono-pitch where the sheets stop at the high wall.
  const topEdge = input.roof_type === "mono_pitch" ? eaveLength : 0;
  const flashingLength = vergeLength + topEdge;
  const flashingPrice =
    input.prices.flashing_per_meter && input.prices.flashing_per_meter > 0
      ? input.prices.flashing_per_meter
      : input.prices.ridge_cap_per_meter;
  if (flashingLength > 0) {
    materials.push(
      matLine(
        input.roof_type === "mono_pitch"
          ? "Flashing (top edge and verges)"
          : "Verge flashing",
        "m",
        flashingLength,
        TRIM_WASTAGE_PERCENT,
        flashingPrice,
        input.prices.price_source,
      ),
    );
  }

  // Gutters along every eave that sheds water.
  const gutterLength =
    input.roof_type === "hip"
      ? 2 * (eaveLength + eaveWidth)
      : input.roof_type === "mono_pitch" || input.roof_type === "flat"
        ? eaveLength
        : 2 * eaveLength;
  quantities.push(
    qtyLine(
      "Gutter length",
      input.roof_type === "hip"
        ? "All four eaves"
        : input.roof_type === "mono_pitch" || input.roof_type === "flat"
          ? "Low eave (L + 2×overhang)"
          : "Both eaves, 2 × (L + 2×overhang)",
      { eave_length: round(eaveLength), eave_width: round(eaveWidth) },
      gutterLength,
      "m",
      TRIM_WASTAGE_PERCENT,
    ),
  );
  if ((input.prices.gutter_per_meter ?? 0) > 0) {
    materials.push(
      matLine(
        "Gutters",
        "m",
        gutterLength,
        TRIM_WASTAGE_PERCENT,
        input.prices.gutter_per_meter ?? 0,
        input.prices.price_source,
      ),
    );
  }
  // Ceiling insulation over the floor plan.
  const insulationArea = input.building_length * input.building_width;
  quantities.push(
    qtyLine(
      "Ceiling insulation area",
      "Length × Width",
      { length: input.building_length, width: input.building_width },
      insulationArea,
      "m²",
      MEMBRANE_LAP_PERCENT,
    ),
  );
  if ((input.prices.insulation_per_m2 ?? 0) > 0) {
    materials.push(
      matLine(
        "Ceiling insulation",
        "m²",
        insulationArea,
        MEMBRANE_LAP_PERCENT,
        input.prices.insulation_per_m2 ?? 0,
        input.prices.price_source,
      ),
    );
  }

  // Labour
  labour.push(
    labLine("Roofing labour", "m²", roofArea, input.labour.roofing_per_m2),
  );

  const materialsTotal = materials.reduce((s, m) => s + m.total_cost, 0);
  const labourTotal = labour.reduce((s, l) => s + l.total_cost, 0);

  return {
    stage: "roofing",
    stage_label: "Roofing",
    quantities,
    materials,
    labour,
    materials_total: round(materialsTotal),
    labour_total: round(labourTotal),
    stage_total: round(materialsTotal + labourTotal),
  };
}

/**
 * The roofing stage priced from a measured roof: every quantity is read off
 * the generated roof geometry (sloped faces, creases and classified edges),
 * so the bill matches the roof the drawing shows for any plan shape. The
 * prices are the same book entries the rectangle path uses.
 */
export function calcMeasuredRoofing(
  input: BuildToRoofInput,
  m: MeasuredRoof,
): StageResult {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];
  const src = input.prices.price_source;
  const from = `measured from ${m.source}`;
  const roofArea = Math.max(0, m.sloped_area_m2);

  quantities.push(
    qtyLine(
      "Roof surface area",
      `Sum of the true sloped area of every roof face, ${from}`,
      { sloped_area: round(roofArea), plan_area: round(m.plan_area_m2) },
      roofArea,
      "m²",
      0,
    ),
  );

  // Covering: the pieces the take-off orders, waste already in them.
  const material = normalizeRoofingMaterial(input.roofing_material);
  const longSpan = material === "long_span_aluminium";
  const cover = m.covering_coverage_m2;
  if (cover !== null && m.covering_pieces > 0) {
    quantities.push(
      qtyLine(
        m.covering_label,
        `ceil(Sloped area × (1 + waste) / ${cover} m² a piece), ${from}`,
        { sloped_area: round(roofArea), coverage: cover },
        m.covering_pieces,
        "pcs",
        0,
      ),
    );
    // Long span is charged by the cover area it puts on the roof; a fixed
    // panel by the piece. A covering the book has no piece price for is
    // counted and left at zero rather than charged at another product's rate.
    const unitPrice = !m.covering_priced
      ? 0
      : m.covering_unit_price && m.covering_unit_price > 0
        ? m.covering_unit_price
        : longSpan
          ? longSpanPricePerM2(input.prices) * cover
          : 0;
    materials.push(
      matLine(
        m.covering_label,
        "pcs",
        m.covering_pieces,
        0,
        round(unitPrice),
        src,
      ),
    );
    const screws = Math.ceil(m.covering_pieces * cover * SCREW_DENSITY_PER_M2);
    if (longSpan || material === "gi_sheet" || material === "stone_coated") {
      materials.push(
        matLine(
          "Roofing screws",
          "pcs",
          screws,
          0,
          input.prices.roofing_screws_per_piece,
          src,
        ),
      );
    }
  }
  // A concrete deck: the whole roof when it has no covering, or the part the
  // drawing says is one (a flat main roof beside a sheeted lean-to).
  const deckArea =
    m.deck_area_m2 !== undefined
      ? Math.max(0, m.deck_area_m2)
      : cover === null
        ? roofArea
        : 0;
  if (deckArea > 0) {
    quantities.push(
      qtyLine(
        "Concrete roof deck",
        `Sloped area × 0.15 m, ${from}`,
        { sloped_area: round(deckArea) },
        deckArea * 0.15,
        "m³",
        0,
      ),
    );
  }

  const trim = (
    label: string,
    formula: string,
    length: number,
    price: number,
    wastage = TRIM_WASTAGE_PERCENT,
  ) => {
    if (!(length > 0)) return;
    quantities.push(
      qtyLine(
        label,
        `${formula}, ${from}`,
        { length_m: round(length) },
        length,
        "m",
        wastage,
      ),
    );
    materials.push(matLine(label, "m", length, wastage, price, src));
  };
  const flashingPrice =
    input.prices.flashing_per_meter && input.prices.flashing_per_meter > 0
      ? input.prices.flashing_per_meter
      : input.prices.ridge_cap_per_meter;
  const fasciaWastage = input.wastage.fascia ?? TRIM_WASTAGE_PERCENT;
  trim(
    "Ridge caps",
    "Ridge length along the roof",
    m.ridge_m,
    input.prices.ridge_cap_per_meter,
  );
  trim(
    "Hip accessories",
    "Hip length along the roof",
    m.hip_m,
    input.prices.ridge_cap_per_meter,
  );
  trim(
    "Valley gutter",
    "Valley length along the roof",
    m.valley_m,
    input.prices.valley_gutter_per_meter &&
      input.prices.valley_gutter_per_meter > 0
      ? input.prices.valley_gutter_per_meter
      : flashingPrice,
  );
  trim(
    "Fascia board",
    "Eaves that shed water",
    m.gutter_m,
    input.prices.fascia_per_meter,
    fasciaWastage,
  );
  trim(
    "Barge boards",
    "Raked verge length",
    m.verge_m,
    input.prices.fascia_per_meter,
    fasciaWastage,
  );
  trim(
    m.top_edge_m > 0 ? "Flashing (top edge and verges)" : "Verge flashing",
    "Verges plus the mono-pitch high side",
    m.verge_m + m.top_edge_m,
    flashingPrice,
  );
  if (m.gutter_m > 0) {
    quantities.push(
      qtyLine(
        "Gutter length",
        `Eaves that shed water, ${from}`,
        { length_m: round(m.gutter_m) },
        m.gutter_m,
        "m",
        TRIM_WASTAGE_PERCENT,
      ),
    );
    if ((input.prices.gutter_per_meter ?? 0) > 0)
      materials.push(
        matLine(
          "Gutters",
          "m",
          m.gutter_m,
          TRIM_WASTAGE_PERCENT,
          input.prices.gutter_per_meter ?? 0,
          src,
        ),
      );
  }

  // Timber, member by member, from the same take-off.
  const timber2x6 =
    input.prices.timber_2x6_per_m && input.prices.timber_2x6_per_m > 0
      ? input.prices.timber_2x6_per_m
      : input.prices.timber_per_m * 1.5;
  const parts: [string, number, string, string][] = [
    ["rafters", m.rafter_m, "50x100", "rafters"],
    ["purlins", m.purlin_m, "50x100", "purlins"],
    ["tie beams", m.tie_beam_m, "50x150", "tie-beams"],
    ["struts", m.strut_m, "50x100", "struts"],
    ["king posts", m.king_post_m ?? 0, "50x100", "king-posts"],
    ["hip rafters", m.hip_rafter_m ?? 0, "50x150", "hip-rafters"],
    ["valley rafters", m.valley_rafter_m ?? 0, "50x150", "valley-rafters"],
    ["ridge beam", m.ridge_beam_m, "50x150", "ridge-beam"],
    ["wall plates", m.wall_plate_m, "50x100", "wall-plate"],
  ];
  // Each member in the section the take-off gave it: 50 x 100 mm at the
  // book's timber price, 50 x 150 mm at the 2 x 6 price, any other section at
  // the 50 x 100 mm price scaled by cross-section (timber-sections.ts).
  const sectionPrice = (key: string) => {
    if (key === "50x100") return input.prices.timber_per_m;
    if (key === "50x150") return timber2x6;
    const s = TIMBER_SECTIONS.find((item) => item.key === key);
    return s ? input.prices.timber_per_m * crossSectionRatio(s) : 0;
  };
  const sizeNote = m.timber_sizes_indicative
    ? "; indicative sizes, an engineer must confirm them"
    : "";
  for (const [label, length, typical, member] of parts) {
    if (!(length > 0)) continue;
    const given = m.timber_sections?.[member];
    const sectionKey =
      given && TIMBER_SECTIONS.some((item) => item.key === given)
        ? given
        : typical;
    const section = TIMBER_SECTIONS.find((item) => item.key === sectionKey)!;
    const size = section.imperial.replace(" x ", "×");
    const name = `Timber ${size} (${label})`;
    quantities.push(
      qtyLine(
        name,
        `${m.timber_basis}, ${from}, ${section.breadthMm} × ${section.depthMm} mm${sizeNote}`,
        { length_m: round(length) },
        length,
        "m",
        input.wastage.timber,
      ),
    );
    materials.push(
      matLine(
        name,
        "m",
        length,
        input.wastage.timber,
        sectionPrice(sectionKey),
        src,
      ),
    );
  }

  const ceiling = Math.max(0, m.ceiling_area_m2);
  if (ceiling > 0) {
    quantities.push(
      qtyLine(
        "Ceiling insulation area",
        `Floor area inside the wall line, ${from}`,
        { area: round(ceiling) },
        ceiling,
        "m²",
        MEMBRANE_LAP_PERCENT,
      ),
    );
    if ((input.prices.insulation_per_m2 ?? 0) > 0)
      materials.push(
        matLine(
          "Ceiling insulation",
          "m²",
          ceiling,
          MEMBRANE_LAP_PERCENT,
          input.prices.insulation_per_m2 ?? 0,
          src,
        ),
      );
  }

  labour.push(
    labLine("Roofing labour", "m²", roofArea, input.labour.roofing_per_m2),
  );

  const materialsTotal = materials.reduce((s, line) => s + line.total_cost, 0);
  const labourTotal = labour.reduce((s, line) => s + line.total_cost, 0);
  return {
    stage: "roofing",
    stage_label: "Roofing",
    quantities,
    materials,
    labour,
    materials_total: round(materialsTotal),
    labour_total: round(labourTotal),
    stage_total: round(materialsTotal + labourTotal),
  };
}

// ── Consolidated shopping list ──

function consolidateMaterials(
  stages: StageResult[],
  market: string = "NG",
): ConsolidatedMaterial[] {
  const map = new Map<string, ConsolidatedMaterial>();

  for (const stage of stages) {
    for (const mat of stage.materials) {
      const key = mat.label;
      const existing = map.get(key);
      if (existing) {
        existing.total_quantity += mat.final_quantity;
        existing.total_cost += mat.total_cost;
        if (!existing.stages.includes(stage.stage_label)) {
          existing.stages.push(stage.stage_label);
        }
      } else {
        map.set(key, {
          label: mat.label,
          unit: mat.unit,
          total_quantity: round(mat.final_quantity),
          unit_price: mat.unit_price,
          total_cost: round(mat.total_cost),
          stages: [stage.stage_label],
        });
      }
    }
  }

  // Consolidate cement, sand, granite, hardcore into single entries
  const consolidated: ConsolidatedMaterial[] = [];

  const consolidate = (
    filter: (label: string) => boolean,
    outLabel: string,
    unit: string,
  ) => {
    const matching = [...map.values()].filter((m) => filter(m.label));
    if (matching.length === 0) return;
    const total = matching.reduce((s, m) => s + m.total_quantity, 0);
    const cost = matching.reduce((s, m) => s + m.total_cost, 0);
    const stagesSet = new Set<string>();
    matching.forEach((m) => m.stages.forEach((s) => stagesSet.add(s)));
    const isSand = outLabel === "Sharp Sand";
    const orderLabel = isSand ? sandPurchaseLabel(total, market) : null;
    consolidated.push({
      label: outLabel,
      unit,
      total_quantity: round(total),
      // A combined rate, so quantity × rate reproduces the money.
      unit_price: total > 0 ? round(cost / total) : 0,
      total_cost: round(cost),
      stages: [...stagesSet],
      ...(orderLabel ? { order_label: orderLabel } : {}),
    });
  };

  consolidate((l) => l.toLowerCase().includes("cement"), "Cement", "bags");
  // Every line is measured in m³; the trip plan, where the market sells by
  // the load, rides beside it as the order label.
  consolidate((l) => l.toLowerCase().includes("sand"), "Sharp Sand", "m³");
  consolidate((l) => l.toLowerCase().includes("granite"), "Granite", "m³");
  consolidate(
    (l) => l.toLowerCase().includes("hardcore"),
    "Hardcore Stone",
    "m³",
  );

  // Add non-consolidated items
  for (const [key, val] of map) {
    const lower = key.toLowerCase();
    if (
      !lower.includes("cement") &&
      !lower.includes("sand") &&
      !lower.includes("granite") &&
      !lower.includes("hardcore")
    ) {
      consolidated.push(val);
    }
  }

  return consolidated;
}

// ── Confidence assessment ──

function assessConfidence(input: BuildToRoofInput): {
  level: ConfidenceLevel;
  reason: string;
} {
  const hasDrawing = !!input.drawing_analysis?.confirmed.building_length;
  const hasStructural =
    input.has_engineer_schedule && (input.structural_members ?? []).length > 0;
  const hasDimensions = input.building_length > 0 && input.building_width > 0;

  if (hasDrawing && hasStructural) {
    return {
      level: "high",
      reason:
        "Dimensioned drawings and engineer-supplied structural schedule provided. Quantities derived from confirmed dimensions and verified structural inputs.",
    };
  }

  if (hasDimensions && (input.internal_wall_length > 0 || hasDrawing)) {
    if (!hasStructural) {
      return {
        level: "moderate",
        reason:
          "Architectural dimensions available but structural engineering schedule missing. Structural concrete quantities are preliminary, not a structural design.",
      };
    }
    return {
      level: "moderate",
      reason:
        "Some construction information is missing. Quantities for missing items are based on standard assumptions.",
    };
  }

  return {
    level: "preliminary",
    reason:
      "Only basic building dimensions provided. Estimate is preliminary and should not be used for procurement without detailed drawings and structural schedules.",
  };
}

// ── Unit conversion ──

/** Fields expressed in the user's measurement unit (ft or m) that must be
 *  converted when the unit changes or when the engine needs metric values.
 *  Everything NOT listed here is unit-independent (block sizes are inches,
 *  pitch is degrees, counts are integers). */
const UNIT_SCALAR_FIELDS: (keyof BuildToRoofInput)[] = [
  "building_length",
  "building_width",
  "floor_to_floor_height",
  "wall_thickness",
  "internal_wall_length",
  "internal_wall_thickness",
  "foundation_depth",
  "foundation_width",
  "footing_thickness",
  "blinding_thickness",
  "hardcore_thickness",
  "dpc_length",
  "roof_overhang",
];

/**
 * Convert a Build-to-Roof input between metric and imperial, applying the
 * given factor to every unit-dependent field (m→ft: /0.3048, ft→m: ×0.3048).
 * Openings and structural members are converted too. Used by the engine
 * (ft→m before calculation) and by the UI unit toggle (both directions).
 */
export function convertBuildToRoofUnits(
  input: BuildToRoofInput,
  factor: number,
): BuildToRoofInput {
  const converted: BuildToRoofInput = { ...input };
  const target = converted as unknown as Record<string, number>;
  for (const key of UNIT_SCALAR_FIELDS) {
    target[key as string] = (input[key] as number) * factor;
  }
  converted.openings = (input.openings ?? []).map((o) => ({
    ...o,
    width: o.width * factor,
    height: o.height * factor,
  }));
  if (input.internal_wall_void_area !== undefined) {
    // An area, so it scales by the square of the length factor.
    converted.internal_wall_void_area =
      input.internal_wall_void_area * factor * factor;
  }
  if (input.ground_floor_extra_area !== undefined)
    converted.ground_floor_extra_area =
      input.ground_floor_extra_area * factor * factor;
  if (input.upper_floor_extra_area !== undefined)
    converted.upper_floor_extra_area =
      input.upper_floor_extra_area * factor * factor;
  converted.structural_members = (input.structural_members ?? []).map((m) => ({
    ...m,
    length: m.length * factor,
    width: m.width * factor,
    depth: m.depth * factor,
  }));
  return converted;
}

// ── Input validation ──

/**
 * Validate a Build-to-Roof input (in the user's own unit system).
 * Returns a list of human-readable problems, empty means the input is
 * safe to calculate. Ranges mirror the server-validated AI-extraction
 * clamps so manual input and AI input obey identical limits.
 */
export function validateBuildToRoofInput(rawInput: BuildToRoofInput): string[] {
  const input =
    rawInput.measurement_unit === "ft"
      ? convertBuildToRoofUnits(rawInput, M_PER_FT)
      : rawInput;
  const errors: string[] = [];
  const num = (
    label: string,
    v: number,
    min: number,
    max: number,
    integer = false,
  ): void => {
    if (!Number.isFinite(v)) {
      errors.push(`${label} must be a number (got ${v})`);
      return;
    }
    if (integer && !Number.isInteger(v)) {
      errors.push(`${label} must be a whole number (got ${v})`);
      return;
    }
    if (v < min || v > max)
      errors.push(
        `${label} must be between ${min} and ${max} (got ${round(v, 3)})`,
      );
  };
  const nonNeg = (label: string, v: number): void => {
    if (!Number.isFinite(v) || v < 0)
      errors.push(`${label} cannot be negative (got ${v})`);
  };

  // Enumerations are validated, not assumed. An unrecognised string used to
  // fall through to a different quantity path and produce a plausible total
  // for a roof type the user never chose (measured: "hip roof" differed from
  // both "hip" and "gable" with nothing on screen saying why).
  const oneOf = (label: string, value: unknown, allowed: readonly string[]) => {
    if (!allowed.includes(String(value))) {
      errors.push(
        `${label} "${String(value)}" is not recognised. Use one of: ${allowed.join(", ")}`,
      );
    }
  };
  oneOf("Building type", input.building_type, [
    "bungalow",
    "duplex",
    "two_storey",
    "apartment",
    "office",
    "shop",
    "custom",
  ]);
  oneOf("Roof type", input.roof_type, [
    "gable",
    "hip",
    "mono_pitch",
    "flat",
    "custom",
  ]);
  oneOf("Roofing material", input.roofing_material, [
    "long_span_aluminium",
    "stone_coated",
    "gi_sheet",
    "shingle",
    "custom",
  ]);
  oneOf("Block size", input.block_size, ["9inch", "6inch", "5inch", "custom"]);

  num("Building length", input.building_length, 1, 300);
  num("Building width", input.building_width, 1, 300);
  num("Number of floors", input.number_of_floors, 1, 100, true);
  num("Wall height per floor", input.floor_to_floor_height, 2, 8);
  num("Wall thickness", input.wall_thickness, 0.05, 0.6);
  nonNeg("Internal wall length", input.internal_wall_length);
  if (input.internal_wall_void_area !== undefined)
    nonNeg("Unbuilt internal wall face", input.internal_wall_void_area);
  if (input.ground_floor_extra_area !== undefined)
    nonNeg("Ground floor outside the rectangle", input.ground_floor_extra_area);
  if (input.upper_floor_extra_area !== undefined)
    nonNeg("Upper floor outside the rectangle", input.upper_floor_extra_area);
  if (input.internal_wall_length > 0)
    num("Internal wall thickness", input.internal_wall_thickness, 0.05, 0.6);
  // A zero here gives a quiet zero line, not an estimate, so it is refused.
  const positive = (label: string, v: number, max: number): void =>
    num(label, v, Number.MIN_VALUE, max);
  const foundationOn = input.included_stages?.foundation !== false;
  if (foundationOn) {
    positive("Foundation depth", input.foundation_depth, 5);
    positive("Foundation width", input.foundation_width, 5);
    positive("Footing thickness", input.footing_thickness, 2);
    nonNeg("Blinding thickness", input.blinding_thickness);
    if (
      Number.isFinite(input.foundation_depth) &&
      input.footing_thickness + input.blinding_thickness >
        input.foundation_depth + 1e-9
    )
      errors.push(
        `Footing + blinding (${round(input.footing_thickness + input.blinding_thickness, 3)} m) cannot be deeper than the trench (${round(input.foundation_depth, 3)} m)`,
      );
    if (input.dpc_height_above_ground_m !== undefined)
      num("DPC height above ground", input.dpc_height_above_ground_m, 0, 1.5);
  } else {
    nonNeg("Foundation depth", input.foundation_depth);
    nonNeg("Foundation width", input.foundation_width);
    nonNeg("Footing thickness", input.footing_thickness);
    nonNeg("Blinding thickness", input.blinding_thickness);
  }
  // Mix ratios and block size feed every quantity, so none may be zero.
  positive("Concrete mix cement part", input.concrete_mix_cement, 20);
  num("Concrete mix sand part", input.concrete_mix_sand, 0, 20);
  num("Concrete mix granite part", input.concrete_mix_granite, 0, 20);
  positive("Mortar mix cement part", input.mortar_mix_cement, 20);
  num("Mortar mix sand part", input.mortar_mix_sand, 0, 20);
  if (input.frame_mix_cement !== undefined)
    positive("Frame mix cement part", input.frame_mix_cement, 20);
  if (input.frame_mix_sand !== undefined)
    num("Frame mix sand part", input.frame_mix_sand, 0, 20);
  if (input.frame_mix_granite !== undefined)
    num("Frame mix granite part", input.frame_mix_granite, 0, 20);
  if (
    (input.frame_mix_sand !== undefined ||
      input.frame_mix_granite !== undefined) &&
    input.frame_mix_cement === undefined
  )
    errors.push("Frame mix needs a cement part as well as sand and granite.");
  if (input.blinding_mix_cement !== undefined)
    positive("Blinding mix cement part", input.blinding_mix_cement, 20);
  if (input.blinding_mix_sand !== undefined)
    num("Blinding mix sand part", input.blinding_mix_sand, 0, 20);
  if (input.blinding_mix_granite !== undefined)
    num("Blinding mix granite part", input.blinding_mix_granite, 0, 20);
  if (
    !(input.block_length > 0) ||
    !(input.block_height > 0) ||
    !(input.block_width > 0)
  )
    errors.push(
      "Enter your block size: length, height and width must all be more than 0",
    );
  if (input.cement_bag_kg !== undefined)
    num("Cement bag size (kg)", input.cement_bag_kg, 1, 100);
  if (input.formwork_reuses !== undefined)
    num("Formwork uses", input.formwork_reuses, 1, 20, true);
  if (input.parapet_height_m !== undefined)
    num("Parapet height", input.parapet_height_m, 0, 3);
  nonNeg("Hardcore thickness", input.hardcore_thickness);
  num(
    "Ground floor slab thickness",
    input.slab_thickness_m ?? DEFAULT_SLAB_THICKNESS_M,
    0.05,
    0.4,
  );
  nonNeg("DPC length", input.dpc_length);
  num("Overhang", input.roof_overhang, 0, 2);
  if (input.roof_type !== "flat")
    num("Roof pitch", input.roof_pitch_degrees, 0, 60);
  if (input.contingency_percent < 0 || input.contingency_percent > 100)
    errors.push(
      `Contingency must be between 0 and 100% (got ${input.contingency_percent})`,
    );

  for (const w of [
    "blocks",
    "cement",
    "sand",
    "granite",
    "reinforcement",
    "timber",
    "roofing_sheets",
    "hardcore",
    "concrete",
    "fascia",
    "formwork",
  ] as const) {
    const v = input.wastage[w];
    if (v === undefined) {
      if (w === "fascia" || w === "formwork") continue;
      errors.push(`Wastage (${w}) is missing`);
      continue;
    }
    if (!Number.isFinite(v) || v < 0 || v > 100)
      errors.push(`Wastage (${w}) must be between 0 and 100% (got ${v})`);
  }
  for (const [k, v] of Object.entries(input.prices)) {
    if (k === "price_date" || k === "price_source") continue;
    if (v === undefined) continue;
    if (!Number.isFinite(v) || v < 0)
      errors.push(`Price (${k}) cannot be negative (got ${v})`);
  }

  for (const o of input.openings ?? []) {
    if (o.count < 0 || !Number.isInteger(o.count))
      errors.push(
        `Opening "${o.label ?? o.type}" count must be a whole number ≥ 0`,
      );
    if (o.count > 0) {
      num(`Opening "${o.label ?? o.type}" width`, o.width, 0.1, 20);
      num(`Opening "${o.label ?? o.type}" height`, o.height, 0.1, 20);
    }
  }
  // The schedule users actually fill in.
  input.openingGroups?.forEach((g, i) => {
    const name = `Opening "${g.label || g.category || `row ${i + 1}`}"`;
    if (!Number.isInteger(g.count) || g.count < 0)
      errors.push(`${name} count must be a whole number ≥ 0`);
    else if (g.count > OPENING_LIMITS.maxCountPerGroup)
      errors.push(
        `${name} count must be at most ${OPENING_LIMITS.maxCountPerGroup}`,
      );
    // Sizes outside the accepted range are clamped and disclosed by the
    // opening model; only a missing or negative size is refused here.
    if (g.count > 0 && !(g.widthMm > 0 && g.heightMm > 0))
      errors.push(`${name} needs a width and height above 0 mm`);
  });
  for (const m of input.structural_members ?? []) {
    nonNeg(`Structural member "${m.label}" length`, m.length);
    nonNeg(`"${m.label}" width`, m.width);
    nonNeg(`"${m.label}" depth`, m.depth);
    if (!Number.isInteger(m.quantity) || m.quantity < 1)
      errors.push(
        `Structural member "${m.label}" quantity must be a whole number ≥ 1`,
      );
  }
  return errors;
}

/**
 * Thrown when a market has no verified price book and the caller did not supply
 * one. A refusal with a reason is the only correct answer: the alternative is a
 * total in the wrong currency.
 */
export class PricingUnavailableError extends Error {
  constructor(public readonly marketCode: string) {
    super(
      `No verified price book for ${marketCode}. The estimate can still compute quantities, but pricing requires that market's material prices.`,
    );
    this.name = "PricingUnavailableError";
  }
}

// ── Main calculation ──

/**
 * The wastage, prices and labour rates the engine prices an input with, after
 * its defaults. Outside Nigeria a missing price or rate is zero, never a naira
 * default. Exported so work priced beside the engine (a bay's own works) uses
 * exactly the books the engine used.
 */
export function resolvedRateBooks(input: BuildToRoofInput): {
  wastage: WastageConfig;
  prices: PriceConfig;
  labour: LabourConfig;
} {
  const marketCode = (input.market_code ?? "NG").trim().toUpperCase();
  return {
    wastage: { ...DEFAULT_WASTAGE, ...(input.wastage ?? {}) },
    prices:
      marketCode === "NG"
        ? { ...DEFAULT_PRICES, ...(input.prices ?? {}) }
        : { ...ZERO_PRICES, ...(input.prices ?? {}) },
    labour:
      marketCode === "NG"
        ? { ...DEFAULT_LABOUR, ...(input.labour ?? {}) }
        : input.labour
          ? { ...ZERO_LABOUR, ...input.labour }
          : ZERO_LABOUR,
  };
}

export function calculateBuildToRoof(
  input: BuildToRoofInput,
): BuildToRoofResult {
  // Convert ft inputs to meters if measurement_unit is ft
  const input_m: BuildToRoofInput =
    input.measurement_unit === "ft"
      ? convertBuildToRoofUnits(input, M_PER_FT)
      : input;

  // Wastage, prices and labour rates are optional on the type, and the AI
  // layer's smart defaults omit all three, which used to throw on
  // `input.wastage.blocks` before a single quantity was calculated. Missing
  // groups fall back to the documented defaults and every applied default is
  // listed in the result's assumptions.
  const marketCode = (input_m.market_code ?? "NG").trim().toUpperCase();

  const appliedDefaults: string[] = [];
  if (!input_m.wastage) appliedDefaults.push("wastage allowances");
  if (!input_m.prices) appliedDefaults.push("material prices");
  if (!input_m.labour) appliedDefaults.push("labour rates");

  // Nigerian reference prices are not a world price list. Handing them to a
  // London, Houston or Nairobi estimate produced naira sums read as pounds,
  // dollars or shillings, which is worse than no number at all. The caller owns
  // the market's price book; without one the engine refuses to price.
  if (marketCode !== "NG" && !input_m.prices) {
    throw new PricingUnavailableError(marketCode);
  }

  // Labour is the same trap, but its absence does not make the quantities
  // wrong, so it is zeroed and disclosed rather than refused.
  // Outside Nigeria a missing rate is zero, never a naira default.
  const books = resolvedRateBooks(input_m);
  const labourRates = books.labour;
  if (marketCode !== "NG" && !input_m.labour) {
    appliedDefaults.push(
      `labour withheld: no ${marketCode} labour rates supplied`,
    );
  }
  const withDefaults: BuildToRoofInput = {
    ...input_m,
    // input_m is metric by construction, and the validator converts ft input
    // to metric itself. Leaving the flag as "ft" here converted the values a
    // second time and rejected a perfectly good imperial estimate.
    measurement_unit: "m",
    market_code: marketCode,
    wastage: books.wastage,
    // Outside Nigeria a price the book does not carry is zero (and shown as
    // unpriced), never the Nigerian reference figure.
    prices: books.prices,
    labour: labourRates,
  };

  // Invalid input must never produce an apparently-valid construction
  // estimate, reject explicitly.
  const validationErrors = validateBuildToRoofInput(withDefaults);
  if (validationErrors.length > 0) {
    throw new Error(
      `Build-to-Roof input is invalid: ${validationErrors.join("; ")}`,
    );
  }

  const stages: StageResult[] = [];
  const normalized = withDefaults;

  const includeFoundation = normalized.included_stages?.foundation !== false;
  const includeWalls = normalized.included_stages?.walls !== false;
  const includeRoof = normalized.included_stages?.roof !== false;
  if (!includeFoundation && !includeWalls && !includeRoof) {
    throw new Error(
      "Choose at least one stage to estimate: foundation, walls or roof.",
    );
  }

  if (includeFoundation) {
    stages.push(calcSiteAndFoundation(normalized));
    stages.push(calcGroundFloor(normalized));
  }
  const floorTypology: StructuralTypologyType =
    normalized.structural_typology ?? resolveDefaultTypology(marketCode);
  const floorPlan = suspendedFloorPlan(normalized, floorTypology);
  let suspendedTakeoff: SuspendedFloorStairResult | null = null;
  if (includeWalls) {
    stages.push(calcWalls(normalized));
    stages.push(calcStructuralFrame(normalized));
    if (floorPlan.apply) {
      const suspended = calcSuspendedFloors(normalized);
      stages.push(suspended.stage);
      suspendedTakeoff = suspended.takeoff;
    }
  }
  if (includeRoof) {
    stages.push(calcRoofing(normalized));
  }

  const shoppingList = consolidateMaterials(stages, marketCode);

  const materialsTotal = stages.reduce(
    (s, stage) => s + stage.materials_total,
    0,
  );

  // Task-based labour total from stages
  const taskLabourTotal = stages.reduce(
    (s, stage) => s + stage.labour_total,
    0,
  );

  // Role-based labour. A trade already paid by the quantity is not paid again
  // by the day: bricklayers are in the per-block rate, carpenters in the
  // formwork and roofing rates, concrete gangs in the per-m³ rate. Their day
  // rates count only when that measured rate is zero. Supervision is always
  // on top, and the contractor's fee can scale with the job as a percentage.
  const roleLines = buildRoleLabour(
    normalized.labour,
    materialsTotal,
    taskLabourTotal,
  );
  const roleLabourTotal = roleLines.reduce((s, r) => s + r.total, 0);

  const labourTotal = taskLabourTotal + roleLabourTotal;

  // Wastage allowance = difference between final quantities and base quantities
  const wastageAllowance = stages.reduce((sum, stage) => {
    return (
      sum +
      stage.materials.reduce((s, m) => {
        const base = m.base_quantity * m.unit_price;
        return s + Math.max(0, m.total_cost - base);
      }, 0)
    );
  }, 0);

  const contingency =
    (materialsTotal + labourTotal) * (normalized.contingency_percent / 100);
  const grandTotal = materialsTotal + labourTotal + contingency;

  const confidence = assessConfidence(input);

  const usesLongSpan =
    includeRoof &&
    normalized.roof_type !== "flat" &&
    normalizeRoofingMaterial(normalized.roofing_material) ===
      "long_span_aluminium";
  const longSpanPriceNote = usesLongSpan
    ? normalized.prices.roofing_long_span_per_m
      ? `Long-span sheets priced at the entered ${round(normalized.prices.roofing_long_span_per_m)} per running metre.`
      : normalized.prices.roofing_sheet_per_m2
        ? `Long-span sheets priced at ${round(normalized.prices.roofing_sheet_per_m2)} per m² of cover, times each cut length's area.`
        : `Long-span sheets priced per running metre: the sheet price ÷ ${ROOFING_SHEET_PRICE_REFERENCE_M2} m² × ${LONG_SPAN_COVER_WIDTH_M} m cover = ${round(longSpanPricePerMetre(normalized.prices))} per metre, times each cut length.`
    : "";

  const resolvedTypology: StructuralTypologyType =
    input.structural_typology ?? resolveDefaultTypology(marketCode);

  // Same shared model as the wall deduction, so the typology assembly, the
  // wall quantities and the schedule shown to the user can never disagree about
  // how many openings there are or how big they are.
  const openingNormalisation = normaliseOpenings(
    input.openingGroups ?? input.openings ?? [],
    { metres: !input.openingGroups },
  );
  const openingScheduleTotals = openingTotals(openingNormalisation.groups);

  const typologyAssembly: TypologyAssemblyResult = calculateTypologyAssembly({
    typology: resolvedTypology,
    market_code: marketCode,
    building_length_m: normalized.building_length,
    building_width_m: normalized.building_width,
    floor_to_floor_height_m: normalized.floor_to_floor_height,
    number_of_floors: normalized.number_of_floors,
    internal_wall_length_m: normalized.internal_wall_length,
    openings_area_m2: openingScheduleTotals.totalAreaM2,
    openings_count: openingScheduleTotals.totalCount,
    roof_slope_deg: input.roof_pitch_degrees,
  });

  const frameAssumed = includeWalls && resolveFrameMembers(normalized).assumed;

  // Assumptions & limitations
  const assumptions: string[] = [
    ...(floorPlan.note ? [floorPlan.note] : []),
    ...(suspendedTakeoff
      ? [...suspendedTakeoff.assumptions, ...suspendedTakeoff.warnings]
      : []),
    `Structural typology assembly: ${typologyAssembly.assembly_name} (${typologyAssembly.applicable_standards})`,
    ...typologyAssembly.assumptions,

    // Built from the metric values, so feet input never prints feet as metres.
    normalized.frame_mix_cement === undefined
      ? `Concrete mix ratio: ${normalized.concrete_mix_cement}:${normalized.concrete_mix_sand}:${normalized.concrete_mix_granite} (cement:sand:granite) for footings, slab and frame`
      : `Concrete mix ratio: ${normalized.concrete_mix_cement}:${normalized.concrete_mix_sand}:${normalized.concrete_mix_granite} (cement:sand:granite) for footings and slab; frame ${frameMix(normalized).cement}:${frameMix(normalized).sand}:${frameMix(normalized).granite}`,
    `Blinding mix ratio: ${blindingMix(normalized).cement}:${blindingMix(normalized).sand}:${blindingMix(normalized).granite}${normalized.blinding_mix_cement === undefined ? " (default lean mix)" : ""}`,
    `Mortar mix ratio: ${normalized.mortar_mix_cement}:${normalized.mortar_mix_sand} (cement:sand)`,
    `Block size: ${normalized.block_length}" × ${normalized.block_height}" × ${normalized.block_width}" (inches)`,
    `Cement bag: ${bagKg(normalized)} kg`,
    `Foundation type: ${normalized.foundation_type}`,
    `Trench: ${round(normalized.foundation_depth, 3)} m deep × ${round(normalized.foundation_width, 3)} m wide; blinding is the full trench width`,
    `Footing thickness: ${round(normalized.footing_thickness, 4)}m`,
    `Roof type: ${normalized.roof_type} at ${normalized.roof_pitch_degrees}° pitch with ${normalized.roofing_material.replace(/_/g, " ")} sheets`,
    `Wall height: ${round(normalized.floor_to_floor_height, 4)}m per floor, ${normalized.number_of_floors} floor(s)`,
    `Blinding thickness: ${round(normalized.blinding_thickness, 4)}m`,
    `Hardcore thickness: ${round(normalized.hardcore_thickness, 4)}m`,
    `Hardcore, sand bed, slab and DPM are measured over the floor area inside the walls: ${round(internalFloorArea(normalized))} m²`,
    `Ground floor slab thickness: ${Math.round((normalized.slab_thickness_m ?? DEFAULT_SLAB_THICKNESS_M) * 1000)} mm${normalized.slab_thickness_m === undefined ? " (default, not entered)" : ""}`,
    `Foundation blockwork: ${foundationCoursesFor(normalized).courses} courses (including mortar joints), from a ${round(normalized.foundation_depth, 4)}m trench less ${round(normalized.blinding_thickness, 4)}m blinding and ${round(normalized.footing_thickness, 4)}m footing, plus ${normalized.dpc_height_above_ground_m ?? DPC_ABOVE_GROUND_M}m above ground to DPC${normalized.fill_foundation_block_cores === false ? "" : "; hollow cores below DPC filled with concrete"}`,
    ...(frameAssumed
      ? [
          `No engineer's schedule: the frame is assumed as columns at every corner and at most ${ASSUMED_COLUMN_SPACING_M} m apart, a ring beam on every floor and a lintel over every opening, all 4 × Y12 with Y8 links. Replace it with your engineer's schedule.`,
        ]
      : []),
    `Formwork bought for ${Math.max(1, Math.round(normalized.formwork_reuses ?? DEFAULT_FORMWORK_REUSES))} uses`,
    `Rebar: ${LAP_DIAMETERS}d laps per ${resolveRebarStockLength(marketCode).lengthM} m stock length, ${ANCHORAGE_DIAMETERS}d anchorage at beam ends, column starters into the footing`,
    ...(normalized.internal_wall_length > 0 &&
    !((normalized.prices.internal_block_per_piece ?? 0) > 0)
      ? [
          "Internal walls are priced at the external block price because no partition block price was entered.",
        ]
      : []),
    ...roleLines.map((r) => r.note),
    `Dry/wet concrete ratio: ${DRY_WET_RATIO}`,
    `Dry/wet mortar ratio: ${MORTAR_DRY_WET_RATIO}`,
    `Prices as of: ${normalized.prices.price_date} (${normalized.prices.price_source})`,
  ];

  const limitations: string[] = [
    // A size the shared model had to clamp is stated plainly. The takeoff used
    // a different opening from the one typed, and staying silent about that is
    // the same as reporting the wrong number without saying so.
    ...openingNormalisation.warnings,
    "This estimate stops at the Build-to-Roof stage. It does NOT include plastering, painting, screeding, tiling, POP/ceiling finishing, doors, windows, plumbing, electrical, or other finishing works.",
    "Doors and windows are used only as wall opening deductions. Their purchase and installation costs are NOT included.",
    "Structural member sizes (columns, beams, slabs, reinforcement) must be verified by a qualified structural engineer. This tool does NOT design or certify structural adequacy.",
    `The core stage schedule remains the preliminary RC frame/block-infill workflow. The selected ${typologyAssembly.assembly_name} is an additional indicative assembly schedule only; it is not included in project totals and must be reconciled against drawings and local practice. ${typologyAssembly.limitations_notice}`,
    "Roofing sheet count is based on standard sheet dimensions for the selected material type. Actual sheet sizes may vary by manufacturer.",
    "Mortar is worked out from the joints: one bed joint per course and one head joint per block, through each wall's thickness, in the foundation and the walls alike.",
    ...(normalized.roof_type === "flat"
      ? [
          "Flat roof is costed as timber joists with sheeting. Most flat roofs are a reinforced concrete slab with waterproofing; get that priced separately if it is what you are building.",
        ]
      : []),
    "Sand filling thickness under ground floor slab defaults to 50mm, configurable in advanced settings.",
    "Material prices fluctuate frequently. Always verify current prices before procurement. Prices older than 30 days are flagged as stale.",
  ];

  const missingInfo: string[] = [];
  if (includeRoof && !((normalized.prices.gutter_per_meter ?? 0) > 0)) {
    missingInfo.push(
      "Gutters are measured but not priced: enter a gutter price per metre to include them.",
    );
  }
  if (includeRoof && !((normalized.prices.insulation_per_m2 ?? 0) > 0)) {
    missingInfo.push(
      "Ceiling insulation is measured but not priced: enter a price per m² to include it.",
    );
  }
  if (!input.has_engineer_schedule) {
    missingInfo.push(
      "Engineer-supplied structural schedule, structural concrete quantities are preliminary estimates based on architectural dimensions only.",
    );
  }
  if (input.internal_wall_length <= 0) {
    missingInfo.push(
      "Internal wall layout, internal partition walls not specified. Wall quantities may be understated.",
    );
  }
  if (!input.drawing_analysis) {
    missingInfo.push(
      "Architectural drawing, no drawing uploaded. Dimensions are user-entered and should be verified against actual plans.",
    );
  }
  // Only claim there are no openings when there really are none. Reading the
  // legacy list alone told a user who had entered a full schedule that nothing
  // was deducted, directly contradicting the takeoff beside it.
  const suppliedOpenings =
    (input.openingGroups ?? []).length + (input.openings ?? []).length;
  if (suppliedOpenings === 0) {
    missingInfo.push(
      "Door/window openings not specified, wall quantities include the full gross area with no deductions.",
    );
  }

  return {
    project_name: input.project_name || "Untitled Project",
    location: input.location || "Not specified",
    building_type: input.building_type,
    number_of_floors: input.number_of_floors,
    // Use the METRIC input, in ft mode the raw values are feet and must not
    // be reported as m².
    total_floor_area: round(
      normalized.building_length *
        normalized.building_width *
        normalized.number_of_floors +
        Math.max(0, normalized.ground_floor_extra_area ?? 0) +
        Math.max(0, normalized.upper_floor_extra_area ?? 0),
    ),
    construction_stage:
      "SITE → FOUNDATION → GROUND FLOOR → WALLS → STRUCTURAL FRAME → ROOF → READY FOR FINISHING",
    confidence: confidence.level,
    confidence_reason: confidence.reason,
    stages,
    shopping_list: shoppingList,
    reinforcement_breakdown: stages.find((s) => s.reinforcement_breakdown)
      ?.reinforcement_breakdown,
    structural_typology: resolvedTypology,
    typology_assembly: typologyAssembly,
    suspended_floor_takeoff: suspendedTakeoff,
    materials_total: round(materialsTotal),
    labour_total: round(labourTotal),
    role_labour: roleLines
      .filter((r) => r.total > 0)
      .map((r) => ({ role: r.role, total: round(r.total), note: r.note })),
    wastage_allowance: round(wastageAllowance),
    contingency: round(contingency),
    grand_total: round(grandTotal),
    // The opening schedule the takeoff actually used, by category.
    openings_schedule: {
      groups: openingScheduleTotals.groups,
      totalCount: openingScheduleTotals.totalCount,
      totalAreaM2: openingScheduleTotals.totalAreaM2,
      revealPerimeterM: openingScheduleTotals.revealPerimeterM,
      byCategory: openingScheduleTotals.byCategory,
    },
    assumptions,
    limitations,
    missing_info: missingInfo,
    price_date: normalized.prices.price_date,
    price_source: normalized.prices.price_source,
    price_age_days: Math.floor(
      (Date.now() - new Date(normalized.prices.price_date).getTime()) /
        (1000 * 60 * 60 * 24),
    ),
    price_stale:
      Math.floor(
        (Date.now() - new Date(normalized.prices.price_date).getTime()) /
          (1000 * 60 * 60 * 24),
      ) > 30,
  };
}

// ── Default price/labour/wastage configs (Nigerian market defaults) ──

export const DEFAULT_PRICES = {
  // NG market survey 2026-10-10 (web-verified; see
  // price-scanner.ts FALLBACK_PRICES for per-item sources — the two
  // catalogs now carry the SAME values so engine fallbacks and the
  // admin price updater agree).
  // Owner-set NG price 2026-12-17 (the price book holds the same figure;
  // the page reads the book, this is only the pre-load reference).
  cement_per_bag: 13000,
  block_per_piece: 800, // 9-inch vibrated hollow block
  sand_per_m3: 21000, // sharp sand per m³ (reference only)
  sand_per_trip: 80000, // per 5-tonne trip = 3.13 m³ at 1,600 kg/m³, PRIMARY
  granite_per_m3: 30000, // 3/4" granite per m³ (reference only)
  granite_per_trip: 160000, // per 5-tonne trip = 3.13 m³, PRIMARY
  hardcore_per_m3: 18000, // hardcore stone/laterite
  reinforcement_per_tonne: 950000, // bulk steel per tonne (fallback)
  // Per-diameter rebar prices (₦ per 12m standard length)
  rebar_12mm_per_length: 10500, // 12mm × 12m, common for columns/slabs
  rebar_16mm_per_length: 17000, // 16mm × 12m, common for columns/beams
  rebar_20mm_per_length: 26000, // 20mm × 12m, heavy columns/beams
  rebar_25mm_per_length: 45000, // 25mm × 12m, major beams/columns
  binding_wire_per_kg: 2000, // annealed binding wire
  timber_per_m: 1550, // 2×4 timber per linear meter (~N470/ft)
  roofing_sheet_per_piece: 9800, // long-span aluminium 0.5mm (N6,500/m² × 1.5m²)
  ridge_cap_per_meter: 2500, // aluminium ridge cap
  roofing_screws_per_piece: 150, // roofing screws with washers
  fascia_per_meter: 3000, // fascia board
  dpc_per_meter: 2300, // DPC roll
  dpm_per_m2: 2500, // DPM membrane
  formwork_per_m2: 8000, // plywood formwork + nails
  // Adjustable steel prop, bought outright. Jiji.ng Orile listings, November
  // 2026: new 3 m prop ₦24,000 (ABSAAD Steel), used ₦20,000-20,500, heavy-duty
  // 3 m ₦32,000. The new price is used because a homeowner buying for one job
  // expects new stock; edit it in Step 8 if you are buying used.
  props_per_piece: 24000,
  // Long span by cover area: N6,500/m² (the same survey as the panel price).
  roofing_sheet_per_m2: 6500,
  // 6-inch hollow hand-moulded partition block, N650-750 at Lagos yards,
  // Landalyst 7 Dec 2026.
  internal_block_per_piece: 700,
  // The survey date, not today: a fixed list must age like one.
  price_date: "2027-01-01",
  price_source:
    "FRELUX reference prices, Nigerian market (edit in Step 8; verify before ordering)",
};

/**
 * All-zero prices: the base a non-Nigerian price book is laid over, so a price
 * the book does not carry is unpriced rather than a naira figure.
 */
export const ZERO_PRICES: PriceConfig = {
  cement_per_bag: 0,
  block_per_piece: 0,
  sand_per_m3: 0,
  sand_per_trip: 0,
  granite_per_m3: 0,
  granite_per_trip: 0,
  hardcore_per_m3: 0,
  reinforcement_per_tonne: 0,
  rebar_12mm_per_length: 0,
  rebar_16mm_per_length: 0,
  rebar_20mm_per_length: 0,
  rebar_25mm_per_length: 0,
  binding_wire_per_kg: 0,
  timber_per_m: 0,
  roofing_sheet_per_piece: 0,
  ridge_cap_per_meter: 0,
  roofing_screws_per_piece: 0,
  fascia_per_meter: 0,
  dpc_per_meter: 0,
  dpm_per_m2: 0,
  formwork_per_m2: 0,
  price_date: "",
  price_source: "",
};

export interface RoleLabourLine {
  role: string;
  total: number;
  note: string;
}

/**
 * Day-rate labour on top of the measured rates, without paying a trade twice.
 */
export function buildRoleLabour(
  L: LabourConfig,
  materialsTotal: number,
  taskLabourTotal: number,
): RoleLabourLine[] {
  const lines: RoleLabourLine[] = [];
  const day = (
    role: string,
    rate: number,
    days: number,
    coveredBy: string | null,
  ) => {
    if (coveredBy) {
      if (rate * days > 0)
        lines.push({
          role,
          total: 0,
          note: `${role} days are not added: that work is already paid by the ${coveredBy} rate.`,
        });
      return;
    }
    const total = rate * days;
    if (total > 0)
      lines.push({
        role,
        total,
        note: `${role}: ${days} days at ${rate} per day`,
      });
  };
  day(
    "Bricklayer",
    L.bricklayer_per_day,
    L.bricklayer_days,
    L.blockwork_per_block > 0 ? "per-block" : null,
  );
  day(
    "Carpenter",
    L.carpenter_per_day,
    L.carpenter_days,
    L.formwork_per_m2 > 0 || L.roofing_per_m2 > 0
      ? "formwork and roofing"
      : null,
  );
  day(
    "Concrete labourer",
    L.concrete_labourer_per_day,
    L.concrete_labourer_days,
    L.concrete_per_m3 > 0 ? "per-m³ concrete" : null,
  );
  day("Foreman", L.foreman_per_day, L.foreman_days, null);
  day("Supervisor", L.supervisor_per_day, L.supervisor_days, null);
  if (L.contractor_fee_type === "percent") {
    const pct = Math.max(0, L.contractor_fee_percent ?? 0);
    const total = ((materialsTotal + taskLabourTotal) * pct) / 100;
    if (total > 0)
      lines.push({
        role: "Contractor",
        total,
        note: `Contractor's fee: ${pct}% of materials and measured labour`,
      });
  } else if (L.contractor_fee_type === "contract") {
    if (L.contractor_fee > 0)
      lines.push({
        role: "Contractor",
        total: L.contractor_fee,
        note: "Contractor's fee: lump sum as entered",
      });
  } else {
    const total = L.contractor_fee * L.contractor_days;
    if (total > 0)
      lines.push({
        role: "Contractor",
        total,
        note: `Contractor's fee: ${L.contractor_days} days at ${L.contractor_fee} per day`,
      });
  }
  return lines;
}

/** All-zero labour: what a market with no supplied rates gets instead of naira. */
export const ZERO_LABOUR: LabourConfig = {
  excavation_per_m3: 0,
  blockwork_per_block: 0,
  concrete_per_m3: 0,
  reinforcement_per_tonne: 0,
  formwork_per_m2: 0,
  roofing_per_m2: 0,
  blinding_per_m3: 0,
  hardcore_per_m3: 0,
  sand_filling_per_m3: 0,
  compaction_per_m3: 0,
  backfilling_per_m3: 0,
  general_labour_per_day: 0,
  general_labour_days: 0,
  bricklayer_per_day: 0,
  bricklayer_days: 0,
  contractor_fee: 0,
  contractor_fee_type: "contract",
  contractor_days: 0,
  supervisor_per_day: 0,
  supervisor_days: 0,
  foreman_per_day: 0,
  foreman_days: 0,
  carpenter_per_day: 0,
  carpenter_days: 0,
  concrete_labourer_per_day: 0,
  concrete_labourer_days: 0,
};

export const DEFAULT_LABOUR: LabourConfig = {
  // NG web-verified labour survey 2026-10-10:
  // - block laying N150-200/block (nigeriabuildingcost.ng; mason+tender
  //   180-200 blocks/day)
  // - masons N8,000-18,000/day (buildwithease 2026); labourers N5,000-10,000
  //   (ogabuild 2026); concrete/rebar labour ~10-15% of material cost
  excavation_per_m3: 4000, // manual excavation, verified band N3,000-5,000/m3
  blockwork_per_block: 180, // per block laid, verified N150-200 (2026)
  concrete_per_m3: 12000, // per m³ cast, ~10-15% of concrete material cost
  reinforcement_per_tonne: 130000, // per tonne fixed, cut+bend+fix 2026 quotes
  formwork_per_m2: 6000, // per m² erected/removed, N4,000-8,000 band
  roofing_per_m2: 6000, // per m² roof area, crew day-rate basis
  blinding_per_m3: 10000, // per m³
  hardcore_per_m3: 7000, // per m³
  sand_filling_per_m3: 6000, // per m³
  compaction_per_m3: 3500, // per m³
  backfilling_per_m3: 3000, // per m³
  general_labour_per_day: 8000, // labourer, verified N5,000-10,000/day
  general_labour_days: 5,
  // Nigerian construction role-based daily rates
  bricklayer_per_day: 12000, // mason, verified N8,000-18,000/day
  bricklayer_days: 20,
  contractor_fee: 600000, // used only for the lump-sum or daily fee types
  // The fee scales with the job: 5% of materials plus measured labour.
  contractor_fee_type: "percent",
  contractor_fee_percent: 5,
  contractor_days: 30,
  supervisor_per_day: 12000, // per day
  supervisor_days: 30,
  foreman_per_day: 10000, // senior tradesman, above mason band
  foreman_days: 25,
  carpenter_per_day: 10000, // per day, N8,000-12,000 band
  carpenter_days: 15,
  concrete_labourer_per_day: 7000, // per day, labourer band
  concrete_labourer_days: 15,
};

export const DEFAULT_WASTAGE: WastageConfig = {
  blocks: 5,
  cement: 5,
  concrete: 5,
  fascia: 5,
  formwork: 10,
  sand: 10,
  granite: 10,
  reinforcement: 3,
  timber: 10,
  roofing_sheets: 5,
  hardcore: 5,
};

export const CALCULATOR_TYPE = "build_to_roof";
