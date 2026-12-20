/**
 * FRELUX MULTI-UNIT PROJECT AGGREGATION
 *
 * The paint calculator's project tabs (Room / House / Exterior / Fence)
 * used to be cosmetic: every mode ran a single room through the engine.
 * This module makes the modes real:
 *
 * - Room:    one room, optionally N identical rooms (roomCount).
 * - House:   a market-aware building preset (2 Bedroom Bungalow, 5 Bedroom
 *            Apartment, Semi-Detached, Ranch, BHK flat...) expanded into a
 *            per-room breakdown the user can edit.
 * - Exterior: outside wall runs, one painted face each by default
 *            (length × height), switchable to both faces.
 * - Fence:   fence sections. Length and height are PER PARTITION, the
 *            partition count multiplies them, and BOTH faces are painted
 *            by default (a fence is seen and painted from both sides).
 *            Gates are counted once per section, never once per partition.
 *
 * The engine still computes one unit at a time; this module expands the
 * project into unit inputs, runs the engine, and aggregates the purchase
 * at PROJECT level so buckets are rounded once on the whole project
 * instead of per room (no over-purchase on identical rooms).
 *
 * Aggregation is unit-tested; the page only wires UI to these helpers.
 */

import type {
  CalculatorInput,
  CalculatorResult,
  FenceBreakdown,
  HouseRoomRow,
  SurfaceRunRow,
  OpeningDimensions,
  Unit,
} from "@/types";
import type { EstimationCalcRule } from "@/types/estimation";
import {
  findBuildingPreset,
  presetToRoomDrafts,
  presetWallHeight,
} from "@/lib/measurement/building-presets";
import type {
  PaintEngineRoomInput,
  PaintEngineRoomResult,
} from "./paint-engine";
import { roundUpToBuckets } from "./paint-engine";
import { recommendPracticalContainers } from "@/lib/calc";

// =========================================================
// Unit conversion helpers
// =========================================================

/** Convert a metres value into the target unit. */
export function metersToUnit(m: number, unit: Unit): number {
  switch (unit) {
    case "feet":
      return m / 0.3048;
    case "inches":
      return m / 0.0254;
    case "centimeters":
      return m * 100;
    case "millimeters":
      return m * 1000;
    case "meters":
    default:
      return m;
  }
}

/** Opening list for the engine, dims converted from metres to the room unit. */
function toEngineOpenings(
  count: number,
  dims: OpeningDimensions | undefined,
  unit: Unit,
): { quantity: number; width: number; height: number }[] {
  if (count <= 0 || !dims) return [];
  return [
    {
      quantity: Math.round(count),
      width: metersToUnit(dims.width, unit),
      height: metersToUnit(dims.height, unit),
    },
  ];
}

// =========================================================
// Expansion: project → engine room inputs
// =========================================================

/** Base engine fields shared by every unit of a project. */
function baseRoomFields(
  input: CalculatorInput,
): Pick<
  PaintEngineRoomInput,
  | "unit"
  | "product_id"
  | "quality_id"
  | "coats"
  | "ceiling_colour"
  | "surface_condition_key"
  | "colour_condition_key"
  | "include_primer"
> {
  return {
    unit: input.unit,
    product_id: input.paintType,
    quality_id: input.qualityId ?? "",
    coats: input.coats,
    ceiling_colour: "white",
    surface_condition_key: (input.surfaceCondition ?? "screeded") as string,
    colour_condition_key: (input.colorCondition ?? "same_or_light") as string,
    include_primer: input.includePrimer ?? false,
  };
}

/**
 * Faces painted on a run: an explicit 1 or 2 wins, otherwise a fence
 * defaults to both faces and an exterior wall run to one. Defaulting a
 * fence to one face is what under-quoted fences by half.
 */
export function runFaces(
  run: Pick<SurfaceRunRow, "faces">,
  projectType: CalculatorInput["projectType"],
): 1 | 2 {
  if (run.faces === 1 || run.faces === 2) return run.faces;
  return projectType === "fence" ? 2 : 1;
}

export interface SurfaceRunArea {
  /** Physical copies: partitions (fence) or identical runs (exterior). */
  copies: number;
  faces: 1 | 2;
  /** One face of one copy, in the entry unit squared. */
  faceArea: number;
  /** Panels/runs only: copies × length × height × faces, before openings. */
  grossArea: number;
  /** Total line length of the row (copies × length), in the entry unit. */
  totalLength: number;
  /** Fence: exposed pillar faces (front plus the returns past the wall). */
  pillarArea: number;
  /** Fence: top of the wall and pillars, when painted. */
  topArea: number;
  /** Fence: gates painted with this paint (both sides). */
  gateArea: number;
  /** Fence: gates set to a separate metal paint (area only, not bought here). */
  separateGateArea: number;
  /** Fence: gate gap inside the measured length, on every painted face. */
  gateGapArea: number;
  /** Fence: other openings through the fence, on every painted face. */
  openingArea: number;
  /** Everything bought with this paint before openings. */
  totalArea: number;
  /** totalArea less the gate gap and openings (exact geometry). */
  netArea: number;
}

const nonNeg = (v: unknown): number => {
  const n = Number(v);
  return Number.isFinite(n) && n > 0 ? n : 0;
};

/** Share of a gate outline that takes paint: 1 for solid, the metal share for open bars. */
export function gatePaintShare(
  run: Pick<SurfaceRunRow, "gateStyle" | "gateMetalPercent">,
): number {
  if (run.gateStyle !== "open") return 1;
  return Math.min(100, nonNeg(run.gateMetalPercent)) / 100;
}

/**
 * Painted area of one exterior/fence row, in the row's own unit squared.
 * Panels are copies × length × height × faces. On a fence the partition
 * length is measured between pillars, so a gate is NOT part of it: the gate
 * is its own painted item (both sides, its own width and height), and its
 * gap is deducted only when the user says the gate sits inside the length.
 * Pillars add their front face and the returns that stand proud of the wall
 * on every painted face: (2 × pillar − wall thickness) × pillar height.
 * The page shows this live beside every row, and the engine and legacy
 * expansions are built from it, so what the user sees is what gets quoted.
 */
export function surfaceRunArea(
  run: SurfaceRunRow,
  projectType: CalculatorInput["projectType"],
): SurfaceRunArea {
  const copies = Math.max(1, Math.round(run.quantity || 1));
  const faces = runFaces(run, projectType);
  const length = nonNeg(run.length);
  const height = nonNeg(run.height);
  const faceArea = length * height;
  const grossArea = faceArea * copies * faces;
  const totalLength = length * copies;

  let pillarArea = 0;
  let topArea = 0;
  let gateArea = 0;
  let separateGateArea = 0;
  let gateGapArea = 0;
  let openingArea = 0;

  if (projectType === "fence") {
    const gates = Math.round(nonNeg(run.doors));
    const gateW = nonNeg(run.gateWidth);
    const gateH = nonNeg(run.gateHeight);
    // A gate is seen and painted from both sides whatever the fence faces.
    const gateTotal = gates * gateW * gateH * 2 * gatePaintShare(run);
    if (run.gatePaint === "separate") separateGateArea = gateTotal;
    else gateArea = gateTotal;
    if (run.gateInLength && height > 0) {
      gateGapArea = gates * gateW * Math.min(gateH, height) * faces;
    }

    const openings = Math.round(nonNeg(run.windows));
    if (height > 0) {
      openingArea =
        openings *
        nonNeg(run.openingWidth) *
        Math.min(nonNeg(run.openingHeight), height) *
        faces;
    }

    const pillars = Math.round(nonNeg(run.pillars));
    const p = nonNeg(run.pillarSize);
    const t = nonNeg(run.wallThickness);
    const pillarH = nonNeg(run.pillarHeight) || height;
    if (pillars > 0 && p > 0) {
      // Front face p plus two returns of (p − t)/2 on each painted face.
      pillarArea = pillars * faces * pillarH * (p + Math.max(0, p - t));
    }
    if (run.paintTop && t > 0) {
      topArea = totalLength * t + (pillars > 0 ? pillars * p * p : 0);
    }
  }

  const totalArea = grossArea + pillarArea + topArea + gateArea;
  return {
    copies,
    faces,
    faceArea,
    grossArea,
    totalLength,
    pillarArea,
    topArea,
    gateArea,
    separateGateArea,
    gateGapArea,
    openingArea,
    totalArea,
    netArea: Math.max(0, totalArea - gateGapArea - openingArea),
  };
}

/** Area in the entry unit squared → m². */
export function unitAreaToM2(area: number, unit: Unit): number {
  const k = metersToUnitInverse(1, unit);
  return area * k * k;
}

/** What a fence project's painted area is made of, in m². */
export function fenceBreakdownM2(input: CalculatorInput): FenceBreakdown {
  const out: FenceBreakdown = {
    panelArea: 0,
    pillarArea: 0,
    topArea: 0,
    gateArea: 0,
    separateGateArea: 0,
    gateGapArea: 0,
    openingArea: 0,
  };
  if (input.projectType !== "fence") return out;
  for (const run of input.surfaceRuns ?? []) {
    const a = surfaceRunArea(run, "fence");
    out.panelArea += a.grossArea;
    out.pillarArea += a.pillarArea;
    out.topArea += a.topArea;
    out.gateArea += a.gateArea;
    out.separateGateArea += a.separateGateArea;
    out.gateGapArea += a.gateGapArea;
    out.openingArea += a.openingArea;
  }
  for (const k of Object.keys(out) as (keyof FenceBreakdown)[]) {
    out[k] = Math.round(unitAreaToM2(out[k], input.unit) * 100) / 100;
  }
  return out;
}

/**
 * Problems with one fence row that would make the quote wrong, worded for
 * the user. Empty when the row can be quoted.
 */
export function fenceRunProblems(run: SurfaceRunRow): string[] {
  const problems: string[] = [];
  const name = run.label || "Fence section";
  const length = nonNeg(run.length);
  const height = nonNeg(run.height);
  const gates = Math.round(nonNeg(run.doors));
  const hasPanel = length > 0 && height > 0;
  if (length > 0 !== height > 0) {
    problems.push(
      `${name}: enter both the length and the height of a partition.`,
    );
  } else if (!hasPanel && gates === 0) {
    problems.push(
      `${name}: enter a partition length and height, or add a gate.`,
    );
  }
  if (gates > 0) {
    if (nonNeg(run.gateWidth) <= 0 || nonNeg(run.gateHeight) <= 0) {
      problems.push(`${name}: enter the gate width and height.`);
    }
    if (run.gateStyle === "open") {
      const pct = Number(run.gateMetalPercent);
      if (!(pct > 0 && pct <= 100)) {
        problems.push(
          `${name}: enter how much of the open gate is metal, from 1 to 100%.`,
        );
      }
    }
    if (run.gateInLength && !hasPanel) {
      problems.push(
        `${name}: a gate inside the length needs a partition length and height.`,
      );
    }
  }
  if (Math.round(nonNeg(run.windows)) > 0) {
    if (nonNeg(run.openingWidth) <= 0 || nonNeg(run.openingHeight) <= 0) {
      problems.push(
        `${name}: enter the width and height of the other openings.`,
      );
    }
  }
  const pillars = Math.round(nonNeg(run.pillars));
  if (pillars > 0) {
    if (nonNeg(run.pillarSize) <= 0) {
      problems.push(`${name}: enter the pillar width.`);
    }
    if (nonNeg(run.wallThickness) <= 0) {
      problems.push(
        `${name}: enter the wall thickness so the pillar sides can be measured.`,
      );
    }
    if (!height && nonNeg(run.pillarHeight) <= 0) {
      problems.push(`${name}: enter the pillar height.`);
    }
  }
  if (run.paintTop) {
    if (nonNeg(run.wallThickness) <= 0) {
      problems.push(
        `${name}: enter the wall thickness to paint the top of the wall.`,
      );
    }
    if (!hasPanel) {
      problems.push(
        `${name}: painting the top of the wall needs a partition length.`,
      );
    }
  }
  return problems;
}

/** A flat surface of `area` (entry unit²) at `height`, in the engine's encoding. */
function flatSurface(
  base: ReturnType<typeof baseRoomFields>,
  id: string,
  name: string,
  area: number,
  height: number,
  unit: Unit,
): PaintEngineRoomInput {
  return {
    ...base,
    room_id: id,
    room_name: name,
    length: area / (2 * height),
    width: 0,
    height,
    unit,
    doors: [],
    windows: [],
    doors_unknown: false,
    windows_unknown: false,
    include_ceiling: false,
  };
}

/**
 * Engine surfaces for one fence row: the partitions (with the gate gap and
 * other openings deducted on every painted face, at their real sizes), the
 * pillars, the top of the wall, and the gates bought with this paint.
 */
function fenceEngineSurfaces(
  run: SurfaceRunRow,
  input: CalculatorInput,
  base: ReturnType<typeof baseRoomFields>,
): PaintEngineRoomInput[] {
  const a = surfaceRunArea(run, "fence");
  const out: PaintEngineRoomInput[] = [];
  const unit = input.unit;
  const height = nonNeg(run.height);
  if (a.grossArea > 0) {
    const gates = Math.round(nonNeg(run.doors));
    const openings = Math.round(nonNeg(run.windows));
    out.push({
      ...base,
      room_id: `${run.id}`,
      room_name: run.label,
      length: (nonNeg(run.length) * a.copies * a.faces) / 2,
      width: 0,
      height,
      unit,
      doors:
        a.gateGapArea > 0
          ? [
              {
                quantity: gates * a.faces,
                width: nonNeg(run.gateWidth),
                height: Math.min(nonNeg(run.gateHeight), height),
              },
            ]
          : [],
      windows:
        a.openingArea > 0
          ? [
              {
                quantity: openings * a.faces,
                width: nonNeg(run.openingWidth),
                height: Math.min(nonNeg(run.openingHeight), height),
              },
            ]
          : [],
      doors_unknown: false,
      windows_unknown: false,
      include_ceiling: false,
    });
  }
  if (a.pillarArea > 0) {
    const h = nonNeg(run.pillarHeight) || height;
    out.push(
      flatSurface(
        base,
        `${run.id}-pillars`,
        `${run.label} pillars`,
        a.pillarArea,
        h,
        unit,
      ),
    );
  }
  if (a.topArea > 0) {
    const t = nonNeg(run.wallThickness);
    out.push(
      flatSurface(
        base,
        `${run.id}-top`,
        `${run.label} top of wall`,
        a.topArea,
        t,
        unit,
      ),
    );
  }
  if (a.gateArea > 0) {
    const h = nonNeg(run.gateHeight);
    out.push(
      flatSurface(
        base,
        `${run.id}-gates`,
        `${run.label} gates`,
        a.gateArea,
        h,
        unit,
      ),
    );
  }
  return out;
}

/**
 * Expand the project into one engine room input per physical unit.
 * Exterior and fence runs are flat surfaces: the engine treats a room with
 * width 0 as "two walls of length", so a run of length L painted on F faces
 * is encoded as length (L × F)/2 + width 0, giving 2 × (L×F/2) × H =
 * L × H × F, and a row of N partitions/identical runs is one surface of
 * N × L. Openings are deducted from every painted face. On a fence the
 * gates belong to the section, so they are deducted once, not once per
 * partition (deducting them per partition removed 25 gates from a
 * 25-partition fence with one gate). Exterior identical runs each carry
 * their own doors and windows.
 */
export function expandEngineRooms(
  input: CalculatorInput,
): PaintEngineRoomInput[] {
  const base = baseRoomFields(input);
  const rooms: PaintEngineRoomInput[] = [];

  if (input.projectType === "house") {
    for (const row of input.houseRooms ?? []) {
      const qty = Math.max(1, Math.round(row.quantity || 1));
      for (let i = 0; i < qty; i++) {
        rooms.push({
          ...base,
          room_id: `${row.id}-${i}`,
          room_name: row.label,
          length: row.length,
          width: row.width,
          height: row.height && row.height > 0 ? row.height : input.wallHeight,
          unit: input.unit,
          doors: toEngineOpenings(row.doors, input.doorDims, input.unit),
          windows: toEngineOpenings(row.windows, input.windowDims, input.unit),
          doors_unknown: false,
          windows_unknown: false,
          include_ceiling: input.includeCeiling,
        });
      }
    }
    return rooms;
  }

  if (input.projectType === "fence") {
    for (const run of input.surfaceRuns ?? []) {
      rooms.push(...fenceEngineSurfaces(run, input, base));
    }
    return rooms;
  }

  if (input.projectType === "exterior") {
    for (const run of input.surfaceRuns ?? []) {
      const { copies, faces } = surfaceRunArea(run, input.projectType);
      // One engine surface per row, not one per identical run: the engine
      // rounds per surface. Each identical run carries its own openings.
      const openingSets = copies * faces;
      rooms.push({
        ...base,
        room_id: `${run.id}`,
        room_name: run.label,
        // Flat-surface encoding (see function doc): (L × copies × F)/2 × 0.
        length: (run.length * copies * faces) / 2,
        width: 0,
        height: run.height,
        unit: input.unit,
        doors: toEngineOpenings(
          run.doors * openingSets,
          input.doorDims,
          input.unit,
        ),
        windows: toEngineOpenings(
          run.windows * openingSets,
          input.windowDims,
          input.unit,
        ),
        doors_unknown: false,
        windows_unknown: false,
        include_ceiling: false,
      });
    }
    return rooms;
  }

  // Room mode: one room, optionally N identical rooms.
  const count = Math.max(1, Math.round(input.roomCount ?? 1));
  for (let i = 0; i < count; i++) {
    rooms.push({
      ...base,
      room_id: `room-${i}`,
      room_name: count > 1 ? `Room ${i + 1}` : "Room",
      length: input.length,
      width: input.width,
      height: input.wallHeight,
      unit: input.unit,
      doors: toEngineOpenings(input.doors, input.doorDims, input.unit),
      windows: toEngineOpenings(input.windows, input.windowDims, input.unit),
      doors_unknown: false,
      windows_unknown: false,
      include_ceiling: input.includeCeiling,
    });
  }
  return rooms;
}

// =========================================================
// Expansion: project → legacy CalculatorInput units
// =========================================================

/**
 * Legacy fallback expansion (calculatePaint path). One CalculatorInput per
 * physical unit. Exterior and fence runs use the legacy "fence" geometry
 * (length × height, flat) with the run's faces passed explicitly, so the
 * legacy path quotes the same area as the engine path.
 */
export function expandLegacyInputs(input: CalculatorInput): CalculatorInput[] {
  const base = { ...input };
  const units: CalculatorInput[] = [];

  if (input.projectType === "house") {
    for (const row of input.houseRooms ?? []) {
      const qty = Math.max(1, Math.round(row.quantity || 1));
      for (let i = 0; i < qty; i++) {
        units.push({
          ...base,
          projectType: "house",
          length: row.length,
          width: row.width,
          // A room's own height wins over the house height, as it does on
          // the engine path; it used to be ignored here.
          wallHeight:
            row.height && row.height > 0 ? row.height : input.wallHeight,
          doors: row.doors,
          windows: row.windows,
        });
      }
    }
    return units;
  }

  if (input.projectType === "fence") {
    const toM = (v: number) => metersToUnitInverse(v, input.unit);
    // Extra flat surfaces as legacy one-face fence units of area ÷ height.
    const flat = (area: number, h: number): CalculatorInput => ({
      ...base,
      projectType: "fence",
      faces: 1,
      length: area / h,
      width: 0,
      wallHeight: h,
      doors: 0,
      windows: 0,
      includeCeiling: false,
    });
    for (const run of input.surfaceRuns ?? []) {
      const a = surfaceRunArea(run, "fence");
      const height = nonNeg(run.height);
      if (a.grossArea > 0) {
        units.push({
          ...base,
          projectType: "fence",
          faces: a.faces,
          length: nonNeg(run.length) * a.copies,
          width: 0,
          wallHeight: height,
          // calculatePaint multiplies openings by the faces itself.
          doors: a.gateGapArea > 0 ? Math.round(nonNeg(run.doors)) : 0,
          doorDims: {
            width: toM(nonNeg(run.gateWidth)),
            height: toM(Math.min(nonNeg(run.gateHeight), height)),
          },
          windows: a.openingArea > 0 ? Math.round(nonNeg(run.windows)) : 0,
          windowDims: {
            width: toM(nonNeg(run.openingWidth)),
            height: toM(Math.min(nonNeg(run.openingHeight), height)),
          },
          includeCeiling: false,
        });
      }
      if (a.pillarArea > 0)
        units.push(flat(a.pillarArea, nonNeg(run.pillarHeight) || height));
      if (a.topArea > 0) units.push(flat(a.topArea, nonNeg(run.wallThickness)));
      if (a.gateArea > 0) units.push(flat(a.gateArea, nonNeg(run.gateHeight)));
    }
    return units;
  }

  if (input.projectType === "exterior") {
    for (const run of input.surfaceRuns ?? []) {
      const { copies, faces } = surfaceRunArea(run, input.projectType);
      // One unit per row (copies × length), so per-unit rounding cannot
      // drift the quote short; each identical run carries its own openings.
      units.push({
        ...base,
        projectType: "fence", // legacy flat geometry: length × height × faces
        faces,
        length: run.length * copies,
        width: 0,
        wallHeight: run.height,
        doors: run.doors * copies,
        windows: run.windows * copies,
        includeCeiling: false,
      });
    }
    return units;
  }

  const count = Math.max(1, Math.round(input.roomCount ?? 1));
  for (let i = 0; i < count; i++) {
    units.push({ ...base });
  }
  return units;
}

// =========================================================
// Aggregation: engine room results → project totals
// =========================================================

export interface ProjectTotals {
  /** Number of physical units in the project. */
  unitCount: number;
  gross_wall_area_m2: number;
  ceiling_area_m2: number;
  door_area_m2: number;
  window_area_m2: number;
  net_wall_area_m2: number;
  theoretical_wall_litres: number;
  theoretical_ceiling_litres: number;
  theoretical_total_litres: number;
  /** Litres for the bare area, before the waste margin. */
  bare_total_litres: number;
  practical_wall_buckets: number;
  practical_ceiling_buckets: number;
  practical_total_buckets: number;
  practical_total_litres: number;
  leftover_litres: number;
  pack_size_litres: number;
  material_cost: number;
  primer_litres: number;
  primer_buckets: number;
  primer_cost: number;
  unit_price: number;
  warnings: string[];
  recommendations: string[];
  errors: string[];
  height_warning: string | null;
}

/**
 * Aggregate engine room results into project-level totals, rounding
 * purchase buckets ONCE on the whole project (per side: walls and
 * ceiling keep their separate coverage maths) so identical rooms do
 * not each round up to a full bucket.
 */
export function aggregateEngineRooms(
  roomResults: PaintEngineRoomResult[],
  roundingRule: EstimationCalcRule | null,
  /**
   * The waste margin the visitor picked, in percent. The paint engine
   * itself has no waste step, so without this the page showed "5% waste
   * margin" while the buckets were bought for the bare area.
   */
  wasteMarginPercent = 0,
): ProjectTotals {
  if (roomResults.length === 0) {
    return {
      unitCount: 0,
      gross_wall_area_m2: 0,
      ceiling_area_m2: 0,
      door_area_m2: 0,
      window_area_m2: 0,
      net_wall_area_m2: 0,
      theoretical_wall_litres: 0,
      theoretical_ceiling_litres: 0,
      theoretical_total_litres: 0,
      bare_total_litres: 0,
      practical_wall_buckets: 0,
      practical_ceiling_buckets: 0,
      practical_total_buckets: 0,
      practical_total_litres: 0,
      leftover_litres: 0,
      pack_size_litres: 0,
      material_cost: 0,
      primer_litres: 0,
      primer_buckets: 0,
      primer_cost: 0,
      unit_price: 0,
      warnings: [],
      recommendations: [],
      errors: [],
      height_warning: null,
    };
  }

  const packSize = roomResults[0].pack_size_litres;

  const sum = (f: (r: PaintEngineRoomResult) => number) =>
    roomResults.reduce((s, r) => s + f(r), 0);

  const w = Number(wasteMarginPercent);
  const wasteFactor =
    Number.isFinite(w) && w > 0 ? 1 + Math.min(100, w) / 100 : 1;
  const exact = (v: number | undefined, rounded: number) =>
    Number.isFinite(v) ? (v as number) : rounded;
  const bareWall = sum((r) =>
    exact(r.exact_wall_litres, r.theoretical_wall_litres),
  );
  const bareCeiling = sum((r) =>
    exact(r.exact_ceiling_litres, r.theoretical_ceiling_litres),
  );
  // Litres to buy include the waste margin; buckets are rounded from these.
  const theoreticalWall = bareWall * wasteFactor;
  const theoreticalCeiling = bareCeiling * wasteFactor;
  const theoreticalTotal = theoreticalWall + theoreticalCeiling;
  const bareTotal = bareWall + bareCeiling;

  // Purchase rounding happens ONCE, on project totals.
  const practicalWallBuckets = roundUpToBuckets(theoreticalWall, packSize);
  const practicalCeilingBuckets = roomResults.some((r) => r.ceiling_area_m2 > 0)
    ? roundUpToBuckets(theoreticalCeiling, packSize)
    : 0;
  const practicalTotalBuckets = practicalWallBuckets + practicalCeilingBuckets;
  const practicalTotalLitres = practicalTotalBuckets * packSize;

  const unitPrice = roomResults[0].unit_price;
  const materialCost = practicalTotalBuckets * unitPrice;

  // Primer: aggregate litres, round buckets once, price at the same unit price.
  const primerLitres = sum((r) => r.primer_litres);
  const primerBuckets = roundUpToBuckets(primerLitres, packSize);
  const primerUnitPrice =
    roomResults.find((r) => r.primer_buckets > 0 && r.primer_cost > 0) ?? null;
  const primerPricePerBucket = primerUnitPrice
    ? primerUnitPrice.primer_cost / primerUnitPrice.primer_buckets
    : 0;
  const primerCost = primerPricePerBucket * primerBuckets;

  const warnings = [...new Set(roomResults.flatMap((r) => r.warnings))];
  const recommendations = [
    ...new Set(roomResults.flatMap((r) => r.recommendations)),
  ];
  const errors = [...new Set(roomResults.flatMap((r) => r.errors))];
  const heightWarning =
    roomResults.find((r) => r.height_warning)?.height_warning ?? null;

  return {
    unitCount: roomResults.length,
    gross_wall_area_m2: sum((r) => r.gross_wall_area_m2),
    ceiling_area_m2: sum((r) => r.ceiling_area_m2),
    door_area_m2: sum((r) => r.door_area_m2),
    window_area_m2: sum((r) => r.window_area_m2),
    net_wall_area_m2: sum((r) => r.net_wall_area_m2),
    theoretical_wall_litres: theoreticalWall,
    theoretical_ceiling_litres: theoreticalCeiling,
    theoretical_total_litres: theoreticalTotal,
    bare_total_litres: bareTotal,
    practical_wall_buckets: practicalWallBuckets,
    practical_ceiling_buckets: practicalCeilingBuckets,
    practical_total_buckets: practicalTotalBuckets,
    practical_total_litres: practicalTotalLitres,
    leftover_litres: practicalTotalLitres - theoreticalTotal,
    pack_size_litres: packSize,
    material_cost: materialCost,
    primer_litres: primerLitres,
    primer_buckets: primerBuckets,
    primer_cost: primerCost,
    unit_price: unitPrice,
    warnings,
    recommendations,
    errors,
    height_warning: heightWarning,
  };
}

// =========================================================
// Aggregation: legacy CalculatorResults → project result
// =========================================================

/**
 * Sum a set of legacy per-unit CalculatorResults into one project result.
 * Container counts are recomputed from the total litres so identical
 * rooms do not each round up to a full container.
 */
export function aggregateCalculatorResults(
  results: CalculatorResult[],
  /**
   * Container sizes on sale. Containers are re-picked for the project
   * total from these. Without them the sizes seen across every unit are
   * used: re-picking from the first unit's size alone bought fifteen 4 L
   * tins for 60 L when a small surface happened to come first.
   */
  containerSizes?: number[],
  marketCode?: string | null,
): CalculatorResult | null {
  if (results.length === 0) return null;
  const first = results[0];
  const sum = (f: (r: CalculatorResult) => number) =>
    results.reduce((s, r) => s + f(r), 0);

  const wallArea = sum((r) => r.wallArea);
  const ceilingArea = sum((r) => r.ceilingArea);
  const doorArea = sum((r) => r.doorArea);
  const windowArea = sum((r) => r.windowArea);
  const paintableArea = sum((r) => r.paintableArea);
  const paintRequiredLiters = sum((r) => r.paintRequiredLiters);
  const adjustedLiters = sum((r) => r.adjustedLiters);

  // Recompute containers from the project total.
  const seen = [
    ...new Set(
      results.flatMap((r) => [
        ...r.recommendedContainers.map((c) => c.size),
        ...r.primerContainers.map((c) => c.size),
      ]),
    ),
  ].filter((n) => n > 0);
  const sizes =
    containerSizes && containerSizes.some((n) => n > 0)
      ? containerSizes.filter((n) => n > 0)
      : seen.length > 0
        ? seen
        : [20];
  const containers =
    adjustedLiters > 0
      ? recommendPracticalContainers(adjustedLiters, sizes, marketCode)
      : [];
  const totalRecommendedLiters = containers.reduce(
    (s, c) => s + c.size * c.count,
    0,
  );

  const primerLiters = sum((r) => r.primerLiters);
  const primerContainers =
    primerLiters > 0 ? recommendPracticalContainers(primerLiters, sizes, marketCode) : [];
  const primerTotalLiters = primerContainers.reduce(
    (s, c) => s + c.size * c.count,
    0,
  );

  return {
    ...first,
    wallArea,
    ceilingArea,
    doorArea,
    windowArea,
    paintableArea,
    paintRequiredLiters,
    adjustedLiters,
    recommendedContainers: containers,
    totalRecommendedLiters,
    leftoverLiters: Math.max(0, totalRecommendedLiters - adjustedLiters),
    primerLiters,
    primerContainers,
    primerTotalLiters,
    heightWarning: results.find((r) => r.heightWarning)?.heightWarning ?? null,
    primerRecommended: results.some((r) => r.primerRecommended),
  };
}

// =========================================================
// Preset helpers for the UI
// =========================================================

/**
 * Seed HouseRoomRows for a building preset in the given unit.
 * Returns null when the preset id is unknown.
 */
export function houseRowsFromPreset(
  marketCode: string,
  presetId: string,
  unit: Unit,
): { rows: HouseRoomRow[]; wallHeight: number } | null {
  const preset = findBuildingPreset(marketCode, presetId);
  if (!preset) return null;
  const drafts = presetToRoomDrafts(
    preset,
    unit === "meters" ? "meters" : "feet",
  );
  return {
    rows: drafts.map((d) => ({
      id: d.id,
      label: d.label,
      length: d.length,
      width: d.width,
      height: d.height,
      quantity: d.quantity,
      doors: d.doors,
      windows: d.windows,
    })),
    wallHeight: presetWallHeight(preset, unit === "meters" ? "meters" : "feet"),
  };
}

/** A fresh, empty run row for exterior / fence mode. */
export function newSurfaceRunRow(
  index: number,
  isFence: boolean,
): SurfaceRunRow {
  return {
    id: `run-${Date.now()}-${index}`,
    label: isFence ? `Fence Section ${index}` : `Wall Run ${index}`,
    length: 0,
    height: 0,
    quantity: 1,
    doors: 0,
    windows: 0,
    faces: isFence ? 2 : 1,
  };
}

/**
 * Whole-house floor area (m²) for tiling: every room's length x width
 * converted from the entry unit, times the number of identical rooms.
 * Used by the tile calculator's Whole House mode so materials are
 * bought once for the combined area.
 */
export function houseFloorAreaM2(
  rooms: { length: number; width: number; quantity: number }[],
  unit: Unit,
): number {
  const toM = (v: number) => metersToUnitInverse(v, unit);
  return (
    Math.round(
      rooms.reduce(
        (sum, r) =>
          sum + toM(r.length) * toM(r.width) * Math.max(1, r.quantity),
        0,
      ) * 10000,
    ) / 10000
  );
}

/** Inverse of metersToUnit: a value in `unit` back to metres. */
function metersToUnitInverse(value: number, unit: Unit): number {
  switch (unit) {
    case "feet":
      return value * 0.3048;
    case "inches":
      return value * 0.0254;
    case "centimeters":
      return value / 100;
    case "millimeters":
      return value / 1000;
    case "meters":
    default:
      return value;
  }
}

/**
 * Switch a paint project to another length unit. Every length the visitor
 * typed (room, house rows, wall runs, fence gates, openings and pillars) is
 * converted, not relabelled: a 4 m room becomes 13.123 ft, never 4 ft. Door
 * and window sizes in `doorDims`/`windowDims` are always metres and stay put.
 */
export function convertPaintInputUnit(
  input: CalculatorInput,
  unit: Unit,
): CalculatorInput {
  if (input.unit === unit) return input;
  const from = input.unit;
  const conv = (v: number | undefined): number | undefined => {
    if (v === undefined || v === null || !Number.isFinite(v)) return v;
    const m = metersToUnitInverse(v, from);
    const out = m / metersToUnitInverse(1, unit);
    return Math.round(out * 1000) / 1000;
  };
  const num = (v: number) => conv(v) as number;
  return {
    ...input,
    unit,
    length: num(input.length),
    width: num(input.width),
    wallHeight: num(input.wallHeight),
    houseRooms: input.houseRooms?.map((r) => ({
      ...r,
      length: num(r.length),
      width: num(r.width),
      height: conv(r.height),
    })),
    surfaceRuns: input.surfaceRuns?.map((r) => ({
      ...r,
      length: num(r.length),
      height: num(r.height),
      gateWidth: conv(r.gateWidth),
      gateHeight: conv(r.gateHeight),
      openingWidth: conv(r.openingWidth),
      openingHeight: conv(r.openingHeight),
      pillarSize: conv(r.pillarSize),
      pillarHeight: conv(r.pillarHeight),
      wallThickness: conv(r.wallThickness),
    })),
  };
}
