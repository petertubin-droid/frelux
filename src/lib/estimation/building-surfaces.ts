/**
 * ONE BUILDING, BOTH SIDES OF THE WALL.
 *
 * A builder plastering or painting a house prices the inside and the outside in
 * the same conversation, and often does one now and the other when money comes.
 * Every FRELUX estimator asked for a single surface, so the same building was
 * measured twice, in two places, and quoted as two unrelated jobs.
 *
 * This module measures the building once and returns both faces:
 *
 *   external  the outside face of the envelope, perimeter x height x storeys
 *   internal  the inside face of the same envelope, plus both faces of every
 *             partition, which is what a plasterer prices as "all internal
 *             walls"
 *
 * Openings are deducted with the shared trade policy in `openings.ts`, so a
 * window takes the same area off whichever engine asks. Windows and entrance
 * doors sit in the external wall and are deducted from both faces of it, because
 * the void is there on both; internal doors are deducted once per partition
 * face, because each room is priced.
 *
 * The quote then splits into what is being done now and what is deferred, which
 * is the part the calculators could not express: "plaster inside and out" and
 * "plaster inside now, outside next year" are the same measurement, quoted
 * differently.
 *
 * Nothing is guessed. If the partition run is not supplied and cannot be read
 * from rooms, the internal side is reported as null with a reason rather than
 * filled with a rule of thumb.
 */

import { type OpeningGroup, openingTotals, tradeDeduction } from "./openings";
import {
  type BuildingPreset,
  presetFootprint,
} from "@/lib/measurement/building-presets";
import { calculateTheoreticalLitres } from "./paint-engine";
import { litresToBuckets } from "./painting-engine";
import {
  type PlasterRenderInput,
  type PlasterRenderResult,
  calculatePlasterRender,
} from "./plaster-render-engine";

export type WallSide = "internal" | "external";

/** Which side is being paid for now. */
export type SurfacePhase = "both" | "internal_only" | "external_only";

/** A measured room, used to read the partition run when it is not given. */
export interface SurfaceRoom {
  lengthM: number;
  widthM: number;
  heightM?: number;
  quantity?: number;
}

export interface BuildingSurfaceInput {
  marketCode?: string;
  /** Envelope length and width, in metres. */
  lengthM: number;
  widthM: number;
  /** Storey height. Defaults to 3.0 m. */
  wallHeightM?: number;
  /** Number of storeys. Defaults to 1. */
  storeys?: number;
  /** Total partition run per storey, in metres. */
  internalWallLengthM?: number;
  /**
   * Measured rooms. When `internalWallLengthM` is absent, the partition run is
   * read from these: each room contributes its own wall run once, and the
   * envelope perimeter is taken out so the external wall is not counted twice.
   */
  rooms?: SurfaceRoom[];
  /** Partition faces to price. 2 (both rooms either side) is the default. */
  partitionFaces?: 1 | 2;
  openings?: OpeningGroup[];
  /** Reveal depth, for the addition on full-size openings. */
  revealDepthMm?: number;
  /** Which sides the caller wants priced. Both by default. */
  include?: { internal?: boolean; external?: boolean };
}

export interface SideSurfaceResult {
  side: WallSide;
  grossAreaM2: number;
  openingDeductionM2: number;
  revealAdditionM2: number;
  netAreaM2: number;
  openingCounts: {
    windows: number;
    internalDoors: number;
    entranceDoors: number;
  };
  /** How the area was produced, in plain words. */
  basis: string;
}

export interface BuildingSurfaceResult {
  marketCode: string;
  storeys: number;
  wallHeightM: number;
  perimeterM: number;
  partitionRunM: number | null;
  partitionFaces: 1 | 2;
  external: SideSurfaceResult;
  internal: SideSurfaceResult | null;
  /** Both faces added. Null when the internal side could not be measured. */
  combinedNetAreaM2: number | null;
  /** The sides the caller asked for. */
  includedNetAreaM2: number;
  /** The other side, which is what a later phase will cost. */
  deferredNetAreaM2: number;
  notes: string[];
}

const DEFAULT_WALL_HEIGHT_M = 3.0;

const round3 = (value: number) => Math.round(value * 1000) / 1000;
const round2 = (value: number) => Math.round(value * 100) / 100;

function openingCounts(openings: OpeningGroup[]) {
  const totals = openingTotals(openings);
  const counts = { windows: 0, internalDoors: 0, entranceDoors: 0 };
  for (const group of totals.groups ?? []) {
    const count = group.count ?? 0;
    if (group.category === "window") counts.windows += count;
    else if (group.category === "internal_door") counts.internalDoors += count;
    else if (group.category === "entrance_door") counts.entranceDoors += count;
  }
  return counts;
}

/** A group repeated once per partition face, for the internal deduction. */
function repeat(groups: OpeningGroup[], times: number): OpeningGroup[] {
  if (times <= 1) return groups;
  return groups.map((group) => ({ ...group, count: group.count * times }));
}

/**
 * Read the partition run from measured rooms: every room's wall run, less the
 * envelope perimeter, because those four walls are the external wall and are
 * already counted as the internal face of the envelope.
 */
function partitionRunFromRooms(
  rooms: SurfaceRoom[],
  perimeterM: number,
  notes: string[],
): number | null {
  const usable = rooms.filter(
    (room) =>
      Number.isFinite(room.lengthM) &&
      Number.isFinite(room.widthM) &&
      room.lengthM > 0 &&
      room.widthM > 0,
  );
  if (usable.length === 0) return null;

  const total = usable.reduce(
    (sum, room) =>
      sum + 2 * (room.lengthM + room.widthM) * Math.max(1, room.quantity ?? 1),
    0,
  );
  const run = total - perimeterM;
  if (run <= 0) {
    notes.push(
      "The measured rooms add up to no more than the envelope perimeter, so there is no partition run to price.",
    );
    return null;
  }
  notes.push(
    `Partition run read from ${usable.length} measured room(s): ${round2(total)} m of room wall less ${round2(perimeterM)} m of envelope.`,
  );
  return round3(run);
}

/**
 * Measure both faces of one building.
 */
export function calculateBuildingSurfaces(
  input: BuildingSurfaceInput,
): BuildingSurfaceResult {
  const notes: string[] = [];
  const storeys = Math.max(1, Math.floor(input.storeys ?? 1));
  const wallHeightM =
    Number.isFinite(input.wallHeightM) && (input.wallHeightM ?? 0) > 0
      ? (input.wallHeightM as number)
      : DEFAULT_WALL_HEIGHT_M;
  const lengthM = Math.max(0, input.lengthM || 0);
  const widthM = Math.max(0, input.widthM || 0);
  const perimeterM = round3(2 * (lengthM + widthM));
  const partitionFaces: 1 | 2 = input.partitionFaces === 1 ? 1 : 2;
  const openings = input.openings ?? [];
  const counts = openingCounts(openings);

  if (perimeterM <= 0) {
    notes.push(
      "No envelope length and width were given, so neither face can be measured.",
    );
  }

  // ---- external face -------------------------------------------------
  const externalGross = perimeterM * wallHeightM * storeys;
  const externalGroups = openings.filter(
    (group) => group.category !== "internal_door",
  );
  const externalDeduction = tradeDeduction(externalGroups, input.revealDepthMm);
  const externalNet = Math.max(
    0,
    externalGross -
      externalDeduction.deductionM2 +
      externalDeduction.revealAdditionM2,
  );

  const external: SideSurfaceResult = {
    side: "external",
    grossAreaM2: round3(externalGross),
    openingDeductionM2: round3(externalDeduction.deductionM2),
    revealAdditionM2: round3(externalDeduction.revealAdditionM2),
    netAreaM2: round3(externalNet),
    openingCounts: {
      windows: counts.windows,
      internalDoors: 0,
      entranceDoors: counts.entranceDoors,
    },
    basis: `${round2(perimeterM)} m perimeter x ${round2(wallHeightM)} m x ${storeys} storey(s), less ${round2(externalDeduction.deductionM2)} m2 of windows and entrance doors${externalDeduction.revealAdditionM2 > 0 ? `, plus ${round2(externalDeduction.revealAdditionM2)} m2 of reveals` : ""}.`,
  };

  // ---- internal face -------------------------------------------------
  const runGiven =
    Number.isFinite(input.internalWallLengthM) &&
    (input.internalWallLengthM ?? 0) > 0
      ? (input.internalWallLengthM as number)
      : null;
  const partitionRunM =
    runGiven !== null
      ? round3(runGiven)
      : partitionRunFromRooms(input.rooms ?? [], perimeterM, notes);

  let internal: SideSurfaceResult | null = null;
  if (partitionRunM !== null && perimeterM > 0) {
    // The inside face of the envelope, plus every partition face.
    const internalGross =
      (perimeterM + partitionRunM * partitionFaces) * wallHeightM * storeys;

    // Windows and entrance doors void the external wall on both faces;
    // internal doors are deducted once per partition face priced.
    const internalDoorGroups = repeat(
      openings.filter((group) => group.category === "internal_door"),
      partitionFaces,
    );
    const internalGroups = [
      ...openings.filter((group) => group.category !== "internal_door"),
      ...internalDoorGroups,
    ];
    const internalDeduction = tradeDeduction(
      internalGroups,
      input.revealDepthMm,
    );
    const internalNet = Math.max(
      0,
      internalGross -
        internalDeduction.deductionM2 +
        internalDeduction.revealAdditionM2,
    );

    internal = {
      side: "internal",
      grossAreaM2: round3(internalGross),
      openingDeductionM2: round3(internalDeduction.deductionM2),
      revealAdditionM2: round3(internalDeduction.revealAdditionM2),
      netAreaM2: round3(internalNet),
      openingCounts: {
        windows: counts.windows,
        internalDoors: counts.internalDoors * partitionFaces,
        entranceDoors: counts.entranceDoors,
      },
      basis: `Inside face of ${round2(perimeterM)} m of envelope plus ${round2(partitionRunM)} m of partitions x ${partitionFaces} face(s), at ${round2(wallHeightM)} m x ${storeys} storey(s), less ${round2(internalDeduction.deductionM2)} m2 of openings${internalDeduction.revealAdditionM2 > 0 ? `, plus ${round2(internalDeduction.revealAdditionM2)} m2 of reveals` : ""}.`,
    };
  } else if (partitionRunM === null) {
    notes.push(
      "No partition run was given and none could be read from rooms, so the internal face is not measured. Enter the internal wall length.",
    );
  }

  const includeInternal = input.include?.internal !== false;
  const includeExternal = input.include?.external !== false;

  const combinedNetAreaM2 =
    internal !== null ? round3(external.netAreaM2 + internal.netAreaM2) : null;

  let includedNetAreaM2 = 0;
  let deferredNetAreaM2 = 0;
  if (includeExternal) includedNetAreaM2 += external.netAreaM2;
  else deferredNetAreaM2 += external.netAreaM2;
  if (internal) {
    if (includeInternal) includedNetAreaM2 += internal.netAreaM2;
    else deferredNetAreaM2 += internal.netAreaM2;
  }

  return {
    marketCode: (input.marketCode ?? "UNSPECIFIED").toUpperCase(),
    storeys,
    wallHeightM: round3(wallHeightM),
    perimeterM,
    partitionRunM,
    partitionFaces,
    external,
    internal,
    combinedNetAreaM2,
    includedNetAreaM2: round3(includedNetAreaM2),
    deferredNetAreaM2: round3(deferredNetAreaM2),
    notes,
  };
}

export interface SurfaceRate {
  internal?: number;
  external?: number;
}

export interface SurfaceQuoteLine {
  side: WallSide;
  areaM2: number;
  ratePerM2: number;
  cost: number;
  when: "now" | "later";
}

export interface BuildingSurfaceQuote {
  surfaces: BuildingSurfaceResult;
  currency: string;
  phase: SurfacePhase;
  lines: SurfaceQuoteLine[];
  nowTotal: number;
  laterTotal: number;
  combinedTotal: number;
  notes: string[];
}

/**
 * Price both faces from one measurement, split into what is being done now and
 * what is deferred.
 */
export function quoteBuildingSurfaces(
  input: BuildingSurfaceInput & {
    rates: SurfaceRate;
    currency?: string;
    phase?: SurfacePhase;
  },
): BuildingSurfaceQuote {
  const phase = input.phase ?? "both";
  const surfaces = calculateBuildingSurfaces({
    ...input,
    include: {
      internal: phase !== "external_only",
      external: phase !== "internal_only",
    },
  });
  const notes = [...surfaces.notes];
  const lines: SurfaceQuoteLine[] = [];

  const sides: Array<{ side: WallSide; result: SideSurfaceResult | null }> = [
    { side: "external", result: surfaces.external },
    { side: "internal", result: surfaces.internal },
  ];

  for (const { side, result } of sides) {
    if (!result) continue;
    const rate = input.rates[side];
    if (rate === undefined || !Number.isFinite(rate) || rate < 0) {
      notes.push(
        `No ${side} rate was given, so the ${side} area is measured but not priced.`,
      );
      continue;
    }
    const included =
      side === "external"
        ? phase !== "internal_only"
        : phase !== "external_only";
    lines.push({
      side,
      areaM2: result.netAreaM2,
      ratePerM2: rate,
      cost: round2(result.netAreaM2 * rate),
      when: included ? "now" : "later",
    });
  }

  const nowTotal = round2(
    lines
      .filter((line) => line.when === "now")
      .reduce((sum, line) => sum + line.cost, 0),
  );
  const laterTotal = round2(
    lines
      .filter((line) => line.when === "later")
      .reduce((sum, line) => sum + line.cost, 0),
  );

  return {
    surfaces,
    currency: (input.currency ?? "NGN").toUpperCase(),
    phase,
    lines,
    nowTotal,
    laterTotal,
    combinedTotal: round2(nowTotal + laterTotal),
    notes,
  };
}

export interface PaintSideResult {
  areaM2: number;
  litres: number;
  buckets: number;
}

export interface PaintSidesResult {
  internal: PaintSideResult | null;
  external: PaintSideResult | null;
  combined: PaintSideResult | null;
  coats: number;
  coverageM2PerL: number;
  packSizeLitres: number;
  notes: string[];
}

/**
 * Paint litres and packs for each face, from one surface measurement.
 */
export function paintSidesFromSurfaces(
  surfaces: BuildingSurfaceResult,
  options: {
    coats?: number;
    coverageM2PerL?: number;
    packSizeLitres?: number;
  } = {},
): PaintSidesResult {
  const coats = options.coats ?? 2;
  const coverageM2PerL = options.coverageM2PerL ?? 10;
  const packSizeLitres = options.packSizeLitres ?? 20;
  const notes: string[] = [];

  const build = (areaM2: number): PaintSideResult => {
    const litres = calculateTheoreticalLitres(areaM2, coats, coverageM2PerL);
    return {
      areaM2: round3(areaM2),
      litres: Math.round(litres * 100) / 100,
      buckets: Math.ceil(litresToBuckets(litres, packSizeLitres)),
    };
  };

  if (coverageM2PerL <= 0) {
    notes.push("Coverage must be above zero before litres can be worked out.");
  }

  return {
    internal: surfaces.internal ? build(surfaces.internal.netAreaM2) : null,
    external: build(surfaces.external.netAreaM2),
    combined:
      surfaces.combinedNetAreaM2 !== null
        ? build(surfaces.combinedNetAreaM2)
        : null,
    coats,
    coverageM2PerL,
    packSizeLitres,
    notes,
  };
}

export interface PlasterSidesResult {
  internal: PlasterRenderResult | null;
  external: PlasterRenderResult;
  notes: string[];
}

/**
 * Plaster and render for each face, from one surface measurement. The internal
 * and external systems differ (gypsum inside, render outside), so each face is
 * priced by its own system rather than forced through one.
 */
export function plasterSidesFromSurfaces(
  surfaces: BuildingSurfaceResult,
  config: {
    marketCode: string;
    internalSystem: PlasterRenderInput["system"];
    externalSystem: PlasterRenderInput["system"];
    internal?: Omit<
      PlasterRenderInput,
      "system" | "marketCode" | "areaM2" | "grossAreaM2" | "openingAreaM2"
    >;
    external?: Omit<
      PlasterRenderInput,
      "system" | "marketCode" | "areaM2" | "grossAreaM2" | "openingAreaM2"
    >;
  },
): PlasterSidesResult {
  const notes: string[] = [];
  const internal = surfaces.internal
    ? calculatePlasterRender({
        ...config.internal,
        system: config.internalSystem,
        marketCode: config.marketCode,
        areaM2: surfaces.internal.netAreaM2,
        openingAreaM2: surfaces.internal.openingDeductionM2,
      })
    : null;
  const external = calculatePlasterRender({
    ...config.external,
    system: config.externalSystem,
    marketCode: config.marketCode,
    areaM2: surfaces.external.netAreaM2,
    openingAreaM2: surfaces.external.openingDeductionM2,
  });

  if (!internal) {
    notes.push(
      "The internal face was not measured, so only the external render is priced.",
    );
  }

  return { internal, external, notes };
}

/**
 * Measure both faces of a building template.
 *
 * This is the bridge the calculators were missing: a template already states the
 * envelope, the storey height, the storeys and the partition run, so the inside
 * and the outside can be quoted from one call instead of two.
 */
export function surfacesFromPreset(
  preset: BuildingPreset,
  options: {
    marketCode?: string;
    openings?: OpeningGroup[];
    revealDepthMm?: number;
    partitionFaces?: 1 | 2;
    include?: { internal?: boolean; external?: boolean };
  } = {},
): BuildingSurfaceResult {
  const footprint = presetFootprint(preset);
  return calculateBuildingSurfaces({
    marketCode: options.marketCode,
    lengthM: footprint.lengthM,
    widthM: footprint.widthM,
    wallHeightM: footprint.wallHeightM,
    storeys: footprint.storeys,
    internalWallLengthM: footprint.internalWallLengthM,
    partitionFaces: options.partitionFaces,
    openings: options.openings,
    revealDepthMm: options.revealDepthMm,
    include: options.include,
  });
}

/** Quote both faces of a building template, split into now and later. */
export function quotePresetSurfaces(
  preset: BuildingPreset,
  options: {
    marketCode?: string;
    rates: SurfaceRate;
    currency?: string;
    phase?: SurfacePhase;
    openings?: OpeningGroup[];
    revealDepthMm?: number;
    partitionFaces?: 1 | 2;
  },
): BuildingSurfaceQuote {
  const footprint = presetFootprint(preset);
  return quoteBuildingSurfaces({
    marketCode: options.marketCode,
    lengthM: footprint.lengthM,
    widthM: footprint.widthM,
    wallHeightM: footprint.wallHeightM,
    storeys: footprint.storeys,
    internalWallLengthM: footprint.internalWallLengthM,
    partitionFaces: options.partitionFaces,
    openings: options.openings,
    revealDepthMm: options.revealDepthMm,
    rates: options.rates,
    currency: options.currency,
    phase: options.phase,
  });
}
