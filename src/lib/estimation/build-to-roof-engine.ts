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
} from "@/types/build-to-roof";
import { rebarMassPerM } from "./shared/rebar-mass";
import { resolveCementBag } from "@/config/cement-bag";
import { resolveRebarStockLength } from "@/config/steel-stock";
import {
  calculateSuspendedFloorAndStair,
  type SuspendedFloorStairResult,
} from "@/lib/engineering/suspended-floor-stair";

/** Bag mass for the run; a market with no configured bag falls back to 50 kg. */
function bagKgForMarket(market: string | undefined): number {
  if (!market) {
    throw new RangeError(
      "A market code is required before cement bags are priced: packs are 25, 40, 42.6 and 50 kg by market.",
    );
  }
  const resolved = resolveCementBag(market);
  if (!resolved.isMarketSpecific) {
    throw new RangeError(
      `No cement pack weight is configured for ${market || "the supplied market"}; add it before pricing cement bags.`,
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

// Foundation blockwork courses below DPC, used only when the trench geometry
// cannot be resolved. The courses are derived from the trench (see the
// foundation stage): depth less blinding and footing, plus the one course that
// normally sits above ground to the DPC.
export const FOUNDATION_COURSES = 4;

// Blockwork carried above ground to the damp proof course, in metres. One
// course of a 225 mm block with a 12.5 mm joint is 0.2375 m, so 0.15 m is the
// half course that keeps a typical 0.9 m trench at four courses while letting a
// deep trench take five and a shallow one three.
export const DPC_ABOVE_GROUND_M = 0.15;

/**
 * Foundation blockwork height and course count, from the trench the estimate
 * actually describes: the depth less blinding and footing, plus the course that
 * normally sits above ground to the DPC, divided by one block plus one joint.
 */
export function foundationCoursesFor(input: {
  foundation_depth: number;
  blinding_thickness: number;
  footing_thickness: number;
  block_height: number;
}): { courseHeight: number; courses: number } {
  const courseHeight = input.block_height * 0.0254 + MORTAR_JOINT_THICKNESS;
  const height =
    input.foundation_depth -
    input.blinding_thickness -
    input.footing_thickness +
    DPC_ABOVE_GROUND_M;
  return {
    courseHeight,
    courses: Math.max(1, Math.ceil(height / courseHeight)),
  };
}

/** Height of foundation blockwork that sits below ground, in metres. */
export function belowGroundBlockworkHeight(input: {
  foundation_depth: number;
  blinding_thickness: number;
  footing_thickness: number;
}): number {
  return Math.max(
    0,
    input.foundation_depth - input.blinding_thickness - input.footing_thickness,
  );
}

/**
 * Floor area inside the external walls, less the footprint of internal walls.
 * Hardcore, sand filling, the ground slab and the DPM all sit inside the
 * walls; measuring them over the outside footprint overstated them by the wall
 * area (audit item 6).
 */
export function insideFloorArea(input: {
  building_length: number;
  building_width: number;
  wall_thickness: number;
  internal_wall_length: number;
  internal_wall_thickness: number;
}): number {
  const t = input.wall_thickness;
  const clear =
    Math.max(0, input.building_length - 2 * t) *
    Math.max(0, input.building_width - 2 * t);
  return Math.max(
    0,
    clear - input.internal_wall_length * input.internal_wall_thickness,
  );
}

/**
 * Wet mortar per m² of blockwork: one bed joint per course and one head joint
 * per unit. Shared by the walls and the foundation blockwork so both follow
 * one rule (audit item 8).
 */
export function mortarPerM2For(input: {
  wall_thickness: number;
  block_height: number;
  block_length: number;
}): number {
  const joint = MORTAR_JOINT_THICKNESS;
  const courseM = input.block_height * 0.0254 + joint;
  const unitM = input.block_length * 0.0254 + joint;
  return input.wall_thickness * joint * (1 / courseM + 1 / unitM);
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
  const ratePerM3 =
    pricePerTrip > 0 ? pricePerTrip / M3_PER_TRIP : Math.max(0, pricePerM3);

  const orderLabel = isSand ? sandPurchaseLabel(finalM3, "NG") : null;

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
    weight_tonnes: isSand ? sandTonnes(finalM3, "NG") : undefined,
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
 * For the standard 18″×9″ block with the 25 mm engine joint this gives
 * ≈ 8.18 blocks/m² (the joint-free face-area figure was 9.57/m², a ~15%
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
      rafterRuns: commons * 2 + jacks * 2,
      rafterLengthM: round(
        commons * 2 * slopeLength + jacks * 2 * (slopeLength / 2),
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

function getRebarPriceForDiameter(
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

export function buildReinforcementBreakdown(
  members: StructuralMemberInput[],
  wastagePercent: number,
  prices: PriceConfig,
  stockLengthM: number = REBAR_STANDARD_LENGTH,
): ReinforcementBreakdown {
  const aggregates = new Map<string, RebarAggregate>();

  for (const member of members) {
    // Main bars
    if (member.bar_diameter_mm && member.bar_count_main) {
      const key = `${member.bar_diameter_mm}_main`;
      const mainBarLength = member.bar_length_main ?? member.length;
      const totalLength =
        member.bar_count_main * mainBarLength * member.quantity;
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

function calcSiteAndFoundation(input: BuildToRoofInput): StageResult {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];

  const perimeter = 2 * (input.building_length + input.building_width);
  const footprintArea = input.building_length * input.building_width;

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

  // 3. Blinding concrete
  // Blinding is poured under the strip footing, so it follows the trench with
  // the standard 100 mm projection each side. Charging it over the whole
  // footprint put 11.25 m³ of concrete under a 150 m² bungalow where 3.3 m³
  // belongs in the ground.
  // The blinding lines the bottom of the trench, so it is the trench width.
  // A wider blinding than the excavation was concrete poured into soil that
  // was never dug (audit item 4).
  const blindingWidth = input.foundation_width;
  const blindingArea = perimeter * blindingWidth;
  const blindingVol = blindingArea * input.blinding_thickness;
  quantities.push(
    qtyLine(
      "Blinding concrete volume",
      "Perimeter × Trench width × Blinding thickness",
      {
        perimeter,
        blinding_width: round(blindingWidth),
        blinding_thickness: input.blinding_thickness,
      },
      blindingVol,
      "m³",
      input.wastage.concrete,
    ),
  );
  const blindingMats = concreteToMaterials(
    blindingVol,
    input.concrete_mix_cement,
    input.concrete_mix_sand,
    input.concrete_mix_granite,
    bagKgForMarket(input.market_code),
  );
  materials.push(
    matLine(
      "Cement (blinding)",
      "bags",
      blindingMats.cement_bags,
      input.wastage.concrete,
      input.prices.cement_per_bag,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Sand (blinding)",
      blindingMats.sand_m3,
      input.wastage.concrete,
      input.prices.sand_per_trip,
      input.prices.sand_per_m3,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Granite (blinding)",
      blindingMats.granite_m3,
      input.wastage.concrete,
      input.prices.granite_per_trip,
      input.prices.granite_per_m3,
      input.prices.price_source,
    ),
  );
  labour.push(
    labLine("Blinding labour", "m³", blindingVol, input.labour.blinding_per_m3),
  );

  // 4. Foundation concrete (strip footing), FIX: uses configurable footing_thickness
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
      input.wastage.concrete,
    ),
  );
  const foundMats = concreteToMaterials(
    foundationConcreteVol,
    input.concrete_mix_cement,
    input.concrete_mix_sand,
    input.concrete_mix_granite,
    bagKgForMarket(input.market_code),
  );
  materials.push(
    matLine(
      "Cement (foundation)",
      "bags",
      foundMats.cement_bags,
      input.wastage.concrete,
      input.prices.cement_per_bag,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Sand (foundation)",
      foundMats.sand_m3,
      input.wastage.concrete,
      input.prices.sand_per_trip,
      input.prices.sand_per_m3,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Granite (foundation)",
      foundMats.granite_m3,
      input.wastage.concrete,
      input.prices.granite_per_trip,
      input.prices.granite_per_m3,
      input.prices.price_source,
    ),
  );
  labour.push(
    labLine(
      "Concrete labour",
      "m³",
      foundationConcreteVol,
      input.labour.concrete_per_m3,
    ),
  );

  // 5. Hardcore filling, FIX: now has material cost
  const floorArea = insideFloorArea(input);
  const hardcoreVol = floorArea * input.hardcore_thickness;
  quantities.push(
    qtyLine(
      "Hardcore filling volume",
      "Inside floor area × Hardcore thickness",
      {
        inside_floor_area: round(floorArea),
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

  // 6. Compaction of hardcore, FIX: added compaction labour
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

  // 7. Sand filling (over hardcore, below DPC)
  const sandFillThickness = input.sand_filling_thickness ?? 0.05; // configurable, default 50mm
  const sandFillVol = floorArea * sandFillThickness;
  quantities.push(
    qtyLine(
      "Sand filling volume",
      "Inside floor area × Sand filling thickness",
      { inside_floor_area: round(floorArea), thickness: sandFillThickness },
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

  // 8. Backfilling (excavated soil returned into the trench)
  // Both the blinding and the footing sit inside the trench, so both displace
  // soil. Subtracting only the concrete overstated the backfill.
  // The foundation blockwork below ground also displaces soil (audit item 5).
  const belowGroundBlockVol =
    perimeter * belowGroundBlockworkHeight(input) * input.block_width * 0.0254;
  const backfillVol = Math.max(
    0,
    excavationVol - foundationConcreteVol - blindingVol - belowGroundBlockVol,
  );
  if (backfillVol > 0) {
    quantities.push(
      qtyLine(
        "Backfilling volume",
        "Excavation vol − Foundation concrete − Blinding − Blockwork below ground",
        {
          excavation: excavationVol,
          foundation_concrete: foundationConcreteVol,
          blinding: round(blindingVol),
          blockwork_below_ground: round(belowGroundBlockVol),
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

  // 9. DPC. The length field was only ever a switch: the quantity ignored the
  // number typed and always used the derived run. A typed length is now the
  // measured run, because the reader who measures 42 m off a drawing is right
  // and the perimeter plus internal walls is the fallback when nothing is typed.
  if (input.dpc_length > 0) {
    const derivedDpcLength = perimeter + input.internal_wall_length;
    const dpcLength = input.dpc_length;
    quantities.push(
      qtyLine(
        "DPC length",
        "Length entered, shown against perimeter + internal walls",
        {
          entered: input.dpc_length,
          perimeter,
          internal_walls: input.internal_wall_length,
          derived_run: derivedDpcLength,
        },
        dpcLength,
        "m",
        0,
      ),
    );
    materials.push(
      matLine(
        "DPC roll",
        "m",
        dpcLength,
        0,
        input.prices.dpc_per_meter,
        input.prices.price_source,
      ),
    );
  }

  // 10a. Internal load-bearing wall foundation
  // Internal walls are blockwork, so they need the same detail: excavation,
  // blinding, footing concrete and blockwork to DPC. The old model built only
  // the external perimeter while the DPC line already crossed the internal
  // walls, leaving the internal blockwork without a foundation under it.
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
        "Internal wall length × Internal footing width × Blinding thickness",
        {
          internal_length: input.internal_wall_length,
          blinding_width: round(
            internalFootingWidth,
          ),
          blinding_thickness: input.blinding_thickness,
        },
        internalBlindingVol,
        "m³",
        input.wastage.concrete,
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
        input.wastage.concrete,
      ),
    );
    const internalBlindingMats = concreteToMaterials(
      internalBlindingVol,
      input.concrete_mix_cement,
      input.concrete_mix_sand,
      input.concrete_mix_granite,
      bagKgForMarket(input.market_code),
    );
    const internalFoundMats = concreteToMaterials(
      internalFoundationConcreteVol,
      input.concrete_mix_cement,
      input.concrete_mix_sand,
      input.concrete_mix_granite,
      bagKgForMarket(input.market_code),
    );
    materials.push(
      matLine(
        "Cement (internal footing)",
        "bags",
        internalFoundMats.cement_bags + internalBlindingMats.cement_bags,
        input.wastage.concrete,
        input.prices.cement_per_bag,
        input.prices.price_source,
      ),
    );
    materials.push(
      matLineTrips(
        "Sand (internal footing)",
        internalFoundMats.sand_m3 + internalBlindingMats.sand_m3,
        input.wastage.concrete,
        input.prices.sand_per_trip,
        input.prices.sand_per_m3,
        input.prices.price_source,
      ),
    );
    materials.push(
      matLineTrips(
        "Granite (internal footing)",
        internalFoundMats.granite_m3 + internalBlindingMats.granite_m3,
        input.wastage.concrete,
        input.prices.granite_per_trip,
        input.prices.granite_per_m3,
        input.prices.price_source,
      ),
    );
    // Labour follows the operation that is actually being paid for. The old
    // single line charged the concrete volume at the excavation rate and left
    // the blinding unpriced.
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
    // The internal trench is excavated and then refilled around the footing and
    // blinding. External backfill is computed above from the external trench
    // only, so without this the internal refill was never ordered or paid for.
    const internalBackfillVol = Math.max(
      0,
      internalExcavationVol -
        internalFoundationConcreteVol -
        internalBlindingVol -
        input.internal_wall_length *
          belowGroundBlockworkHeight(input) *
          input.block_width *
          0.0254,
    );
    if (internalBackfillVol > 0) {
      quantities.push(
        qtyLine(
          "Internal wall backfilling volume",
          "Internal excavation − Internal footing concrete − Internal blinding − Blockwork below ground",
          {
            excavation: round(internalExcavationVol),
            concrete: round(internalFoundationConcreteVol),
            blinding: round(internalBlindingVol),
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

  // 10. Foundation blockwork (up to DPC), FIX: includes mortar joints in height
  // Courses follow the trench, not a fixed four: see foundationCoursesFor.
  const { courseHeight, courses: foundationCourses } =
    foundationCoursesFor(input);
  const foundationBlockHeight = courseHeight * foundationCourses;
  const foundationLength =
    perimeter + (includeInternalFooting ? input.internal_wall_length : 0);
  const foundationWallArea = foundationLength * foundationBlockHeight;
  const blocksPerM2Val = blocksPerM2(input.block_length, input.block_height);
  const foundationBlocks = foundationWallArea * blocksPerM2Val;
  quantities.push(
    qtyLine(
      "Foundation blocks",
      "Foundation wall area (external + internal) × Blocks per m²",
      {
        wall_area: foundationWallArea,
        blocks_per_m2: blocksPerM2Val,
        courses: foundationCourses,
        course_height: courseHeight,
      },
      foundationBlocks,
      "pcs",
      input.wastage.blocks,
    ),
  );
  materials.push(
    matLine(
      "Blocks (foundation)",
      "pcs",
      foundationBlocks,
      input.wastage.blocks,
      input.prices.block_per_piece,
      input.prices.price_source,
    ),
  );

  // Mortar for foundation blockwork
  const foundationMortarVol = foundationWallArea * mortarPerM2For(input);
  const foundMortarMats = mortarToMaterials(
    foundationMortarVol,
    input.mortar_mix_cement,
    input.mortar_mix_sand,
    bagKgForMarket(input.market_code),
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
    ),
  );
  labour.push(
    labLine(
      "Blockwork labour (foundation)",
      "blocks",
      foundationBlocks,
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

  const floorArea = insideFloorArea(input);

  // Sand filling over the hardcore is calculated ONCE, in the Site &
  // Foundation stage (over hardcore, below DPC). The same physical layer
  // must not also be priced here, that was double-counting.
  // Oversite concrete (ground floor slab)
  const slabThickness = input.slab_thickness_m ?? DEFAULT_SLAB_THICKNESS_M;
  const slabThicknessSource =
    input.slab_thickness_m === undefined ? "default" : "entered";
  const slabVol = floorArea * slabThickness;
  quantities.push(
    qtyLine(
      "Ground floor concrete volume",
      `Inside floor area × Slab thickness (${Math.round(slabThickness * 1000)} mm, ${slabThicknessSource})`,
      { inside_floor_area: round(floorArea), slab_thickness: slabThickness },
      slabVol,
      "m³",
      input.wastage.concrete,
    ),
  );

  const slabMats = concreteToMaterials(
    slabVol,
    input.concrete_mix_cement,
    input.concrete_mix_sand,
    input.concrete_mix_granite,
    bagKgForMarket(input.market_code),
  );
  materials.push(
    matLine(
      "Cement (ground floor)",
      "bags",
      slabMats.cement_bags,
      input.wastage.concrete,
      input.prices.cement_per_bag,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Sand (ground floor)",
      slabMats.sand_m3,
      input.wastage.concrete,
      input.prices.sand_per_trip,
      input.prices.sand_per_m3,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Granite (ground floor)",
      slabMats.granite_m3,
      input.wastage.concrete,
      input.prices.granite_per_trip,
      input.prices.granite_per_m3,
      input.prices.price_source,
    ),
  );
  labour.push(
    labLine(
      "Concrete labour (ground floor)",
      "m³",
      slabVol,
      input.labour.concrete_per_m3,
    ),
  );

  // DPM under the slab. Its quantity is the slab footprint, so its presence
  // follows the slab: gating it on the DPC length meant a plan that left the
  // wall DPC blank lost the under-slab membrane entirely, while a plan with a
  // DPC in the walls got one whether or not concrete was being poured.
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

function calcWalls(input: BuildToRoofInput): StageResult {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];

  const perimeter = 2 * (input.building_length + input.building_width);
  const wallHeight = input.floor_to_floor_height * input.number_of_floors;

  // External wall area
  const externalGrossArea = perimeter * wallHeight;
  // Internal wall area
  const internalGrossArea = input.internal_wall_length * wallHeight;

  // Opening deductions, through the shared openings model.
  //
  // A structural wall deducts an opening in full: block is not laid where a
  // window goes. That is deliberately different from the finishing-trade rule
  // (85% between 0.5 and 3 m2), and both policies now live in one place.
  const openingSchedule = normaliseOpenings(
    input.openingGroups ?? input.openings ?? [],
    { metres: !input.openingGroups },
  );
  const openingScheduleTotals = openingTotals(openingSchedule.groups);
  const openingArea = structuralDeduction(openingSchedule.groups).deductionM2;

  const netWallArea = Math.max(
    0,
    externalGrossArea + internalGrossArea - openingArea,
  );

  quantities.push(
    qtyLine(
      "External wall gross area",
      "Perimeter × Wall height × Floors",
      { perimeter, wall_height: wallHeight, floors: input.number_of_floors },
      externalGrossArea,
      "m²",
      0,
    ),
  );
  quantities.push(
    qtyLine(
      "Internal wall gross area",
      "Internal wall length × Wall height × Floors",
      { internal_length: input.internal_wall_length, wall_height: wallHeight },
      internalGrossArea,
      "m²",
      0,
    ),
  );
  quantities.push(
    qtyLine(
      "Opening deductions",
      "Σ (door width × height × count) + Σ (window width × height × count)",
      { opening_area: openingArea },
      -openingArea,
      "m²",
      0,
    ),
  );
  quantities.push(
    qtyLine(
      "Net wall area",
      "External + Internal − Openings",
      {
        external: externalGrossArea,
        internal: internalGrossArea,
        openings: openingArea,
      },
      netWallArea,
      "m²",
      0,
    ),
  );

  // Blocks
  const blocksM2 = blocksPerM2(input.block_length, input.block_height);
  const totalBlocks = netWallArea * blocksM2;
  quantities.push(
    qtyLine(
      "Blocks required",
      "Net wall area × Blocks per m²",
      { net_area: netWallArea, blocks_per_m2: blocksM2 },
      totalBlocks,
      "pcs",
      input.wastage.blocks,
    ),
  );
  materials.push(
    matLine(
      "Blocks (walls)",
      "pcs",
      totalBlocks,
      input.wastage.blocks,
      input.prices.block_per_piece,
      input.prices.price_source,
    ),
  );

  // Mortar follows the joints, not the wall thickness alone: one horizontal
  // bed joint per course and one head joint per unit, so the wet volume per m²
  // is t × joint × (1/(height + joint) + 1/(length + joint)). The old linear
  // 0.03 × (t / 0.225) rescaled a Nigerian 225 mm baseline onto every masonry
  // unit and overstated mortar on thinner units and on thin-bed systems.
  const mortarPerM2 = mortarPerM2For(input);
  const mortarVol = netWallArea * mortarPerM2;
  const mortarMats = mortarToMaterials(
    mortarVol,
    input.mortar_mix_cement,
    input.mortar_mix_sand,
    bagKgForMarket(input.market_code),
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
    ),
  );

  // Labour
  labour.push(
    labLine(
      "Blockwork labour",
      "blocks",
      totalBlocks,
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

function calcStructuralFrame(input: BuildToRoofInput): StageResult {
  const quantities: QuantityLine[] = [];
  const materials: MaterialLine[] = [];
  const labour: LabourLine[] = [];

  if ((input.structural_members ?? []).length === 0) {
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

  for (const member of input.structural_members ?? []) {
    // FIX: removed redundant if/else, all member types use the same volume formula
    // vol = length × width × depth × quantity
    const vol = member.length * member.width * member.depth * member.quantity;
    totalConcreteVol += vol;

    // Formwork area, measured on the faces that are actually shuttered.
    //
    // A beam is 2 sides of depth plus one soffit of width, so its girth is
    // width + 2 × depth. The old figure was 2 × (width + depth), the full
    // perimeter of the section: it shuttered the open top of the beam, over-
    // stating a 230 × 450 beam by 0.23 m² for every metre of span (1.36 m²/m
    // against 1.13 m²/m, 20 per cent high).
    let formwork: number;
    let formworkBasis: string;
    if (member.type === "column") {
      // Four sides, so the perimeter by the height.
      formwork =
        member.length * 2 * (member.width + member.depth) * member.quantity;
      formworkBasis = `${member.length} × 2 × (${member.width} + ${member.depth}) × ${member.quantity}`;
    } else if (member.type === "slab") {
      // Soffit only.
      formwork = member.length * member.width * member.quantity;
      formworkBasis = `${member.length} × ${member.width} × ${member.quantity}`;
    } else {
      // Two sides and the soffit; the top is open.
      formwork =
        member.length * (member.width + 2 * member.depth) * member.quantity;
      formworkBasis = `${member.length} × (${member.width} + 2 × ${member.depth}) × ${member.quantity}`;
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
        `${member.length} × ${member.width} × ${member.depth} × ${member.quantity}`,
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

  // Concrete materials
  const concreteMats = concreteToMaterials(
    totalConcreteVol,
    input.concrete_mix_cement,
    input.concrete_mix_sand,
    input.concrete_mix_granite,
    bagKgForMarket(input.market_code),
  );
  materials.push(
    matLine(
      "Cement (structural)",
      "bags",
      concreteMats.cement_bags,
      input.wastage.concrete,
      input.prices.cement_per_bag,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Sand (structural)",
      concreteMats.sand_m3,
      input.wastage.concrete,
      input.prices.sand_per_trip,
      input.prices.sand_per_m3,
      input.prices.price_source,
    ),
  );
  materials.push(
    matLineTrips(
      "Granite (structural)",
      concreteMats.granite_m3,
      input.wastage.concrete,
      input.prices.granite_per_trip,
      input.prices.granite_per_m3,
      input.prices.price_source,
    ),
  );

  // Reinforcement, split by bar diameter for user-friendly output
  const rebarStockLengthM = resolveRebarStockLength(
    input.market_code ?? "NG",
  ).lengthM;
  const rebarBreakdown = buildReinforcementBreakdown(
    input.structural_members ?? [],
    input.wastage.reinforcement,
    input.prices,
    rebarStockLengthM,
  );
  const rebarTonnes = rebarBreakdown.total_weight_tonnes;

  // Add per-diameter items as material lines
  for (const item of rebarBreakdown.items) {
    materials.push({
      label: item.label,
      unit: "lengths",
      // Net (pre-wastage) length ÷ the market's stock length; wastage is
      // added by the purchase rounding, not baked into the base quantity.
      base_quantity: round(item.base_length_m / rebarStockLengthM),
      wastage_percent: input.wastage.reinforcement,
      final_quantity: item.standard_lengths,
      unit_price: item.unit_price,
      total_cost: item.total_cost,
      price_source: input.prices.price_source,
    });
  }

  // Binding wire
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

  // Formwork
  materials.push(
    matLine(
      "Formwork",
      "m²",
      totalFormworkArea,
      10,
      input.prices.formwork_per_m2,
      input.prices.price_source,
    ),
  );

  // Labour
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
    stage_label: "Structural Frame",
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
      ),
      matLineTrips(
        "Granite (slab and stair)",
        totals.aggregateM3 ?? 0,
        0,
        input.prices.granite_per_trip,
        input.prices.granite_per_m3,
        source,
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
    const acrossSlope =
      input.roof_type === "mono_pitch" ? eaveWidth : eaveWidth / 2;
    slopeLengthForSheets = acrossSlope / Math.cos(pitchRad);
    const sheetsPerSlope = Math.ceil(eaveLength / LONG_SPAN_COVER_WIDTH_M);
    const hipEndSheets =
      input.roof_type === "hip"
        ? 2 * Math.ceil(eaveWidth / 2 / LONG_SPAN_COVER_WIDTH_M)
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
  const longSpanPerMetre = isLongSpan
    ? longSpanPricePerMetre(input.prices)
    : 0;
  const sheetUnitPrice = isLongSpan
    ? longSpanPerMetre * slopeLengthForSheets
    : input.prices.roofing_sheet_per_piece;
  materials.push({
    label: "Roofing sheets",
    unit: "pcs",
    base_quantity: round(sheetCount),
    wastage_percent: input.wastage.roofing_sheets,
    final_quantity: purchaseSheets,
    unit_price: round(sheetUnitPrice),
    total_cost: round(purchaseSheets * sheetUnitPrice),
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

  // Timber, FIX: passes overhang to estimateTimberMeters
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
      timber.rafterRuns > 0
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
      "Timber",
      "m",
      timberM,
      input.wastage.timber,
      input.prices.timber_per_m,
      input.prices.price_source,
    ),
  );

  // Roofing screws. The documented rule is ten fixings for a 1.52 m2 GI panel,
  // which is a density rather than a piece count. A long-span length covers
  // 3.7 m2 and was still given ten fixings, a quarter of what the same roof
  // needs; the density is applied to the area actually ordered instead.
  const screwCount = Math.ceil(purchasedArea * SCREW_DENSITY_PER_M2);
  materials.push(
    matLine(
      "Roofing screws",
      "pcs",
      screwCount,
      5,
      input.prices.roofing_screws_per_piece,
      input.prices.price_source,
    ),
  );

  // Fascia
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
      0,
    ),
  );
  materials.push(
    matLine(
      "Fascia board",
      "m",
      fasciaLength,
      5,
      input.prices.fascia_per_meter,
      input.prices.price_source,
    ),
  );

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

// ── Consolidated shopping list ──

function consolidateMaterials(stages: StageResult[]): ConsolidatedMaterial[] {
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
    consolidated.push({
      label: outLabel,
      unit,
      total_quantity: round(total),
      unit_price: 0,
      total_cost: round(cost),
      stages: [...stagesSet],
    });
  };

  consolidate((l) => l.toLowerCase().includes("cement"), "Cement", "bags");
  // Sand & Granite are measured in trips (primary) or m³ (for small quantities)
  // The unit is already set on each material line by matLineTrips
  consolidate((l) => l.toLowerCase().includes("sand"), "Sharp Sand", "trips");
  consolidate((l) => l.toLowerCase().includes("granite"), "Granite", "trips");
  consolidate(
    (l) => l.toLowerCase().includes("hardcore"),
    "Hardcore Stone",
    "trips",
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
  if (input.internal_wall_length > 0)
    num("Internal wall thickness", input.internal_wall_thickness, 0.05, 0.6);
  nonNeg("Foundation depth", input.foundation_depth);
  nonNeg("Foundation width", input.foundation_width);
  nonNeg("Footing thickness", input.footing_thickness);
  nonNeg("Blinding thickness", input.blinding_thickness);
  nonNeg("Hardcore thickness", input.hardcore_thickness);
  num(
    "Ground floor slab thickness",
    input.slab_thickness_m ?? DEFAULT_SLAB_THICKNESS_M,
    0.05,
    0.4,
  );
  nonNeg("DPC length", input.dpc_length);
  nonNeg("Overhang", input.roof_overhang);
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
  ] as const) {
    const v = input.wastage[w];
    if (!Number.isFinite(v) || v < 0 || v > 100)
      errors.push(`Wastage (${w}) must be between 0 and 100% (got ${v})`);
  }
  for (const [k, v] of Object.entries(input.prices)) {
    if (k === "price_date" || k === "price_source") continue;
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
  const labourRates =
    marketCode === "NG"
      ? { ...DEFAULT_LABOUR, ...(input_m.labour ?? {}) }
      : input_m.labour
        ? { ...DEFAULT_LABOUR, ...input_m.labour }
        : ZERO_LABOUR;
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
    wastage: { ...DEFAULT_WASTAGE, ...(input_m.wastage ?? {}) },
    prices: { ...DEFAULT_PRICES, ...(input_m.prices ?? {}) },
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

  // Turning every stage off used to price everything silently (and still left
  // suspended floors out). Say so instead (audit item 26).
  if (stages.length === 0) {
    throw new Error(
      "Build-to-Roof input is invalid: select at least one stage (foundation, walls or roof) to estimate.",
    );
  }

  const shoppingList = consolidateMaterials(stages);

  const materialsTotal = stages.reduce(
    (s, stage) => s + stage.materials_total,
    0,
  );

  // Task-based labour total from stages
  const taskLabourTotal = stages.reduce(
    (s, stage) => s + stage.labour_total,
    0,
  );

  // Role-based labour: only roles the task rates do not already pay for.
  const roleLabour = roleLabourBreakdown(
    normalized.labour,
    materialsTotal + taskLabourTotal,
  );
  const roleLabourTotal = roleLabour.total;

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

  // Assumptions & limitations
  const assumptions: string[] = [
    ...(floorPlan.note ? [floorPlan.note] : []),
    ...(suspendedTakeoff
      ? [...suspendedTakeoff.assumptions, ...suspendedTakeoff.warnings]
      : []),
    `Structural typology assembly: ${typologyAssembly.assembly_name} (${typologyAssembly.applicable_standards})`,
    ...typologyAssembly.assumptions,

    `Labour: per-quantity task rates${roleLabour.counted.length ? `, plus ${roleLabour.counted.join(", ")}` : ""}.${roleLabour.skipped.length ? ` ${roleLabour.skipped.join(", ")} day rates are not added because the task rates already pay for that work.` : ""}`,
    ...(longSpanPriceNote ? [longSpanPriceNote] : []),
    `Concrete mix ratio: ${input.concrete_mix_cement}:${input.concrete_mix_sand}:${input.concrete_mix_granite} (cement:sand:granite)`,
    `Mortar mix ratio: ${input.mortar_mix_cement}:${input.mortar_mix_sand} (cement:sand)`,
    `Block size: ${input.block_length}" × ${input.block_height}" × ${input.block_width}" (inches)`,
    `Foundation type: ${input.foundation_type}`,
    `Footing thickness: ${normalized.footing_thickness}m`,
    `Roof type: ${input.roof_type} at ${input.roof_pitch_degrees}° pitch with ${input.roofing_material.replace(/_/g, " ")} sheets`,
    `Wall height: ${normalized.floor_to_floor_height}m per floor, ${input.number_of_floors} floor(s)`,
    `Blinding thickness: ${normalized.blinding_thickness}m`,
    `Hardcore thickness: ${normalized.hardcore_thickness}m`,
    `Ground floor slab thickness: ${Math.round((input.slab_thickness_m ?? DEFAULT_SLAB_THICKNESS_M) * 1000)} mm${input.slab_thickness_m === undefined ? " (default, not entered)" : ""}`,
    `Foundation blockwork: ${foundationCoursesFor(input).courses} courses (including mortar joints), from a ${normalized.foundation_depth}m trench less ${normalized.blinding_thickness}m blinding and ${normalized.footing_thickness}m footing, plus ${DPC_ABOVE_GROUND_M}m above ground to DPC`,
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
    `Mortar follows the joints: wall thickness × ${MORTAR_JOINT_THICKNESS * 1000} mm joint × (1 ÷ course height + 1 ÷ unit length), about 0.017 m³/m² for 9-inch block. The same rule is used for walls and foundation blockwork.`,
    "Sand filling thickness under ground floor slab defaults to 50mm, configurable in advanced settings.",
    "Material prices fluctuate frequently. Always verify current prices before procurement. Prices older than 30 days are flagged as stale.",
  ];

  const missingInfo: string[] = [];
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
        normalized.number_of_floors,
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
  cement_per_bag: 12500, // Dangote/BUA 50kg, N12,000-15,000 range
  block_per_piece: 800, // 9-inch vibrated hollow block
  sand_per_m3: 21000, // sharp sand per m³ (reference only)
  sand_per_trip: 65000, // per 5-tonne trip = 3.13 m³ at 1,600 kg/m³, PRIMARY
  granite_per_m3: 30000, // 3/4" granite per m³ (reference only)
  granite_per_trip: 95000, // per 5-tonne trip = 3.13 m³, PRIMARY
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
  dpc_per_meter: 500, // DPC roll
  dpm_per_m2: 1500, // DPM membrane
  formwork_per_m2: 8000, // plywood formwork + nails
  // Adjustable steel prop, bought outright. Jiji.ng Orile listings, November
  // 2026: new 3 m prop ₦24,000 (ABSAAD Steel), used ₦20,000-20,500, heavy-duty
  // 3 m ₦32,000. The new price is used because a homeowner buying for one job
  // expects new stock; edit it in Step 8 if you are buying used.
  props_per_piece: 24000,
  // The survey date, not the load date: a load date made every price read
  // as fresh forever (audit item 13).
  price_date: "2026-10-10",
  price_source:
    "FRELUX reference prices, Nigerian market (edit in Step 8; verify before ordering)",
};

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
  // Audit item 1: a flat ₦600k was the same for a shop and a duplex. The
  // default is now a share of the work managed (materials + task labour);
  // 3% matches the old lump sum on the 2-bedroom reference bungalow. The lump
  // sum stays available as contractor_fee with contractor_fee_type "contract".
  contractor_fee: 600000,
  contractor_fee_type: "percent",
  contractor_fee_percent: 3,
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
  sand: 10,
  granite: 10,
  reinforcement: 3,
  timber: 10,
  roofing_sheets: 5,
  hardcore: 5,
};

export const CALCULATOR_TYPE = "build_to_roof";

export type RoleLabourBreakdown = {
  total: number;
  counted: string[];
  skipped: string[];
};

/**
 * Day and contract roles added on top of the per-quantity task rates.
 *
 * Audit item 1: the bricklayer, carpenter and concrete labourer day rates paid
 * again for work the per-block, per-m² and per-m³ rates already price. A trade
 * is now paid one way: when its task rate is set, its day role is skipped and
 * named in `skipped`, so the reader sees why. Foreman and supervisor are
 * supervision, which no task rate covers, so they always count.
 *
 * The contractor fee can be a lump sum, a daily rate, or a percentage of the
 * work it manages (`contractBase`: materials plus task labour), so it scales
 * with the size of the job.
 */
export function roleLabourBreakdown(
  labour: LabourConfig,
  contractBase: number,
): RoleLabourBreakdown {
  const counted: string[] = [];
  const skipped: string[] = [];
  let total = 0;
  const role = (
    name: string,
    perDay: number,
    days: number,
    coveredByTaskRate: boolean,
  ) => {
    const cost = perDay * days;
    if (cost <= 0) return;
    if (coveredByTaskRate) {
      skipped.push(name);
      return;
    }
    counted.push(name);
    total += cost;
  };
  role(
    "Bricklayer",
    labour.bricklayer_per_day,
    labour.bricklayer_days,
    labour.blockwork_per_block > 0,
  );
  role(
    "Carpenter",
    labour.carpenter_per_day,
    labour.carpenter_days,
    labour.formwork_per_m2 > 0 && labour.roofing_per_m2 > 0,
  );
  role(
    "Concrete labourer",
    labour.concrete_labourer_per_day,
    labour.concrete_labourer_days,
    labour.concrete_per_m3 > 0,
  );
  role("Foreman", labour.foreman_per_day, labour.foreman_days, false);
  role("Supervisor", labour.supervisor_per_day, labour.supervisor_days, false);

  const fee =
    labour.contractor_fee_type === "percent"
      ? contractBase * ((labour.contractor_fee_percent ?? 0) / 100)
      : labour.contractor_fee_type === "daily"
        ? labour.contractor_fee * labour.contractor_days
        : labour.contractor_fee;
  if (fee > 0) {
    counted.push("Contractor");
    total += fee;
  }
  return { total, counted, skipped };
}
