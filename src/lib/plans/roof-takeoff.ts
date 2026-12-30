/**
 * The roof as quantities, then as money.
 *
 * Every figure here is measured from the generated roof, not from a rule of
 * thumb: the covering is the true sloped area, the ridge and hip caps are the
 * creases the geometry found, the valley gutter is the length of the valleys,
 * the fascia and the gutter run the eaves outline, and the timber is derived
 * placed member by member on the roof itself (roof-framing.ts). Each line carries the arithmetic that produced it, so a
 * quantity surveyor can check the sum instead of trusting it.
 *
 * Prices are never invented: a line is priced only when the caller supplies a
 * rate from the market's own price book, and anything without one is reported
 * as unpriced with its quantity intact.
 */

import type { ParametricRoof, RoofMaterialKey } from "./roof-parametric";
import { ROOF_MATERIAL_OPTIONS } from "./roof-parametric";
import { roofFramingOf } from "./roof-framing";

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

/** A parapet stands 900 mm above a flat deck. */
export const PARAPET_HEIGHT_M = 0.9;

/** 450 x 225 mm blocks laid with a 10 mm joint: ten to a square metre. */
export const BLOCKS_PER_M2 = 10;

/** A flat deck drains through one outlet for every 40 m². */
export const DECK_M2_PER_OUTLET = 40;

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
    rateKey: string = key,
  ) => {
    // A line is priced only from the book material it names: a rate keyed to
    // the line without one would be a price for something else.
    const rate = priceSlug ? rates[rateKey] : undefined;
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
    const pieces = Math.ceil(round(withWaste, 4) / material.coverageM2);
    // Each covering is priced from its own book item: the book's roofing
    // sheet is a longspan sheet, and a shingle bundle, a concrete tile or a
    // slate is a different product at a different price, so it never takes
    // the sheet's rate. An item the market's book has not priced is counted,
    // not costed.
    const longspan = material.key.startsWith("longspan");
    const noun = material.noun ?? (longspan ? "sheets" : "tiles");
    const coveringSlug = ROOF_COVERING_PRICE_SLUGS[material.key];
    push(
      "covering",
      `${material.label}, ${noun}`,
      pieces,
      "no",
      `${roof.slopedAreaM2.toFixed(2)} m² of slope × ${wasteFactor.toFixed(2)} waste = ${withWaste.toFixed(2)} m², ÷ ${material.coverageM2} m² a ${noun.slice(0, -1)} = ${pieces} ${noun}`,
      coveringSlug,
      longspan ? "covering" : coveringRateKey(material.key),
    );
    if (longspan)
      push(
        "screws",
        "Roofing screws",
        pieces * SCREWS_PER_SHEET,
        "no",
        `${pieces} sheets × ${SCREWS_PER_SHEET} screws a sheet`,
        "roofing-screws-per-piece",
      );
    steps.push(
      `Covering: the true sloped area is ${roof.slopedAreaM2.toFixed(2)} m², so ${pieces} ${noun} of ${material.label.toLowerCase()}.`,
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
      "valley-gutter-per-meter",
    );
    warnings.push(
      "A valley is where a roof leaks first: allow for a valley board and a water test, not just the gutter.",
    );
  }

  // ---- the edges --------------------------------------------------------
  const flat = roof.settings.style === "flat";
  if (flat) {
    // A parapet roof has no eaves: the deck stops at the wall line and the
    // parapet stands on it, so there is no fascia and no gutter round it.
    // Water leaves through outlets in the parapet into downpipes.
    const parapetArea = roof.wallPerimeterM * PARAPET_HEIGHT_M;
    if (parapetArea > 0) {
      const blocks = Math.ceil(round(parapetArea * BLOCKS_PER_M2, 4));
      push(
        "parapet-blocks",
        "Parapet blockwork",
        blocks,
        "no",
        `${roof.wallPerimeterM.toFixed(2)} m of parapet × ${PARAPET_HEIGHT_M} m high = ${parapetArea.toFixed(2)} m² at ${BLOCKS_PER_M2} blocks a m² = ${blocks} blocks`,
        "block-per-piece",
      );
      push(
        "parapet-coping",
        "Parapet coping",
        roof.wallPerimeterM,
        "m",
        `${roof.wallPerimeterM.toFixed(2)} m along the top of the parapet`,
      );
    }
    const outlets = Math.max(
      2,
      Math.ceil(roof.planAreaM2 / DECK_M2_PER_OUTLET),
    );
    push(
      "roof-outlets",
      "Roof outlets",
      outlets,
      "no",
      `one outlet per ${DECK_M2_PER_OUTLET} m² of deck on ${roof.planAreaM2.toFixed(2)} m², at least two`,
    );
    push(
      "downpipes",
      "Downpipes",
      outlets,
      "no",
      `one downpipe under each of the ${outlets} outlets`,
      "downpipe-per-piece",
    );
  } else if (roof.gutterRunM > 0 || roof.vergeLengthM > 0) {
    // Only the edges that shed water carry a gutter and a fascia. A gable's
    // raked ends and a mono-pitch's sides are verges with a barge board and
    // flashing, and a mono-pitch's high side is closed with flashing.
    const gutterRun = roof.gutterRunM;
    if (gutterRun > 0) {
      const fasciaPieces = piecesOf(gutterRun);
      push(
        "fascia",
        "Fascia board",
        gutterRun,
        "m",
        `${gutterRun.toFixed(2)} m along the eaves that shed water, in ${fasciaPieces} boards of ${TRIM_LENGTH_M} m`,
        "fascia-per-meter",
      );
      push(
        "rainwater-gutter",
        "Rainwater gutter",
        gutterRun,
        "m",
        `${gutterRun.toFixed(2)} m along the eaves, the same run as the fascia`,
        "gutter-per-meter",
      );
      push(
        "downpipes",
        "Downpipes",
        Math.max(1, Math.ceil(gutterRun / 12)),
        "no",
        `one downpipe per 12 m of gutter on ${gutterRun.toFixed(2)} m`,
        "downpipe-per-piece",
      );
    }
    if (roof.vergeLengthM > 0) {
      push(
        "barge-boards",
        "Barge boards",
        roof.vergeLengthM,
        "m",
        `${roof.vergeLengthM.toFixed(2)} m up the raked verges, in ${piecesOf(roof.vergeLengthM)} boards of ${TRIM_LENGTH_M} m`,
        "fascia-per-meter",
      );
    }
    const flashing = roof.vergeLengthM + roof.topEdgeM;
    if (flashing > 0) {
      push(
        "flashing",
        roof.topEdgeM > 0 ? "Flashing (verges and top edge)" : "Verge flashing",
        flashing,
        "m",
        roof.topEdgeM > 0
          ? `${roof.vergeLengthM.toFixed(2)} m of verge and ${roof.topEdgeM.toFixed(2)} m along the high side`
          : `${roof.vergeLengthM.toFixed(2)} m along the raked verges`,
      );
    }
  }

  // ---- the structure under the covering ---------------------------------
  // A concrete deck, level or sloped, carries itself on its beams: it has no
  // rafters, purlins or trusses and no wall plate. Everything else is placed
  // member by member on the generated roof and measured where it lies
  // (roof-framing.ts): jack rafters stop at the hips, trusses span the walls
  // they stand on, purlins run level across each face.
  const timbered = !flat && material.coverageM2 !== null;
  const sloped = timbered && roof.settings.pitchDeg > 0;
  if (sloped && roof.slopedAreaM2 > 0) {
    const f = roofFramingOf(roof, settings);
    if (f.rafterLengthM > 0) {
      push(
        "rafters",
        "Rafters",
        f.rafterLengthM,
        "m",
        `${f.rafterCount} common rafters at ${settings.rafterSpacingMm} mm along each eave, each cut where its face ends and measured up the slope`,
        "timber-per-m",
      );
    }
    if (f.purlinLengthM > 0) {
      push(
        "purlins",
        "Purlins",
        f.purlinLengthM,
        "m",
        `${f.purlinRuns} level runs at ${settings.purlinSpacingMm} mm up the slope, from the eave to under the top, each cut where its face ends`,
        "timber-per-m",
      );
    }
    steps.push(
      `Rafters and purlins: ${f.rafterCount} rafters (${f.rafterLengthM.toFixed(1)} m) and ${f.purlinRuns} purlin runs (${f.purlinLengthM.toFixed(1)} m), each measured on its face.`,
    );
    if (f.hipRafterLengthM > 0)
      push(
        "hip-rafters",
        "Hip rafters",
        f.hipRafterLengthM,
        "m",
        `${f.hipRafterLengthM.toFixed(2)} m of hip, one rafter under each hip cap`,
        "timber-per-m",
      );
    if (f.valleyRafterLengthM > 0)
      push(
        "valley-rafters",
        "Valley rafters",
        f.valleyRafterLengthM,
        "m",
        `${f.valleyRafterLengthM.toFixed(2)} m of valley, one rafter under each valley gutter`,
        "timber-per-m",
      );
    if (f.trussCount > 0) {
      push(
        "tie-beams",
        "Tie beams",
        f.tieLengthM,
        "m",
        `${f.trussCount} trusses at ${settings.trussSpacingMm} mm along the longest eave, each tie spanning wall to wall where it stands`,
        "timber-per-m",
      );
      if (f.kingPostLengthM > 0)
        push(
          "king-posts",
          "King posts",
          f.kingPostLengthM,
          "m",
          `${f.kingPostCount} king posts, each from its tie to the highest point of the roof above it`,
          "timber-per-m",
        );
      if (f.strutLengthM > 0)
        push(
          "struts",
          "Struts",
          f.strutLengthM,
          "m",
          `${f.strutCount} struts, each from the foot of a king post to the middle of the rafter on its side`,
          "timber-per-m",
        );
      steps.push(
        `Trusses: ${f.trussCount} at ${settings.trussSpacingMm} mm, ${f.tieLengthM.toFixed(1)} m of tie beam, ${f.kingPostLengthM.toFixed(1)} m of king post and ${f.strutLengthM.toFixed(1)} m of strut.`,
      );
    }
    if (roof.ridgeLengthM > 0)
      push(
        "ridge-beam",
        "Ridge beam",
        roof.ridgeLengthM,
        "m",
        `${roof.ridgeLengthM.toFixed(2)} m of ridge, under the ridge caps`,
        "timber-per-m",
      );
  }

  const wallPlate = timbered ? roof.wallPerimeterM : 0;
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
  "valley-gutter": "valley-gutter-per-meter",
  fascia: "fascia-per-meter",
  "rainwater-gutter": "gutter-per-meter",
  downpipes: "downpipe-per-piece",
  "barge-boards": "fascia-per-meter",
  "parapet-blocks": "block-per-piece",
  rafters: "timber-per-m",
  purlins: "timber-per-m",
  "tie-beams": "timber-per-m",
  "ridge-beam": "timber-per-m",
  "king-posts": "timber-per-m",
  "hip-rafters": "timber-per-m",
  "valley-rafters": "timber-per-m",
  struts: "timber-per-m",
  "wall-plate": "timber-per-m",
} as const;

/**
 * The price-book item each roof covering is priced from, per piece the
 * take-off counts (a sheet, a bundle, a tile or a slate). Longspan sheets of
 * either gauge share the book's roofing sheet, as they always have.
 */
export const ROOF_COVERING_PRICE_SLUGS: Partial<
  Record<RoofMaterialKey, string>
> = {
  "longspan-045": "roofing-sheet-per-piece",
  "longspan-055": "roofing-sheet-per-piece",
  "stone-coated": "stone-coated-tile-per-piece",
  "asphalt-shingle": "asphalt-shingle-per-bundle",
  "concrete-tile": "concrete-roof-tile-per-piece",
  "natural-slate": "natural-slate-per-piece",
};

/** The rate key a non-longspan covering's price arrives under. */
export const coveringRateKey = (material: RoofMaterialKey) =>
  `covering:${material}`;

/** The material a roof setting is covered with, for a label. */
export function roofMaterialLabel(material: RoofMaterialKey): string {
  return (
    ROOF_MATERIAL_OPTIONS.find((option) => option.key === material)?.label ??
    ROOF_MATERIAL_OPTIONS[0].label
  );
}
