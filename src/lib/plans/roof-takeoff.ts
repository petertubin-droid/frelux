/**
 * The roof as quantities, then as money.
 *
 * Every figure here is measured from the generated roof, not from a rule of
 * thumb: the covering is the true sloped area, the ridge and hip caps are the
 * creases the geometry found, the valley gutter is the length of the valleys,
 * the fascia and the gutter run the eaves outline, and the timber is derived
 * from the same areas. Each line carries the arithmetic that produced it, so a
 * quantity surveyor can check the sum instead of trusting it.
 *
 * Prices are never invented: a line is priced only when the caller supplies a
 * rate from the market's own price book, and anything without one is reported
 * as unpriced with its quantity intact.
 */

import type { ParametricRoof, RoofMaterialKey } from "./roof-parametric";
import { ROOF_MATERIAL_OPTIONS } from "./roof-parametric";

export type RoofTakeoffUnit = "m2" | "m" | "no" | "m3";

export interface RoofTakeoffLine {
  key: string;
  label: string;
  quantity: number;
  unit: RoofTakeoffUnit;
  /** How the quantity was measured, in words. */
  basis: string;
  /** The price book material this line is priced from, when there is one. */
  priceSlug?: string;
  rate: number | null;
  amount: number | null;
}

export interface RoofTakeoffOptions {
  /** Rafters are spaced along the eave, mm. */
  rafterSpacingMm?: number;
  /** Purlins run across the rafters, mm. */
  purlinSpacingMm?: number;
  /** Trusses are spaced along the ridge, mm. */
  trussSpacingMm?: number;
  /** Waste on the covering, percent. */
  wastePercent?: number;
  /** Price per unit, keyed by take-off line key. */
  rates?: Record<string, number | null | undefined>;
}

export interface RoofTakeoff {
  ok: boolean;
  lines: RoofTakeoffLine[];
  /** Sum of the priced lines, or null when nothing is priced. */
  subtotal: number | null;
  /** Line keys the price book holds no rate for. */
  unpriced: string[];
  /** The arithmetic, one line at a time, in the order it was done. */
  steps: string[];
  warnings: string[];
  assumptions: string[];
  settings: {
    rafterSpacingMm: number;
    purlinSpacingMm: number;
    trussSpacingMm: number;
    wastePercent: number;
  };
}

export const DEFAULT_TAKEOFF: Required<
  Pick<
    RoofTakeoffOptions,
    "rafterSpacingMm" | "purlinSpacingMm" | "trussSpacingMm" | "wastePercent"
  >
> = {
  rafterSpacingMm: 600,
  purlinSpacingMm: 900,
  trussSpacingMm: 600,
  wastePercent: 10,
};

/** Screws per sheet of covering, the usual longspan fixing. */
export const SCREWS_PER_SHEET = 12;

/** A ridge cap, hip cap or fascia board is bought in 3 m lengths. */
export const TRIM_LENGTH_M = 3;

const round = (value: number, dp = 2) => {
  const factor = 10 ** dp;
  return Math.round(value * factor) / factor;
};

/** How many whole units of `unitLength` it takes to cover `length` metres. */
export const piecesOf = (length: number, unitLength = TRIM_LENGTH_M) =>
  Math.ceil(round(length, 4) / unitLength);

export function roofTakeoff(
  roof: ParametricRoof,
  options: RoofTakeoffOptions = {},
): RoofTakeoff {
  const settings = {
    rafterSpacingMm: options.rafterSpacingMm ?? DEFAULT_TAKEOFF.rafterSpacingMm,
    purlinSpacingMm: options.purlinSpacingMm ?? DEFAULT_TAKEOFF.purlinSpacingMm,
    trussSpacingMm: options.trussSpacingMm ?? DEFAULT_TAKEOFF.trussSpacingMm,
    wastePercent: options.wastePercent ?? DEFAULT_TAKEOFF.wastePercent,
  };
  const rates = options.rates ?? {};
  const warnings: string[] = [];
  const steps: string[] = [];
  const assumptions: string[] = [
    "Quantities are measured from the generated roof geometry: the sloped area, the creases, and the eaves outline.",
    `Rafters at ${settings.rafterSpacingMm} mm, purlins at ${settings.purlinSpacingMm} mm, trusses at ${settings.trussSpacingMm} mm, covering waste ${settings.wastePercent}%.`,
    "Timber is measured in linear metres and bought in 3.6 m lengths; sizes and grades are a structural choice, not a geometry one.",
  ];

  if (!roof.ok) {
    return {
      ok: false,
      lines: [],
      subtotal: null,
      unpriced: [],
      steps,
      warnings: [
        roof.errors[0] ?? "The roof could not be built from this plan.",
      ],
      assumptions,
      settings,
    };
  }

  const lines: RoofTakeoffLine[] = [];
  const push = (
    key: string,
    label: string,
    quantity: number,
    unit: RoofTakeoffUnit,
    basis: string,
    priceSlug?: string,
  ) => {
    const rate = rates[key];
    const numericRate =
      typeof rate === "number" && Number.isFinite(rate) && rate > 0
        ? rate
        : null;
    lines.push({
      key,
      label,
      quantity: round(quantity, 3),
      unit,
      basis,
      ...(priceSlug ? { priceSlug } : {}),
      rate: numericRate,
      amount: numericRate === null ? null : round(quantity * numericRate, 2),
    });
  };

  const material =
    ROOF_MATERIAL_OPTIONS.find(
      (option) => option.key === roof.settings.material,
    ) ?? ROOF_MATERIAL_OPTIONS[0];
  const wasteFactor = 1 + settings.wastePercent / 100;

  // ---- covering ---------------------------------------------------------
  if (roof.settings.style === "flat") {
    const thickness = 0.15;
    push(
      "deck-slab",
      "Flat roof deck (concrete, 150 mm)",
      roof.planAreaM2 * thickness,
      "m3",
      `${roof.planAreaM2.toFixed(2)} m² of deck at ${thickness * 1000} mm thick`,
    );
    push(
      "deck-waterproofing",
      "Deck waterproofing",
      roof.planAreaM2,
      "m2",
      `${roof.planAreaM2.toFixed(2)} m² of deck, once`,
    );
  } else if (material.coverageM2 === null) {
    push(
      "covering",
      `${material.label} covering`,
      roof.slopedAreaM2 * 0.15,
      "m3",
      `${roof.slopedAreaM2.toFixed(2)} m² of slope at 150 mm thick`,
    );
  } else {
    const withWaste = roof.slopedAreaM2 * wasteFactor;
    const sheets = Math.ceil(round(withWaste, 4) / material.coverageM2);
    push(
      "covering",
      `${material.label}, sheets`,
      sheets,
      "no",
      `${roof.slopedAreaM2.toFixed(2)} m² of slope × ${wasteFactor.toFixed(2)} waste = ${withWaste.toFixed(2)} m², ÷ ${material.coverageM2} m² a sheet = ${sheets} sheets`,
      "roofing-sheet-per-piece",
    );
    push(
      "screws",
      "Roofing screws",
      sheets * SCREWS_PER_SHEET,
      "no",
      `${sheets} sheets × ${SCREWS_PER_SHEET} screws a sheet`,
      "roofing-screws-per-piece",
    );
    steps.push(
      `Covering: the true sloped area is ${roof.slopedAreaM2.toFixed(2)} m², so ${sheets} sheets of ${material.label.toLowerCase()}.`,
    );
  }

  // ---- the creases ------------------------------------------------------
  const ridgePieces = piecesOf(roof.ridgeLengthM);
  if (roof.ridgeLengthM > 0) {
    push(
      "ridge-caps",
      "Ridge caps",
      roof.ridgeLengthM,
      "m",
      `${roof.ridgeLengthM.toFixed(2)} m of ridge in ${ridgePieces} caps of ${TRIM_LENGTH_M} m`,
      "ridge-cap-per-meter",
    );
  }
  if (roof.hipLengthM > 0) {
    const hipPieces = piecesOf(roof.hipLengthM);
    push(
      "hip-caps",
      "Hip caps",
      roof.hipLengthM,
      "m",
      `${roof.hipLengthM.toFixed(2)} m of hip in ${hipPieces} caps of ${TRIM_LENGTH_M} m`,
      "ridge-cap-per-meter",
    );
  }
  if (roof.valleyLengthM > 0) {
    push(
      "valley-gutter",
      "Valley gutter",
      roof.valleyLengthM,
      "m",
      `${roof.valleyLengthM.toFixed(2)} m of valley, measured along the crease`,
    );
    warnings.push(
      "A valley is where a roof leaks first: allow for a valley board and a water test, not just the gutter.",
    );
  }

  // ---- the eaves --------------------------------------------------------
  if (roof.eavesPerimeterM > 0) {
    const fasciaPieces = piecesOf(roof.eavesPerimeterM);
    push(
      "fascia",
      "Fascia board",
      roof.eavesPerimeterM,
      "m",
      `${roof.eavesPerimeterM.toFixed(2)} m round the eaves in ${fasciaPieces} boards of ${TRIM_LENGTH_M} m`,
      "fascia-per-meter",
    );
    push(
      "rainwater-gutter",
      "Rainwater gutter",
      roof.eavesPerimeterM,
      "m",
      `${roof.eavesPerimeterM.toFixed(2)} m round the eaves, the same run as the fascia`,
    );
    push(
      "downpipes",
      "Downpipes",
      Math.max(1, Math.ceil(roof.eavesPerimeterM / 12)),
      "no",
      `one downpipe per 12 m of eaves on ${roof.eavesPerimeterM.toFixed(2)} m`,
    );
  }

  // ---- the structure under the covering ---------------------------------
  if (roof.slopedAreaM2 > 0) {
    const rafterSpacing = settings.rafterSpacingMm / 1000;
    const purlinSpacing = settings.purlinSpacingMm / 1000;
    const rafters = roof.slopedAreaM2 / rafterSpacing;
    const purlins = roof.slopedAreaM2 / purlinSpacing;
    push(
      "rafters",
      "Rafters",
      rafters,
      "m",
      `one rafter per ${settings.rafterSpacingMm} mm along the eaves: ${roof.slopedAreaM2.toFixed(2)} m² of slope ÷ ${rafterSpacing} m`,
      "timber-per-m",
    );
    push(
      "purlins",
      "Purlins",
      purlins,
      "m",
      `one purlin run per ${settings.purlinSpacingMm} mm up the slope: ${roof.slopedAreaM2.toFixed(2)} m² ÷ ${purlinSpacing} m`,
      "timber-per-m",
    );
    steps.push(
      `Rafters and purlins: ${rafters.toFixed(1)} m of rafter and ${purlins.toFixed(1)} m of purlin, from the sloped area and the spacings.`,
    );
  }

  const trussSpacing = settings.trussSpacingMm / 1000;
  const trusses =
    roof.ridgeLengthM > 0
      ? Math.ceil(round(roof.ridgeLengthM, 4) / trussSpacing) + 1
      : 0;
  const spanM =
    roof.settings.style === "flat" || roof.settings.pitchDeg <= 0
      ? 0
      : 2 * (roof.riseM / Math.tan((roof.settings.pitchDeg * Math.PI) / 180));
  if (trusses > 0 && spanM > 0) {
    push(
      "tie-beams",
      "Tie beams",
      trusses * spanM,
      "m",
      `${trusses} trusses at ${settings.trussSpacingMm} mm along ${roof.ridgeLengthM.toFixed(2)} m of ridge, each spanning ${spanM.toFixed(2)} m`,
      "timber-per-m",
    );
    push(
      "ridge-beam",
      "Ridge beam",
      roof.ridgeLengthM,
      "m",
      `${roof.ridgeLengthM.toFixed(2)} m of ridge, under the ridge caps`,
      "timber-per-m",
    );
    push(
      "struts",
      "Struts",
      trusses * 2 * (spanM / 3),
      "m",
      `two struts per truss, each a third of the ${spanM.toFixed(2)} m span, over ${trusses} trusses`,
      "timber-per-m",
    );
    steps.push(
      `Trusses: ${trusses} at ${settings.trussSpacingMm} mm, each spanning ${spanM.toFixed(2)} m, so ${(trusses * spanM).toFixed(1)} m of tie beam.`,
    );
  }

  const wallPlate = roof.wallPerimeterM;
  if (wallPlate > 0) {
    push(
      "wall-plate",
      "Wall plate",
      wallPlate,
      "m",
      `${wallPlate.toFixed(2)} m round the wall line under the roof, before the overhang`,
      "timber-per-m",
    );
  }

  // ---- gable and mono infill -------------------------------------------
  const infillArea = roof.infills.reduce(
    (sum, infill) => sum + infill.areaM2,
    0,
  );
  if (infillArea > 0) {
    push(
      "gable-infill",
      roof.settings.style === "mono"
        ? "Mono high side infill"
        : "Gable end infill",
      infillArea,
      "m2",
      `${roof.infills.length} vertical face(s) filling the roof to the wall line`,
    );
  }

  const priced = lines.filter((line) => line.amount !== null);
  const subtotal =
    priced.length > 0
      ? round(
          priced.reduce((sum, line) => sum + (line.amount ?? 0), 0),
          2,
        )
      : null;
  const unpriced = lines
    .filter((line) => line.amount === null)
    .map((line) => line.key);

  if (unpriced.length > 0) {
    warnings.push(
      `${unpriced.length} line${unpriced.length === 1 ? "" : "s"} has no price in this market's book and is counted but not costed.`,
    );
  }

  return {
    ok: true,
    lines,
    subtotal,
    unpriced,
    steps,
    warnings,
    assumptions,
    settings,
  };
}

/**
 * The price book keys this take-off reads, so the caller can fetch exactly
 * those and nothing else.
 */
export const ROOF_TAKEOFF_PRICE_KEYS = {
  covering: "roofing-sheet-per-piece",
  screws: "roofing-screws-per-piece",
  "ridge-caps": "ridge-cap-per-meter",
  "hip-caps": "ridge-cap-per-meter",
  fascia: "fascia-per-meter",
  rafters: "timber-per-m",
  purlins: "timber-per-m",
  "tie-beams": "timber-per-m",
  "ridge-beam": "timber-per-m",
  struts: "timber-per-m",
  "wall-plate": "timber-per-m",
} as const;

/** The material a roof setting is covered with, for a label. */
export function roofMaterialLabel(material: RoofMaterialKey): string {
  return (
    ROOF_MATERIAL_OPTIONS.find((option) => option.key === material)?.label ??
    ROOF_MATERIAL_OPTIONS[0].label
  );
}
