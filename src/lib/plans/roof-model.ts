/**
 * The roof that completes the drawn plan as a building.
 *
 * Built headless from the same rooms as the 3D shell, so the 3D view and the
 * 2D elevations show one roof: the elevations are the roof's own vertices
 * projected flat, not a second drawing that could disagree with the model.
 *
 * The roof covers the outline of the rooms (a balcony or terrace is left open
 * to the sky) and sits on the top of the
 * tallest storey. It is massing for reading the building, not a roof
 * structure: no trusses, battens or members are modelled.
 */

import {
  roomsExtent,
  type PresetDocument,
  type PresetRoom,
} from "./preset-document";
import { DEFAULT_ROOF_SETTINGS } from "./roof-parametric";

export type RoofStyle = "gable" | "hip" | "mono" | "flat" | "none";

export interface PresetRoof {
  style: RoofStyle;
  /** Slope of a pitched roof, degrees. Ignored by flat and none. */
  pitchDeg: number;
  /** Eaves overhang, millimetres. Absent means the standard 750 mm. */
  overhangMm?: number;
  /** Roofing material, as `roof-parametric` names it. */
  material?: string;
  /** Imposed or snow load on plan for the timber sizes, kN/m². */
  loadKnM2?: number;
}

/**
 * The roof a drawing starts with. Hip is the Nigerian residential default: it
 * sheds water on all four sides, so it suits the square plans most plots get.
 */
export const DEFAULT_ROOF: PresetRoof = { style: "hip", pitchDeg: 25 };
export const ROOF_PITCH_MIN = 10;
export const ROOF_PITCH_MAX = 45;
/**
 * How far a pitched roof's eaves run past the outer wall when the drawing
 * names no overhang, metres. It is the roof settings' own default (750 mm),
 * so the massing, the roof plan and the take-off start from one figure.
 */
export const ROOF_OVERHANG_M = DEFAULT_ROOF_SETTINGS.overhangMm / 1000;
export const PARAPET_M = 0.9;
export const DECK_M = 0.2;

export const ROOF_STYLES: readonly { key: RoofStyle; label: string }[] = [
  { key: "hip", label: "Hip" },
  { key: "gable", label: "Gable" },
  { key: "mono", label: "Mono-pitch" },
  { key: "flat", label: "Flat" },
  { key: "none", label: "No roof" },
];

export interface RoofBox {
  x: number;
  y: number;
  z: number;
  w: number;
  h: number;
  d: number;
}

export interface RoofModel {
  style: RoofStyle;
  pitchDeg: number;
  /** Sloping roof faces, as flat [x, y, z] triangles. */
  slopes: number[];
  /**
   * Gable-end infills along the roof's edge, as triangles: the outline of the
   * roof's raked ends, which tells a verge from a hip.
   */
  gables: number[];
  /**
   * The gable walls as built, as triangles facing out: each gable end set
   * back from the verge onto the wall line below it, and filled up to the
   * underside of the roof. Over an open porch this is the triangle above the
   * porch beam. Absent on roofs with no gable ends.
   */
  gableWalls?: number[];
  /** Flat roof deck and parapets. */
  boxes: RoofBox[];
  /** Eaves (wall top) and the highest point of the roof, metres. */
  eaveM: number;
  topM: number;
  /** The walled outline the roof covers, metres. */
  footprint: { x0: number; z0: number; x1: number; z1: number } | null;
}

/**
 * Open-air spaces the roof does not reach. A veranda, porch or sit-out is
 * usually under the main roof, so it stays covered.
 */
const OPEN_AIR = new Set<string>(["balcony", "terrace"]);
const round = (value: number) => Math.round(value * 1000) / 1000;

export const isRoofed = (room: PresetRoom) =>
  !OPEN_AIR.has(room.spaceType ?? "");

/** A stored roof, made safe: an unknown style is a gable, pitch is clamped. */
export function roofOf(document: Pick<PresetDocument, "roof">): PresetRoof {
  const stored = document.roof;
  const style = ROOF_STYLES.some((option) => option.key === stored?.style)
    ? (stored as PresetRoof).style
    : DEFAULT_ROOF.style;
  const pitch = Number(stored?.pitchDeg);
  const overhang =
    stored?.overhangMm !== undefined &&
    Number.isFinite(Number(stored.overhangMm))
      ? Math.min(1200, Math.max(0, Number(stored.overhangMm)))
      : undefined;
  const material =
    typeof stored?.material === "string" && stored.material.trim()
      ? stored.material
      : undefined;
  const load =
    stored?.loadKnM2 !== undefined && Number.isFinite(Number(stored.loadKnM2))
      ? Math.min(6, Math.max(0.25, Number(stored.loadKnM2)))
      : undefined;
  return {
    style,
    pitchDeg: Number.isFinite(pitch)
      ? Math.min(ROOF_PITCH_MAX, Math.max(ROOF_PITCH_MIN, pitch))
      : DEFAULT_ROOF.pitchDeg,
    ...(overhang !== undefined ? { overhangMm: overhang } : {}),
    ...(load !== undefined ? { loadKnM2: load } : {}),
    ...(material !== undefined
      ? { material: material as PresetRoof["material"] }
      : {}),
  };
}

/** Where each storey starts and the building's wall top, as the shell has it. */
export function storeyLevels(rooms: PresetRoom[]): {
  bases: number[];
  topM: number;
} {
  const floors = Math.max(1, ...rooms.map((room) => (room.floor ?? 0) + 1));
  const bases: number[] = [];
  let running = 0;
  for (let floor = 0; floor < floors; floor += 1) {
    const onFloor = rooms.filter((room) => (room.floor ?? 0) === floor);
    bases.push(running);
    running += Math.max(2.4, ...onFloor.map((room) => room.ceilingM));
  }
  // The top of the highest storey, at that storey's own ceiling.
  const topM = running;
  return { bases, topM: round(topM) };
}

export function buildRoof(
  document: Pick<PresetDocument, "rooms" | "roof">,
): RoofModel {
  const { style, pitchDeg, overhangMm } = roofOf(document);
  const overhangM =
    overhangMm !== undefined ? overhangMm / 1000 : ROOF_OVERHANG_M;
  const rooms = document.rooms ?? [];
  const indoor = rooms.filter(isRoofed);
  const extent = roomsExtent(indoor.length > 0 ? indoor : rooms);
  const eaveM = storeyLevels(rooms).topM;
  const empty: RoofModel = {
    style,
    pitchDeg,
    slopes: [],
    gables: [],
    boxes: [],
    eaveM,
    topM: eaveM,
    footprint: null,
  };
  if (!extent) return empty;
  const footprint = {
    x0: round(extent.minX),
    z0: round(extent.minY),
    x1: round(extent.maxX),
    z1: round(extent.maxY),
  };
  if (style === "none") return { ...empty, footprint };

  const width = footprint.x1 - footprint.x0;
  const depth = footprint.z1 - footprint.z0;

  if (style === "flat") {
    const lip = 0.1;
    const x0 = footprint.x0 - lip;
    const z0 = footprint.z0 - lip;
    const w = width + lip * 2;
    const d = depth + lip * 2;
    const t = 0.2;
    const top = eaveM + DECK_M;
    const boxes: RoofBox[] = [
      { x: x0, y: eaveM, z: z0, w, h: DECK_M, d },
      { x: x0, y: top, z: z0, w, h: PARAPET_M, d: t },
      { x: x0, y: top, z: z0 + d - t, w, h: PARAPET_M, d: t },
      { x: x0, y: top, z: z0 + t, w: t, h: PARAPET_M, d: d - t * 2 },
      { x: x0 + w - t, y: top, z: z0 + t, w: t, h: PARAPET_M, d: d - t * 2 },
    ];
    return {
      ...empty,
      footprint,
      boxes: boxes.map((box) => ({
        x: round(box.x),
        y: round(box.y),
        z: round(box.z),
        w: round(box.w),
        h: round(box.h),
        d: round(box.d),
      })),
      topM: round(top + PARAPET_M),
    };
  }

  // Pitched roofs are worked out with the ridge along u, the longer side, and
  // turned back to plan axes at the end.
  const alongX = width >= depth;
  const u0 = alongX ? footprint.x0 : footprint.z0;
  const u1 = alongX ? footprint.x1 : footprint.z1;
  const v0 = alongX ? footprint.z0 : footprint.x0;
  const v1 = alongX ? footprint.z1 : footprint.x1;
  const slope = Math.tan((pitchDeg * Math.PI) / 180);
  const o = overhangM;
  const vm = (v0 + v1) / 2;
  const half = (v1 - v0) / 2;
  const eaveEdge = eaveM - o * slope;
  const ridge = eaveM + half * slope;
  const point = (u: number, y: number, v: number) =>
    alongX ? [round(u), round(y), round(v)] : [round(v), round(y), round(u)];
  const tri = (out: number[], ...corners: number[][]) => {
    for (const corner of corners) out.push(...corner);
  };
  const slopes: number[] = [];
  const gables: number[] = [];
  const eu0 = u0 - o;
  const eu1 = u1 + o;
  const ev0 = v0 - o;
  const ev1 = v1 + o;

  if (style === "gable") {
    const a = point(eu0, eaveEdge, ev0);
    const b = point(eu1, eaveEdge, ev0);
    const c = point(eu1, ridge, vm);
    const d = point(eu0, ridge, vm);
    tri(slopes, a, b, c, a, c, d);
    const e = point(eu0, eaveEdge, ev1);
    const f = point(eu1, eaveEdge, ev1);
    tri(slopes, e, d, c, e, c, f);
    for (const u of [u0, u1]) {
      tri(
        gables,
        point(u, eaveM, v0),
        point(u, eaveM, v1),
        point(u, ridge, vm),
      );
    }
  } else {
    // Hip: every side slopes at the same pitch, so the ridge is shorter than
    // the building by the width of the roof (a pyramid on a square plan).
    const run = (ev1 - ev0) / 2;
    const r0 = Math.min(eu0 + run, (eu0 + eu1) / 2);
    const r1 = Math.max(eu1 - run, (eu0 + eu1) / 2);
    const a = point(eu0, eaveEdge, ev0);
    const b = point(eu1, eaveEdge, ev0);
    const c = point(eu1, eaveEdge, ev1);
    const d = point(eu0, eaveEdge, ev1);
    const p = point(r0, ridge, vm);
    const q = point(r1, ridge, vm);
    tri(slopes, a, b, q, a, q, p);
    tri(slopes, d, p, q, d, q, c);
    tri(slopes, a, p, d);
    tri(slopes, b, c, q);
  }
  return {
    ...empty,
    footprint,
    slopes,
    gables,
    topM: round(ridge),
  };
}

/** Every corner of the roof, for projecting it onto an elevation. */
export function roofPoints(roof: RoofModel): [number, number, number][] {
  const points: [number, number, number][] = [];
  // Gable ends sit inside the outline of the slopes, so they add no corner.
  const flat = roof.slopes;
  for (let i = 0; i < flat.length; i += 3) {
    points.push([flat[i], flat[i + 1], flat[i + 2]]);
  }
  for (const box of roof.boxes) {
    for (const x of [box.x, box.x + box.w])
      for (const y of [box.y, box.y + box.h])
        for (const z of [box.z, box.z + box.d]) points.push([x, y, z]);
  }
  return points;
}

export type ElevationSide = "front" | "side";

/**
 * The roof's outline on an elevation. Front looks north at the south face (x
 * runs left to right); side looks west at the east face, so south is on the
 * left. Every roof here is convex, so its silhouette is the convex hull of its
 * corners.
 */
export function roofElevation(
  roof: RoofModel,
  side: ElevationSide,
): [number, number][] {
  if (!roof.footprint) return [];
  const { z1 } = roof.footprint;
  const flat = roofPoints(roof).map(
    ([x, y, z]) => [side === "front" ? x : z1 - z, y] as [number, number],
  );
  return convexHull(flat);
}

function convexHull(points: [number, number][]): [number, number][] {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (sorted.length < 3) return sorted;
  const cross = (o: number[], a: number[], b: number[]) =>
    (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of sorted) {
    while (
      lower.length >= 2 &&
      cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 1e-6
    )
      lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (const p of [...sorted].reverse()) {
    while (
      upper.length >= 2 &&
      cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 1e-6
    )
      upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}
