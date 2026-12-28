/**
 * Roof covering takeoff for the dedicated page.
 *
 * The same rules as Build-to-Roof's roofing stage, built from the same
 * exported helpers, so the two never disagree (a parity test pins this):
 *
 * - Roof area is the sum of the explicit roof planes (decomposeRoofPlanes).
 * - Fixed panels (stone coated, GI, shingle) are counted by area; waste is
 *   applied to the measured area before one purchase rounding.
 * - Long-span aluminium is ordered by the metre and cut to the slope, so it is
 *   counted in 0.9 m cover widths across each slope, plus the hip ends, and
 *   reported as sheet linear metres too.
 * - Ridge caps and hip accessories carry the 5% trim cutting allowance.
 * - Roofing screws follow the ten-per-1.52 m² GI panel density applied to the
 *   area actually ordered, plus 5%.
 * - Fascia board runs the eave perimeter, plus 5%.
 *
 * Timber framing is not counted here: the Roof Framing calculator owns it.
 */

import {
  calculateFasciaLength,
  calculateHipLength,
  calculateRidgeLength,
  decomposeRoofPlanes,
  getSheetCoverage,
  LONG_SPAN_COVER_WIDTH_M,
  normalizeRoofingMaterial,
  roofingSheetsCount,
  SCREW_DENSITY_PER_M2,
  SHEET_COVERAGE,
  TRIM_WASTAGE_PERCENT,
  type RoofPlane,
} from "@/lib/estimation/build-to-roof-engine";
import {
  requireInRange,
  requireNonNegative,
  requirePositive,
  round,
  SpecialistInputError,
  type SpecialistResult,
  type TakeoffLine,
} from "./types";

export type CoveringRoofType = "gable" | "hip" | "mono_pitch" | "flat";
export type CoveringMaterial =
  "long_span_aluminium" | "stone_coated" | "gi_sheet" | "shingle" | "custom";

export const COVERING_MATERIAL_LABELS: Record<CoveringMaterial, string> = {
  long_span_aluminium: "Long-span aluminium (cut to slope)",
  stone_coated: "Stone-coated steel tiles",
  gi_sheet: "GI corrugated sheets",
  shingle: "Asphalt shingles",
  custom: "Other panel (enter its cover area)",
};

export interface RoofCoveringInput {
  lengthM: number;
  widthM: number;
  overhangM: number;
  /** The pitch in degrees, or leave it out and give the rise and run. */
  pitchDeg?: number;
  /** Vertical rise of the roof over the run, metres. */
  pitchRiseM?: number;
  /** Horizontal run the rise is measured over, metres. */
  pitchRunM?: number;
  roofType: CoveringRoofType;
  material: CoveringMaterial;
  /** Cover area of one piece, m², for "custom" only. */
  customCoverM2?: number;
  /** Waste on sheets, percent. Build-to-Roof's default is 5. */
  sheetWastePercent?: number;
}

/** A pitch stated the three ways a site uses it. */
export interface PitchReadout {
  deg: number;
  /** Rise to run as 1 : n, the way a drawing or a string line states it. */
  ratio: string;
  /** Rise per 12 horizontal, the way a US drawing states it. */
  xIn12: number;
  /** Gradient in percent. */
  percent: number;
}

export interface PitchReadoutResult {
  pitch: PitchReadout;
  /** Where the pitch came from, for the page to print. */
  source: "degrees" | "rise and run";
}

export interface RoofCoveringResult extends SpecialistResult {
  pitch: PitchReadout;
  planes: RoofPlane[];
  roofAreaM2: number;
  sheets: number;
  purchaseSheets: number;
  slopeLengthM: number;
  ridgeM: number;
  hipM: number;
  fasciaM: number;
  screws: number;
}

const FIXING_WASTE_PERCENT = 5;
const FASCIA_WASTE_PERCENT = 5;

const ceilWaste = (qty: number, pct: number) =>
  Math.ceil(qty * (1 + pct / 100));
const withWaste = (qty: number, pct: number) => qty * (1 + pct / 100);

/**
 * A pitch read from the degrees a drawing gives.
 */
export function pitchFromDegrees(deg: number): PitchReadout {
  const d = requireInRange(deg, "Roof pitch", 1, 75);
  const rad = (d * Math.PI) / 180;
  const risePerRun = Math.tan(rad);
  return {
    deg: round(d, 1),
    ratio: `1 : ${round(1 / risePerRun, 2)}`,
    xIn12: round(risePerRun * 12, 2),
    percent: round(risePerRun * 100, 1),
  };
}

/**
 * A pitch measured on site: the vertical rise over a horizontal run. This is
 * how a roof is actually checked, with a level and a tape, and how the same
 * roof is described in the US as rise per 12.
 */
export function pitchFromRiseRun(riseM: number, runM: number): PitchReadout {
  const rise = requirePositive(riseM, "Rise");
  const run = requirePositive(runM, "Run");
  if (rise / run > 4)
    throw new SpecialistInputError(
      "A rise more than four times the run is not a roof pitch; check the two measurements.",
    );
  return pitchFromDegrees((Math.atan(rise / run) * 180) / Math.PI);
}

/**
 * The pitch to design with, whichever way it was given. Degrees win when both
 * are present, because a typed angle is the deliberate figure.
 */
export function resolvePitch(input: {
  pitchDeg?: number;
  pitchRiseM?: number;
  pitchRunM?: number;
}): PitchReadoutResult {
  const finite = (v: unknown): v is number =>
    typeof v === "number" && Number.isFinite(v);
  if (finite(input.pitchDeg))
    return { pitch: pitchFromDegrees(input.pitchDeg), source: "degrees" };
  if (finite(input.pitchRiseM) && finite(input.pitchRunM))
    return {
      pitch: pitchFromRiseRun(input.pitchRiseM, input.pitchRunM),
      source: "rise and run",
    };
  if (finite(input.pitchRiseM) || finite(input.pitchRunM))
    throw new SpecialistInputError(
      "Enter both the rise and the run to work the pitch out, or type the pitch in degrees.",
    );
  throw new SpecialistInputError(
    "Enter the roof pitch in degrees, or the rise and run it was measured over.",
  );
}

export function calculateRoofCovering(
  input: RoofCoveringInput,
): RoofCoveringResult {
  const L = requirePositive(input.lengthM, "Building length");
  const W = requirePositive(input.widthM, "Building width");
  const oh = requireNonNegative(input.overhangM, "Eave overhang");
  if (oh > 3)
    throw new SpecialistInputError("Eave overhang must be 3 m or less.");
  const flat = input.roofType === "flat";
  const resolved = flat
    ? {
        pitch: {
          deg: 0,
          ratio: "flat",
          xIn12: 0,
          percent: 0,
        } as PitchReadout,
        source: "degrees" as const,
      }
    : resolvePitch(input);
  const pitch = flat ? 0 : resolved.pitch.deg;
  const waste = requireInRange(
    input.sheetWastePercent ?? 5,
    "Sheet waste",
    0,
    30,
  );
  if (!["gable", "hip", "mono_pitch", "flat"].includes(input.roofType))
    throw new SpecialistInputError("Choose a roof type.");

  const material = normalizeRoofingMaterial(input.material);
  const planes = decomposeRoofPlanes(L, W, pitch, oh, input.roofType);
  const roofArea = round(planes.reduce((sum, p) => sum + p.sloped_area_m2, 0));
  const pitchRad = (pitch * Math.PI) / 180;
  const Le = L + 2 * oh;
  const We = W + 2 * oh;
  const isLongSpan = material === "long_span_aluminium";

  const lines: TakeoffLine[] = [];
  const warnings: string[] = [];
  const assumptions: string[] = [];

  let coverage: number;
  let sheets: number;
  let purchaseSheets: number;
  let slopeLength = 0;
  // A hip roof's ridge runs along the longer eave (decomposeRoofPlanes), so
  // its long slopes run along max(Le, We) and rise across min(Le, We) / 2.
  // Gable and mono-pitch keep the ridge / high edge along the length.
  const isHip = input.roofType === "hip";
  const alongRidge = isHip ? Math.max(Le, We) : Le;
  const acrossRidge = isHip ? Math.min(Le, We) : We;
  const acrossSlope =
    input.roofType === "mono_pitch" ? acrossRidge : acrossRidge / 2;
  if (!flat) slopeLength = acrossSlope / Math.cos(pitchRad);

  if (isLongSpan && !flat) {
    const perSlope = Math.ceil(alongRidge / LONG_SPAN_COVER_WIDTH_M);
    const hipEnds = isHip
      ? 2 * Math.ceil(acrossRidge / 2 / LONG_SPAN_COVER_WIDTH_M)
      : 0;
    const slopes = input.roofType === "mono_pitch" ? 1 : 2;
    sheets = slopes * perSlope + hipEnds;
    coverage = LONG_SPAN_COVER_WIDTH_M * slopeLength;
    purchaseSheets = ceilWaste(sheets, waste);
    lines.push({
      key: "sheets",
      label: `${COVERING_MATERIAL_LABELS.long_span_aluminium}, sheets cut to ${round(slopeLength)} m`,
      quantity: purchaseSheets,
      unit: "pcs",
      category: "Roof covering",
      basis: `${slopes} slope(s) × ceil(${round(alongRidge)} m ÷ ${LONG_SPAN_COVER_WIDTH_M} m cover)${hipEnds ? ` + ${hipEnds} hip-end sheets` : ""} = ${sheets}, + ${waste}% waste, rounded up`,
    });
    lines.push({
      key: "sheet-metres",
      label: "Long-span sheet linear metres to order",
      quantity: round(purchaseSheets * slopeLength),
      unit: "m",
      category: "Roof covering",
      basis: `${purchaseSheets} sheets × ${round(slopeLength)} m slope length (eave to ridge, includes overhang)`,
    });
    if (input.roofType === "hip")
      assumptions.push(
        "Hip-end sheets are cut from full slope lengths; the triangular offcuts are not re-used.",
      );
  } else {
    if (material === "custom") {
      coverage = requirePositive(input.customCoverM2, "Cover area per piece");
    } else {
      coverage = isLongSpan
        ? SHEET_COVERAGE.long_span_aluminium
        : getSheetCoverage(material);
    }
    sheets = roofingSheetsCount(roofArea, coverage);
    purchaseSheets = Math.ceil(withWaste(roofArea, waste) / coverage);
    lines.push({
      key: "sheets",
      label: `${COVERING_MATERIAL_LABELS[input.material] ?? input.material}`,
      quantity: purchaseSheets,
      unit: "pcs",
      category: "Roof covering",
      basis: `${roofArea} m² × (1 + ${waste}%) ÷ ${coverage} m² cover per piece, rounded up once (net ${sheets} pcs)`,
    });
    if (isLongSpan && flat)
      warnings.push(
        "A flat roof is not sheeted in long-span: the count falls back to a 1.5 m² panel. Use a membrane or a low-pitch profile approved for the slope.",
      );
  }
  if (input.material === "shingle" && pitch > 0 && pitch < 18.4)
    warnings.push(
      "Asphalt shingles generally need at least a 4:12 (18.4°) pitch, or 2:12 with a double underlayment. Check the manufacturer's minimum slope.",
    );
  if (input.material === "stone_coated" && pitch > 0 && pitch < 15)
    warnings.push(
      "Stone-coated tiles are commonly limited to about 15° or steeper; confirm the manufacturer's minimum pitch.",
    );

  const purchasedArea = purchaseSheets * coverage;

  const ridge = calculateRidgeLength(L, W, input.roofType, oh);
  if (ridge > 0) {
    lines.push({
      key: "ridge",
      label: "Ridge caps",
      quantity: round(withWaste(ridge, TRIM_WASTAGE_PERCENT)),
      unit: "m",
      category: "Roof covering",
      basis:
        input.roofType === "hip"
          ? `|L − W| = ${round(ridge)} m + ${TRIM_WASTAGE_PERCENT}% trim allowance`
          : `L + 2 × overhang = ${round(ridge)} m + ${TRIM_WASTAGE_PERCENT}% trim allowance`,
    });
  }
  let hip = 0;
  if (input.roofType === "hip") {
    hip = calculateHipLength(L, W, pitch, oh);
    lines.push({
      key: "hip",
      label: "Hip accessories (hip caps)",
      quantity: round(withWaste(hip, TRIM_WASTAGE_PERCENT)),
      unit: "m",
      category: "Roof covering",
      basis: `4 × (min(L, W)/2 + overhang) × √(2 + tan²(pitch)) = ${round(hip)} m + ${TRIM_WASTAGE_PERCENT}% trim allowance`,
    });
  }

  const screwsNet = Math.ceil(purchasedArea * SCREW_DENSITY_PER_M2);
  const screws = ceilWaste(screwsNet, FIXING_WASTE_PERCENT);
  lines.push({
    key: "screws",
    label: "Roofing screws with washers",
    quantity: screws,
    unit: "pcs",
    category: "Fixings",
    basis: `${round(purchasedArea)} m² ordered × ${round(SCREW_DENSITY_PER_M2)} per m² (10 per 1.52 m² panel) = ${screwsNet}, + ${FIXING_WASTE_PERCENT}%`,
  });

  const fascia = calculateFasciaLength(L, W, oh);
  lines.push({
    key: "fascia",
    label: "Fascia board",
    quantity: round(withWaste(fascia, FASCIA_WASTE_PERCENT)),
    unit: "m",
    category: "Roof edges",
    basis: `2 × (L + 2 × overhang) + 2 × (W + 2 × overhang) = ${round(fascia)} m + ${FASCIA_WASTE_PERCENT}%`,
  });

  lines.push({
    key: "labour",
    label: "Labour: lay roof covering",
    quantity: roofArea,
    unit: "m²",
    category: "Labour",
    basis: "Sloped roof area (Build-to-Roof prices roofing labour per m²)",
  });

  assumptions.push(
    `Rectangular ${round(L)} × ${round(W)} m footprint with one uniform ${round(oh)} m eave overhang on all four sides.`,
    flat
      ? "Flat roof: one plane at 0°, sloped area equals plan area."
      : `All planes share one ${resolved.pitch.deg}° pitch (${resolved.pitch.ratio} rise to run, ${resolved.pitch.xIn12} in 12), ${resolved.source === "rise and run" ? "worked out from the rise and run you entered" : "as you entered it"}; sloped area = plan area ÷ cos(pitch), summed plane by plane.`,
    `Sheet waste ${waste}% on the measured area; ridge and hip trims carry ${TRIM_WASTAGE_PERCENT}%; screws and fascia 5%.`,
    "Timber rafters and purlins are counted in the Roof Framing calculator, not here.",
  );

  return {
    pitch: resolved.pitch,
    planes,
    roofAreaM2: roofArea,
    sheets,
    purchaseSheets,
    slopeLengthM: round(slopeLength),
    ridgeM: round(ridge),
    hipM: round(hip),
    fasciaM: round(fascia),
    screws,
    lines,
    checks: [],
    warnings,
    assumptions,
    summary: [
      { label: "Roof surface area", value: roofArea, unit: "m²" },
      { label: "Sheets / pieces to order", value: purchaseSheets, unit: "pcs" },
      ...(isLongSpan && !flat
        ? [
            {
              label: "Slope length per sheet",
              value: round(slopeLength),
              unit: "m",
            },
          ]
        : []),
      { label: "Ridge", value: round(ridge), unit: "m" },
      ...(hip > 0 ? [{ label: "Hips", value: round(hip), unit: "m" }] : []),
      { label: "Roofing screws", value: screws, unit: "pcs" },
      { label: "Fascia", value: round(fascia), unit: "m" },
      // Last, so the quantities keep their order and the pitch still prints.
      ...(flat
        ? []
        : [{ label: "Roof pitch", value: resolved.pitch.deg, unit: "°" }]),
    ],
  };
}
