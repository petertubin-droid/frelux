/**
 * A plan preset as a drawing you can edit, not a schedule you can only read.
 *
 * The published plans are generated: a programme of rooms is laid out by the
 * packer. An editor needs the opposite order of authority, so a preset here is a
 * document of rectangular rooms at absolute positions on a 50 mm grid, and every
 * figure the page shows is derived from those rectangles rather than stored
 * beside them. That is what keeps the arithmetic honest: the floor area is the
 * union's area, the external wall run is the union's perimeter, the internal wall
 * run is the length of shared edge between two different rooms, and none of the
 * three can disagree with the drawing because all three are measured from it.
 *
 * Everything here is pure. No React, no storage, no DOM: the page calls these,
 * and the tests call the same functions.
 */

import polygonClipping from "polygon-clipping";
import {
  hasCustomPolygon,
  normalizePolygonRing,
  pointInPolygon,
  polygonArea,
  polygonBounds,
  polygonPerimeter,
  polygonsOverlapArea,
  rotateRoomWithPolygon,
  translateRoomWithPolygon,
} from "./elastic-stretch";
import type { PlanGeometry, PlacedRoom } from "./layout";
import type { PlanRoom, PlanSpecification } from "./plan-presets";
import type { SpaceType } from "@/lib/measurement/types";
import {
  OPENING_CATEGORY_LABELS,
  openingDefaultsForMarket,
  type OpeningCategory,
  type OpeningGroup,
  type OpeningWall,
} from "@/lib/estimation/openings";
import {
  openingStyleIssues,
  styleFitsCategory,
  isProjectingStyle,
  bayProjectionMm,
  bayFloorAreaM2,
  isDoorStyle,
  isWindowStyle,
  MAX_PANES,
  type OpeningStyle,
} from "./opening-styles";
import { parseFurniture, type PresetFurniture } from "./furniture";
import { bayAreaOutsideM2, isBayOpening } from "./bay-geometry";
import { isOpenSpace } from "./plan-walls";
import type { PresetWall, PresetWallOpening } from "./partition-walls";

/*
 * Hand-drawn partitions, as the measures, floors and transforms see them.
 *
 * These are kept here rather than imported from partition-walls.ts, which
 * imports this module's constants at load time: a runtime import back would
 * make the two modules wait on each other.
 */
const partitionFloorOf = (wall: Pick<PresetWall, "floor">) =>
  Math.max(0, Math.trunc(wall.floor ?? 0));

/** End to end, metres: the line openings, spans and handles are measured on. */
const partitionLengthM = (wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">) =>
  Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);

/**
 * Built length: along the arc for a curved piece (the same arithmetic as
 * `wallRunLengthM` in partition-walls.ts), end to end for a straight one.
 */
const partitionRunLengthM = (
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2" | "sagittaMm">,
) => {
  const chord = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
  const depth = Math.abs((wall.sagittaMm ?? 0) / 1000);
  if (!(depth >= 0.0005) || chord < 1e-6) return chord;
  const radius = (chord * chord) / (8 * depth) + depth / 2;
  const half = Math.asin(Math.min(1, chord / (2 * radius)));
  const sweep = depth > chord / 2 + 1e-9 ? 2 * Math.PI - 2 * half : 2 * half;
  return radius * sweep;
};

/** The hand-drawn walls standing on one floor. */
export function partitionsOnFloor(
  document: Pick<PresetDocument, "partitions">,
  floor: number,
): PresetWall[] {
  return (document.partitions ?? []).filter(
    (wall) => partitionFloorOf(wall) === floor,
  );
}

/**
 * How close a hand-drawn wall's line has to come to another wall's line, in
 * metres, to be read as the same wall. The wall tools snap ends onto room
 * lines, so a wall drawn along a room wall lands on it exactly; the tolerance
 * only absorbs rounding.
 */
export const COLLINEAR_TOLERANCE_M = 0.025;

/** Overlaps shorter than this are corners touching, not a shared wall. */
const COLLINEAR_MIN_OVERLAP_M = 0.01;

export type WallSpan = [number, number];
type Span = WallSpan;

/**
 * The stretch of a hand-drawn wall, as distances from its start, that lies on
 * the segment a to b. Null unless the segment runs along the wall's own line.
 */
function spanOnWall(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
  a: Point,
  b: Point,
): Span | null {
  const length = partitionLengthM(wall);
  if (!(length > 0)) return null;
  const ux = (wall.x2 - wall.x1) / length;
  const uy = (wall.y2 - wall.y1) / length;
  const off = (p: Point) =>
    Math.abs((p.x - wall.x1) * uy - (p.y - wall.y1) * ux);
  if (off(a) > COLLINEAR_TOLERANCE_M || off(b) > COLLINEAR_TOLERANCE_M)
    return null;
  const along = (p: Point) => (p.x - wall.x1) * ux + (p.y - wall.y1) * uy;
  const lo = Math.max(0, Math.min(along(a), along(b)));
  const hi = Math.min(length, Math.max(along(a), along(b)));
  return hi - lo > COLLINEAR_MIN_OVERLAP_M ? [lo, hi] : null;
}

function mergeSpans(spans: Span[]): Span[] {
  const sorted = [...spans].sort((x, y) => x[0] - y[0]);
  const out: Span[] = [];
  for (const [lo, hi] of sorted) {
    const last = out[out.length - 1];
    if (last && lo <= last[1] + 1e-9) last[1] = Math.max(last[1], hi);
    else out.push([lo, hi]);
  }
  return out;
}

/**
 * The stretches of each hand-drawn wall that another wall already builds.
 *
 * A wall drawn along a room's edge, or over an earlier hand-drawn wall that was
 * not joined to it, is the same blockwork: one wall, built once. The room edge
 * is already in the external or internal run, and an earlier hand-drawn wall is
 * already priced, so those stretches are not priced again. Walls are compared
 * on their own floor only, and earlier walls (by drawing order) keep their full
 * length. Keyed by wall id; each value is merged, sorted, in metres from the
 * start.
 */
export function partitionSharedSpans(
  rooms: readonly PresetRoom[],
  partitions: readonly PresetWall[],
): Map<string, Span[]> {
  const result = new Map<string, Span[]>();
  partitions.forEach((wall, index) => {
    const floor = partitionFloorOf(wall);
    const spans: Span[] = [];
    for (const room of rooms) {
      if (Math.max(0, Math.trunc(room.floor ?? 0)) !== floor) continue;
      const corners = roomCorners(room);
      for (let i = 0; i < corners.length; i += 1) {
        const span = spanOnWall(
          wall,
          corners[i],
          corners[(i + 1) % corners.length],
        );
        if (span) spans.push(span);
      }
    }
    for (const earlier of partitions.slice(0, index)) {
      if (partitionFloorOf(earlier) !== floor) continue;
      const span = spanOnWall(
        wall,
        { x: earlier.x1, y: earlier.y1 },
        { x: earlier.x2, y: earlier.y2 },
      );
      if (span) spans.push(span);
    }
    result.set(wall.id, mergeSpans(spans));
  });
  return result;
}

/** What is left of a wall once its shared stretches are taken out, in metres. */
export function partitionOwnSpans(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
  shared: readonly Span[] = [],
): Span[] {
  const length = partitionLengthM(wall);
  const out: Span[] = [];
  let at = 0;
  for (const [lo, hi] of shared) {
    if (lo - at > COLLINEAR_MIN_OVERLAP_M) out.push([at, lo]);
    at = Math.max(at, hi);
  }
  if (length - at > COLLINEAR_MIN_OVERLAP_M) out.push([at, length]);
  return out;
}

/**
 * The length of each hand-drawn wall that is its own blockwork, by wall id:
 * its length less every stretch another wall already builds.
 */
export function partitionBuiltLengths(
  document: Pick<PresetDocument, "rooms" | "partitions">,
): Map<string, number> {
  const partitions = document.partitions ?? [];
  const shared = partitionSharedSpans(document.rooms, partitions);
  const out = new Map<string, number>();
  for (const wall of partitions) {
    const length = partitionRunLengthM(wall);
    // A curved piece is its own blockwork: nothing straight runs along it.
    if (length - partitionLengthM(wall) > 1e-9) {
      out.set(wall.id, length);
      continue;
    }
    const covered = (shared.get(wall.id) ?? []).reduce(
      (total, [lo, hi]) => total + (hi - lo),
      0,
    );
    out.set(wall.id, Math.max(0, length - covered));
  }
  return out;
}

/** Keep a partition's openings on it after its length changed. */
function refitPartitionOpenings(wall: PresetWall): PresetWall {
  const lengthMm = Math.round(partitionLengthM(wall) * 1000);
  const nib = 50;
  const openings = (wall.openings ?? []).map((opening) => {
    const widthMm = Math.max(
      0,
      Math.min(opening.widthMm, Math.max(0, lengthMm - 2 * nib)),
    );
    const offsetMm = Math.min(
      Math.max(nib, opening.offsetMm),
      Math.max(nib, lengthMm - nib - widthMm),
    );
    return { ...opening, widthMm, offsetMm };
  });
  return { ...wall, openings };
}

/** The drafting grid. 50 mm is the resolution a plan is drawn and priced at. */
export const PRESET_GRID_M = 0.05;
/** Smallest room the engines will measure, in metres. */
export const PRESET_MIN_ROOM_M = 1.5;
/**
 * The narrowest a service space may be: corridor, lobby, landing, bathroom,
 * toilet, store, stair and balcony.
 *
 * A habitable room under 1.5 m is a mistake; a 1.1 m store or a 1.2 m corridor
 * is how buildings are actually drawn, and the researched room schedules
 * specify them between 1.1 and 1.4 m. Holding service spaces to the habitable minimum made
 * every published plan open in the studio with a validation error, which taught
 * a visitor that the site's own plans were wrong.
 */
export const PRESET_MIN_SERVICE_ROOM_M = 1;

/** Space types drawn narrow on purpose. */
const SERVICE_SPACE_TYPES = new Set([
  "corridor",
  "bathroom",
  "toilet",
  "store",
  "staircase",
  "balcony",
  "veranda",
  "sitout",
  "terrace",
  "porch",
]);

/**
 * The spaces that sit outside the walls: a sit-out, balcony, veranda, terrace
 * or porch. They are drawn and costed like any other space, but they are open
 * to the air, so a new one starts with no doors and no windows and is placed
 * against the wall it opens from rather than in the middle of the plan.
 */
export const OUTDOOR_SPACE_TYPES = [
  "balcony",
  "veranda",
  "sitout",
  "terrace",
  "porch",
] as const;

export type OutdoorSpaceType = (typeof OUTDOOR_SPACE_TYPES)[number];

/**
 * The size each outdoor space is drawn at before anyone edits it: a sit-out or
 * balcony is a strip along a wall, a veranda is a deeper strip, a terrace is a
 * patch of roof and a porch is the width of a front door with room to stand.
 * All of them are editable the moment they are placed.
 */
export const OUTDOOR_SPACE_SIZE_M: Record<
  OutdoorSpaceType,
  { w: number; h: number }
> = {
  balcony: { w: 3.0, h: 1.2 },
  veranda: { w: 3.0, h: 1.8 },
  sitout: { w: 3.0, h: 1.5 },
  terrace: { w: 4.0, h: 3.0 },
  porch: { w: 2.0, h: 1.5 },
};

/** The narrowest side this room may have, from what it is used for. */
export function minSideForRoom(room: { spaceType?: string }): number {
  return SERVICE_SPACE_TYPES.has(String(room.spaceType ?? ""))
    ? PRESET_MIN_SERVICE_ROOM_M
    : PRESET_MIN_ROOM_M;
}

/**
 * The smallest side this room may be drawn at, allowing for the drafting grid.
 *
 * Plans are drawn to 50 mm, so a side that comes out at 0.99999 m is the same
 * drawing as 1 m and must not be reported as a room under the limit. A 10 mm
 * tolerance covers that arithmetic without excusing a room that is genuinely
 * narrower, since the next grid step below 1 m is 0.95 m.
 */
export const GRID_TOLERANCE_M = 0.01;
/**
 * Largest side a person may draw, type, drag, join or load. Halls, shops,
 * churches and warehouse bays run past 30 m, so the board allows 60 m.
 */
export const PLAN_EDIT_MAX_ROOM_M = 60;
/**
 * Largest single side a generated layout, a plan read from an image or a
 * published preset may have (2027-01-02: raised from 30 m to the board's 60 m,
 * so a long hall a person may draw can also be generated, read or published).
 * Generated rooms longer than this are still split into numbered parts, a
 * reading above it is still capped and reported, and a published side above it
 * is still refused: a side typed in millimetres (3600 for 3.6 m) is far above
 * 60 m, so the mm-for-m check still catches it.
 */
export const PRESET_MAX_ROOM_M = PLAN_EDIT_MAX_ROOM_M;
/**
 * Sides above this are legal (up to PRESET_MAX_ROOM_M) but rare, so they are
 * checked rather than trusted. This was the old hard limit: a 30 m bedroom is
 * almost always 3.0 m with the decimal point lost, a 36 m hall may be real.
 */
export const LONG_SPAN_REVIEW_M = 30;

/** Rooms that are never 30 m long in a real building. */
const COMPACT_SPACE_TYPES = new Set([
  "bedroom",
  "bathroom",
  "toilet",
  "kitchen",
  "staircase",
  "balcony",
  "sitout",
  "terrace",
  "porch",
]);

/** Names that say the space is meant to be large, whatever its type. */
const LONG_SPAN_NAME =
  /\b(hall|auditorium|church|chapel|mosque|cathedral|warehouse|workshop|factory|shop|showroom|gym|gymnasium|classroom|lecture|ward|dormitory|hangar|barn|market|mall|banquet|event|arena|court|pool|sports|open[- ]?plan|gallery|bay)s?\b/i;

export type LongSpanVerdict =
  | { kind: "ok" }
  | { kind: "long-span"; sideM: number }
  | { kind: "slipped-decimal"; sideM: number; suggestedM: number };

/**
 * Judge a room's longest side once the 60 m limit allows sides past 30 m.
 *
 * - 30 m or less: ok.
 * - Longer, in a room type that is never that long (bedroom, toilet, kitchen,
 *   stair, balcony...) and not named as a large space: a slipped decimal,
 *   with the side divided by ten as the likely intended size.
 * - Longer in any other room: a long span the person should confirm.
 */
export function judgeLongSpan(
  room: { spaceType?: string | null; name?: string | null },
  sides: readonly number[],
): LongSpanVerdict {
  const finite = sides.filter((side) => Number.isFinite(side));
  if (finite.length === 0) return { kind: "ok" };
  const sideM = Math.max(...finite);
  if (!(sideM > LONG_SPAN_REVIEW_M + GRID_TOLERANCE_M)) return { kind: "ok" };
  const compact = COMPACT_SPACE_TYPES.has(String(room.spaceType ?? ""));
  const namedLarge = LONG_SPAN_NAME.test(String(room.name ?? ""));
  if (compact && !namedLarge) {
    const suggestedM = Math.round((sideM / 10) * 20) / 20;
    return { kind: "slipped-decimal", sideM, suggestedM };
  }
  return { kind: "long-span", sideM };
}
/**
 * Most a plan file may hold. A file is read into the board in one go and
 * missing floors are copied up from the one below, so a file claiming a
 * million storeys used to keep the page busy until the browser gave up. These
 * are far beyond any house or block of flats the studio draws.
 */
export const PRESET_MAX_FLOORS = 60;
export const PRESET_MAX_ROOMS = 600;
export const PRESET_MAX_OPENINGS_PER_ROOM = 60;
/**
 * The ceiling range a typed height is held to. 2 m is the lowest a room is
 * drawn at here; 20 m covers a warehouse or hall. A cleared field used to store
 * a 0 m ceiling.
 */
export const PRESET_MIN_CEILING_M = 2;
export const PRESET_MAX_CEILING_M = 20;
/** Two areas closer than this are the same area (m²). */
export const AREA_EPSILON = 0.005;

export interface PresetRoom {
  id: string;
  name: string;
  spaceType: SpaceType;
  /** Left edge, metres from the plan's own origin. */
  x: number;
  /** Top edge, metres from the plan's own origin. */
  y: number;
  /** Width across the drawing (x direction). */
  w: number;
  /** Depth down the drawing (y direction). */
  h: number;
  ceilingM: number;
  /**
   * Door and window COUNTS. Every engine takes counts, and every preset saved
   * before the board placed openings carries them, so they stay. When a room has
   * placed openings these are derived from them rather than edited directly, so
   * the drawing and the count cannot disagree.
   */
  doors: number;
  windows: number;
  /** Zero-based floor. Absent means the ground floor. */
  floor?: number;
  /**
   * Degrees clockwise about the room's own centre. Absent means square to the
   * drawing, which is what every room was before this existed.
   *
   * `x`, `y`, `w` and `h` stay the un-rotated rectangle: `w` and `h` remain the
   * room's real width and depth, so area, schedules and costing never change
   * when a room is turned, and `x`/`y` still mark the same corner of the box.
   */
  rotationDeg?: number;
  /** Openings placed on a chosen wall of this room. */
  openings?: PresetOpening[];
  /**
   * Optional custom outline polygon (drawing space, metres, clockwise) created
   * when a wall or corner is elastically stretched. Absent for ordinary
   * rectangles. When present, `x`, `y`, `w`, and `h` remain synced to its
   * bounding box while all area, wall, overlap, roof, and costing maths use
   * this exact polygon so nothing overlaps or double-prices.
   */
  polygon?: Point[];
}

/** An opening placed on one wall of one room. */
export interface PresetOpening extends OpeningGroup {
  /** A placed opening always has an identity; the shared shape leaves it open. */
  id: string;
  wall: OpeningWall;
  /** Offset of the near edge from the wall's start corner, millimetres. */
  offsetMm: number;
  /**
   * Doors only. Which jamb carries the hinges: the end of the opening nearest
   * the wall's start corner, or the far end. Absent means the start.
   */
  hinge?: "start" | "end";
  /** Doors only. Whether the leaf swings into this room or out of it. Absent means in. */
  swing?: "in" | "out";
  /**
   * What kind of door or window it is: a pair of leaves, a slider, a louvre.
   * Absent means the plain style of its category (a single leaf, a casement),
   * which is how every opening saved before styles existed was drawn. The
   * style changes the drawing, the schedule label and the checks; never a price.
   */
  style?: OpeningStyle;
  /** Panes across a window, or leaves in a bifold. Absent means automatic. */
  panes?: number;
  /**
   * Bay and bow windows only: how far the window stands out from the wall
   * face, mm. Absent means the standard 600 mm.
   */
  projectionMm?: number;
}

/** Wall names as a reader of the drawing sees them. */
export const PRESET_WALL_LABELS: Record<OpeningWall, string> = {
  north: "North (top)",
  east: "East (right)",
  south: "South (bottom)",
  west: "West (left)",
};

export const PRESET_WALLS: readonly OpeningWall[] = [
  "north",
  "east",
  "south",
  "west",
];

/** A room's angle, normalised to [0, 360). */
export function roomRotationDeg(room: Pick<PresetRoom, "rotationDeg">): number {
  const raw = room.rotationDeg ?? 0;
  if (!Number.isFinite(raw)) return 0;
  const wrapped = ((raw % 360) + 360) % 360;
  return Math.abs(wrapped - 360) < 1e-9 ? 0 : clean(wrapped);
}

/** True when the drawing still reads as rectangles, so the grid maths holds. */
export function isAxisAligned(rooms: PresetRoom[]): boolean {
  return rooms.every(
    (room) => roomRotationDeg(room) === 0 && !hasCustomPolygon(room),
  );
}

export function roomCentre(
  room: Pick<PresetRoom, "x" | "y" | "w" | "h">,
): Point {
  return { x: room.x + room.w / 2, y: room.y + room.h / 2 };
}

/**
 * The room's four corners in drawing space, clockwise from the top left of the
 * un-rotated box. A room at zero returns its rectangle exactly, so nothing that
 * worked before this existed changes.
 */
export function roomCorners(room: PresetRoom): Point[] {
  if (hasCustomPolygon(room)) {
    return room.polygon.map((p) => ({ x: clean(p.x), y: clean(p.y) }));
  }
  const centre = roomCentre(room);
  const hx = room.w / 2;
  const hy = room.h / 2;
  const corners = [
    { x: -hx, y: -hy },
    { x: hx, y: -hy },
    { x: hx, y: hy },
    { x: -hx, y: hy },
  ];
  const deg = roomRotationDeg(room);
  if (deg === 0) {
    return corners.map((corner) => ({
      x: clean(centre.x + corner.x),
      y: clean(centre.y + corner.y),
    }));
  }
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return corners.map((corner) => ({
    x: clean(centre.x + corner.x * cos - corner.y * sin),
    y: clean(centre.y + corner.x * sin + corner.y * cos),
  }));
}

/** Whether a point falls inside a room, whatever its angle. */
export function pointInRoom(room: PresetRoom, point: Point): boolean {
  if (hasCustomPolygon(room)) {
    return pointInPolygon(point, room.polygon, -1e-9);
  }
  const centre = roomCentre(room);
  let dx = point.x - centre.x;
  let dy = point.y - centre.y;
  const deg = roomRotationDeg(room);
  if (deg !== 0) {
    const rad = (-deg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);
    const rx = dx * cos - dy * sin;
    const ry = dx * sin + dy * cos;
    dx = rx;
    dy = ry;
  }
  return Math.abs(dx) <= room.w / 2 + 1e-9 && Math.abs(dy) <= room.h / 2 + 1e-9;
}

/** The room's bounding box, which is what a rotated room actually occupies. */
export function roomBounds(room: PresetRoom): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  const corners = roomCorners(room);
  const xs = corners.map((corner) => corner.x);
  const ys = corners.map((corner) => corner.y);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return {
    x: clean(x),
    y: clean(y),
    w: clean(Math.max(...xs) - x),
    h: clean(Math.max(...ys) - y),
  };
}

/**
 * The extent the rooms really occupy, rotated rooms included. The plot check,
 * the building width and depth sent to costing, and a starting plot all read
 * this, so a rotated room is measured by its true outline, not its un-rotated
 * box (audit 2026-12-15, item 3).
 */
export function roomsExtent(rooms: PresetRoom[]): {
  minX: number;
  minY: number;
  maxX: number;
  maxY: number;
} | null {
  if (rooms.length === 0) return null;
  const boxes = rooms.map((room) => roomBounds(room));
  return {
    minX: Math.min(...boxes.map((box) => box.x)),
    minY: Math.min(...boxes.map((box) => box.y)),
    maxX: Math.max(...boxes.map((box) => box.x + box.w)),
    maxY: Math.max(...boxes.map((box) => box.y + box.h)),
  };
}

/**
 * Two rooms overlap when neither can be separated along any edge normal of
 * either box. For two rectangles this is exact, and it is the same answer the
 * cheap axis test gives when both rooms are square to the drawing.
 */
function boxesOverlap(a: Point[], b: Point[], epsilon: number): boolean {
  const axes: Point[] = [];
  for (const polygon of [a, b]) {
    for (let i = 0; i < polygon.length; i += 1) {
      const from = polygon[i];
      const to = polygon[(i + 1) % polygon.length];
      const nx = -(to.y - from.y);
      const ny = to.x - from.x;
      const length = Math.hypot(nx, ny);
      if (length < 1e-9) continue;
      axes.push({ x: nx / length, y: ny / length });
    }
  }
  const project = (polygon: Point[], axis: Point) => {
    let min = Infinity;
    let max = -Infinity;
    for (const point of polygon) {
      const value = point.x * axis.x + point.y * axis.y;
      if (value < min) min = value;
      if (value > max) max = value;
    }
    return { min, max };
  };
  for (const axis of axes) {
    const one = project(a, axis);
    const two = project(b, axis);
    if (Math.min(one.max, two.max) - Math.max(one.min, two.min) <= epsilon) {
      return false;
    }
  }
  return true;
}

/** The room's outline as a closed ring, for the polygon union. */
function roomRing(room: PresetRoom): [number, number][] {
  const ring = roomCorners(room).map(
    (corner) => [corner.x, corner.y] as [number, number],
  );
  ring.push(ring[0]);
  return ring;
}

function ringLength(points: Point[]): number {
  let total = 0;
  for (let i = 0; i < points.length; i += 1) {
    const from = points[i];
    const to = points[(i + 1) % points.length];
    total += Math.hypot(to.x - from.x, to.y - from.y);
  }
  return total;
}

/**
 * The union of rotated rooms, as one general polygon.
 *
 * The grid decomposition below cannot describe a room that is not square to the
 * drawing, so the boundary is built by a polygon boolean instead. Area is the
 * outer rings minus the holes, and the perimeter is every ring's length, which
 * is the same external wall run the rectilinear path measures.
 *
 * The reshape handles are deliberately absent here: an edge of a rotated
 * boundary is not horizontal or vertical, so a drag along it has no single
 * meaning. The outline is still drawn and still measured; only the handles wait
 * for the plan to be square again.
 */
function rotatedOutline(rooms: PresetRoom[]): PresetOutline {
  if (rooms.length === 0)
    return { outer: [], holes: [], areaM2: 0, perimeterM: 0, segments: [] };

  const polygons = rooms.map(
    (room) => [roomRing(room)] as unknown as [number, number][][],
  );
  const union = (
    polygonClipping.union as unknown as (
      ...args: [number, number][][][]
    ) => [number, number][][][]
  )(...polygons);

  const rings: Array<{ points: Point[]; area: number; length: number }> = [];
  for (const polygon of union) {
    for (const ring of polygon) {
      // Area and perimeter are taken from the polygon as computed, and only the
      // drawn points are rounded: rounding a corner to the millimetre first
      // loses a few thousandths of a square metre on a diagonal wall.
      const exact: Point[] = ring.map(([x, y]) => ({ x, y }));
      const exactArea = signedArea(exact);
      const exactLength = exact.reduce((total, point, index) => {
        const next = exact[(index + 1) % exact.length];
        return total + Math.hypot(next.x - point.x, next.y - point.y);
      }, 0);
      const points: Point[] = ring
        .map(([x, y]) => ({ x: clean(x), y: clean(y) }))
        .filter(
          (point, index, all) =>
            index === 0 ||
            point.x !== all[index - 1].x ||
            point.y !== all[index - 1].y,
        );
      if (
        points.length > 2 &&
        points[0].x === points[points.length - 1].x &&
        points[0].y === points[points.length - 1].y
      ) {
        points.pop();
      }
      if (points.length < 3) continue;
      rings.push({ points, area: exactArea, length: exactLength });
    }
  }

  // polygon-clipping keeps outer rings one way and holes the other; the larger
  // absolute area of the two orientations is the outer boundary.
  const positive = rings.filter((ring) => ring.area > 0);
  const negative = rings.filter((ring) => ring.area <= 0);
  const outers = positive.length ? positive : negative;
  const holes = positive.length ? negative : positive;

  const areaM2 = clean(
    outers.reduce((total, ring) => total + Math.abs(ring.area), 0) -
      holes.reduce((total, ring) => total + Math.abs(ring.area), 0),
  );
  const perimeterM = clean(
    rings.reduce((total, ring) => total + ring.length, 0),
  );
  const sortedOuters = [...outers].sort(
    (a, b) => Math.abs(b.area) - Math.abs(a.area),
  );
  const outer = sortedOuters[0]?.points ?? [];

  return {
    outer,
    holes: holes.map((ring) => ring.points),
    islands: sortedOuters.slice(1).map((ring) => ring.points),
    areaM2,
    perimeterM,
    segments: [],
    derived: true,
  };
}

/** The wall thicknesses in force, with the defaults filled in. */
export function wallsOf(document: PresetDocument): PresetWalls {
  return {
    externalThicknessMm:
      document.walls?.externalThicknessMm ?? DEFAULT_WALLS.externalThicknessMm,
    internalThicknessMm:
      document.walls?.internalThicknessMm ?? DEFAULT_WALLS.internalThicknessMm,
  };
}

/** The plot in force, or null when the drawing is not being checked against land. */
export function plotOf(document: PresetDocument): PresetPlot | null {
  const plot = document.plot;
  if (!plot) return null;
  if (!(plot.widthM > 0) || !(plot.depthM > 0)) return null;
  return {
    widthM: plot.widthM,
    depthM: plot.depthM,
    frontSetbackM: Math.max(0, plot.frontSetbackM ?? 0),
    sideSetbackM: Math.max(0, plot.sideSetbackM ?? 0),
    rearSetbackM: Math.max(0, plot.rearSetbackM ?? 0),
    presetKey: plot.presetKey,
  };
}

/**
 * The rectangle a building may occupy once the setbacks are taken off the plot.
 * Null when no plot is set, or when the setbacks leave nothing to build on.
 */
export function buildableArea(
  document: PresetDocument,
): { x: number; y: number; w: number; h: number } | null {
  const plot = plotOf(document);
  if (!plot) return null;
  const w = clean(plot.widthM - plot.sideSetbackM * 2);
  const h = clean(plot.depthM - plot.frontSetbackM - plot.rearSetbackM);
  if (w <= 0 || h <= 0) return null;
  return { x: plot.sideSetbackM, y: plot.rearSetbackM, w, h };
}

/**
 * How the drawing sits on its plot: the buildable rectangle, and how far the
 * building runs past it on each side. Positive overhang is a breach.
 */
export function plotFit(document: PresetDocument): {
  plot: PresetPlot;
  buildable: { x: number; y: number; w: number; h: number };
  overhang: { left: number; right: number; top: number; bottom: number };
  /** Room left inside the buildable extent; zero on a side that breaches. */
  spare: { width: number; depth: number };
  fits: boolean;
} | null {
  const plot = plotOf(document);
  const buildable = buildableArea(document);
  if (!plot || !buildable || document.rooms.length === 0) return null;
  const { minX, minY, maxX, maxY } = roomsExtent(document.rooms)!;
  /**
   * The drawing's own origin is the building, not the plot: a room at 0, 0 is
   * the top-left of the house, and the plot is laid around it with its setbacks
   * as margins. So the question is whether the building's EXTENT fits inside the
   * buildable extent, not whether it sits at the plot's absolute coordinates.
   * Comparing absolute positions would fail every plan drawn at the origin by
   * the width of its own side setback.
   */
  const buildingW = clean(maxX - minX);
  const buildingD = clean(maxY - minY);
  const overhang = {
    left: 0,
    right: clean(Math.max(0, buildingW - buildable.w)),
    top: 0,
    bottom: clean(Math.max(0, buildingD - buildable.h)),
  };
  const fits =
    overhang.left <= AREA_EPSILON &&
    overhang.right <= AREA_EPSILON &&
    overhang.top <= AREA_EPSILON &&
    overhang.bottom <= AREA_EPSILON;
  const spare = {
    width: clean(Math.max(0, buildable.w - buildingW)),
    depth: clean(Math.max(0, buildable.h - buildingD)),
  };
  return { plot, buildable, overhang, spare, fits };
}

/** The length of one wall of a room, in metres. */
export function wallLengthM(
  room: Pick<PresetRoom, "w" | "h">,
  wall: OpeningWall,
): number {
  return wall === "north" || wall === "south" ? room.w : room.h;
}

/**
 * Wall thicknesses. A plan is not only its rooms: the outer wall is built from
 * a 225 mm block and a partition from a 150 mm one, and the two are different
 * products at different rates. The drawing says which is which so the
 * quantities can.
 */
export interface PresetWalls {
  /** External wall thickness, millimetres. 225 is a 9-inch block. */
  externalThicknessMm: number;
  /** Internal partition thickness, millimetres. 150 is a 6-inch block. */
  internalThicknessMm: number;
}

/** A wall thickness a masonry block is commonly sold in (9, 6 and 5 inch). */
export interface WallPreset {
  key: string;
  label: string;
  thicknessMm: number;
  /** Block width in inches, which is how the engine names the unit. */
  inches: number;
}

export const WALL_PRESETS: readonly WallPreset[] = [
  {
    key: "9inch",
    label: "9 inch (225 mm) external",
    thicknessMm: 225,
    inches: 9,
  },
  {
    key: "6inch",
    label: "6 inch (150 mm) partition",
    thicknessMm: 150,
    inches: 6,
  },
  {
    key: "5inch",
    label: "5 inch (125 mm) partition",
    thicknessMm: 125,
    inches: 5,
  },
];

export const DEFAULT_WALLS: PresetWalls = {
  externalThicknessMm: 225,
  internalThicknessMm: 150,
};

/**
 * The plot the building has to fit on, and the setbacks it must respect. A plan
 * that is legal in itself can still be illegal on the land, so the drawing holds
 * the land too and checks the fit.
 */
export interface PresetPlot {
  /** Plot frontage, metres. */
  widthM: number;
  /** Plot depth, metres. */
  depthM: number;
  frontSetbackM: number;
  sideSetbackM: number;
  rearSetbackM: number;
  /** Named preset it came from, when it came from one. */
  presetKey?: string;
}

/**
 * Named plot sizes, and the market they are a convention in.
 *
 * A "plot" is a Nigerian land-surveying idiom, not a unit: a full plot is
 * 100 ft by 50 ft, half a plot 50 ft by 50 ft, and two plots 100 ft by 100 ft
 * (see `ng-plot-size` in masonry-units, the same convention the fence and floor
 * calculators use). Those names mean nothing in Texas, Bavaria or Queensland, so
 * they are offered only where they are a convention, and every other market
 * enters its own surveyed width and depth instead of a preset that would
 * quietly mis-size the land.
 */
export interface PlotPreset {
  key: string;
  label: string;
  widthM: number;
  depthM: number;
  /** Markets where this size is a recognised convention. */
  markets: readonly string[];
}

const FT = 0.3048;
const ftToM = (feet: number) => Number((feet * FT).toFixed(2));

export const PLOT_PRESETS: readonly PlotPreset[] = [
  {
    key: "50x100",
    label: "50 × 100 ft (full plot)",
    widthM: ftToM(50),
    depthM: ftToM(100),
    markets: ["NG"],
  },
  {
    key: "50x50",
    label: "50 × 50 ft (half plot)",
    widthM: ftToM(50),
    depthM: ftToM(50),
    markets: ["NG"],
  },
  {
    key: "100x100",
    label: "100 × 100 ft (two plots)",
    widthM: ftToM(100),
    depthM: ftToM(100),
    markets: ["NG"],
  },
];

/** The named plots a market recognises; empty where it has none. */
export function plotPresetsForMarket(marketCode: string): PlotPreset[] {
  const code = (marketCode || "").trim().toUpperCase();
  return PLOT_PRESETS.filter((preset) => preset.markets.includes(code));
}

/**
 * A starting plot for a market with no named sizes: the building's own extent
 * plus the starting setbacks, so the first check passes and every figure is
 * there to overwrite with the surveyed boundary.
 */
export function customPlotFor(document: PresetDocument): PresetPlot {
  const rooms = document.rooms;
  const extent = roomsExtent(rooms);
  const extentW = extent ? extent.maxX - extent.minX : 10;
  const extentD = extent ? extent.maxY - extent.minY : 12;
  return {
    widthM: clean(Math.ceil(extentW + DEFAULT_SETBACKS.sideSetbackM * 2)),
    depthM: clean(
      Math.ceil(
        extentD +
          DEFAULT_SETBACKS.frontSetbackM +
          DEFAULT_SETBACKS.rearSetbackM,
      ),
    ),
    ...DEFAULT_SETBACKS,
  };
}

/**
 * Setbacks used when a plot is first chosen. They are starting values, not a
 * rule: the planning authority sets the real ones, and every one stays editable.
 */
export const DEFAULT_SETBACKS = {
  frontSetbackM: 6,
  sideSetbackM: 3,
  rearSetbackM: 3,
};

export interface PresetDocument {
  id: string;
  name: string;
  description: string;
  /** Catalogue type the preset started from, when it started from one. */
  typeKey: string | null;
  /**
   * The market the drawing is for. The wall thicknesses below are that market's
   * unless the visitor picks another block, so a preset reopened in Lagos is
   * not silently re-specified in 9-inch sandcrete after being drawn in Toronto.
   */
  marketCode?: string;
  storeys: number;
  rooms: PresetRoom[];
  /** Wall thicknesses. Absent means the defaults above. */
  walls?: PresetWalls;
  /** The plot the plan must fit on. Absent means no plot is being checked. */
  plot?: PresetPlot | null;
  /**
   * Furniture laid out on the plan. Layout only: it is drawn, checked against
   * the rooms and the door swings, saved and exported, and never priced.
   */
  furniture?: PresetFurniture[];
  /**
   * Walls drawn by hand: a screen, a nib, a store partitioned off a kitchen.
   * The walls a room schedule already implies are still derived from the rooms;
   * these are the ones a draughtsman adds on top, and they carry their own
   * doors and windows.
   */
  partitions?: PresetWall[];
  /**
   * The roof shown on the 3D model and the 2D elevations. Absent means a
   * gable at 25 degrees. Massing only: it is not priced from here.
   */
  roof?: {
    style: "gable" | "hip" | "mono" | "flat" | "none";
    pitchDeg: number;
    /** Eaves overhang, millimetres. Absent means 750 mm. */
    overhangMm?: number;
    /** Roofing material, as `roof-parametric` names it. Absent means 0.45 mm longspan. */
    material?: string;
    /**
     * Imposed or snow load on plan for the indicative timber sizes, kN/m².
     * Absent means 0.75 kN/m² (maintenance access, no snow).
     */
    loadKnM2?: number;
  };
}

export interface Point {
  x: number;
  y: number;
}

export interface OutlineSegment {
  /** Index into the outer cycle. */
  index: number;
  from: Point;
  to: Point;
  /** "vertical" runs up the drawing, "horizontal" across it. */
  axis: "vertical" | "horizontal";
  /** Constant coordinate of the segment (x for vertical, y for horizontal). */
  at: number;
  /** Span along the other axis. */
  start: number;
  end: number;
  lengthM: number;
}

export interface PresetOutline {
  /** Outer boundary, anticlockwise in a y-down drawing. */
  outer: Point[];
  /** Enclosed courtyards, when the rooms form a ring. */
  holes: Point[][];
  /**
   * Further outer rings: a block of rooms that does not touch the main one,
   * such as a detached garage. Empty for a single connected plan.
   */
  islands?: Point[][];
  areaM2: number;
  perimeterM: number;
  segments: OutlineSegment[];
  /**
   * True when the boundary came from a polygon union because a room is rotated.
   * The outline is still drawn and measured; only the edge handles are absent.
   */
  derived?: boolean;
}

export interface PresetMeasures {
  floorAreaM2: number;
  /** Net internal area of the rooms themselves. */
  roomAreaM2: number;
  externalWallM: number;
  internalWallM: number;
  rooms: number;
  /** Overall width and depth of the drawing. */
  widthM: number;
  depthM: number;
  /** Circulation area, from the rooms whose type is circulation. */
  circulationAreaM2: number;
  /** Wall height times external run, for a first-pass wall area. */
  externalWallAreaM2: number;
  /** Wall height times the internal run: the other face of the partitions. */
  internalWallAreaM2: number;
  /** External and internal wall area together, before openings are deducted. */
  grossWallAreaM2: number;
  /**
   * Floor inside bay and bow windows, m². Already counted in `floorAreaM2`
   * and `roomAreaM2`; given apart so the page can say where it came from.
   */
  bayAreaM2: number;
}

export type PresetIssueLevel = "error" | "warning";

export interface PresetIssue {
  level: PresetIssueLevel;
  code:
    | "no-rooms"
    | "overlap"
    | "nested-room"
    | "nested-no-door"
    | "too-small"
    | "too-large"
    | "ceiling-out-of-range"
    | "duplicate-name"
    | "outside-origin"
    | "no-entrance"
    | "no-circulation"
    | "detached-room"
    | "empty-floor"
    | "floors-differ"
    | "opening-too-wide"
    | "opening-too-tall"
    | "openings-overlap"
    | "outside-plot"
    | "plot-too-small"
    | "no-stair"
    | "stair-misaligned"
    | "stair-too-small"
    | "opening-style-too-narrow"
    | "pocket-no-wall"
    | "entrance-archway"
    | "window-panes"
    | "frameless-tall-short"
    | "bay-front-too-narrow"
    | "furniture-outside"
    | "furniture-overlap"
    | "furniture-blocks-door"
    | "wall-too-short"
    | "wall-outside"
    | "wall-past-building"
    | "wall-on-wall"
    | "wall-opening-too-wide"
    | "wall-opening-overlap";
  message: string;
  roomIds?: string[];
}

/** One inch, the grid a size typed in feet is held to. */
export const PRESET_IMPERIAL_GRID_M = 0.0254;

/**
 * The grid a typed size is snapped to. A size typed in feet keeps to the inch:
 * on the 50 mm grid 12 ft (3.658 m) became 3.65 m and read back as 11.98 ft.
 */
export function presetGridFor(system: string): number {
  return system === "imperial" ? PRESET_IMPERIAL_GRID_M : PRESET_GRID_M;
}

/** Round to the drafting grid, and never below zero. */
export function snapToGrid(value: number, grid = PRESET_GRID_M): number {
  if (!Number.isFinite(value)) return 0;
  const snapped = Math.round(value / grid) * grid;
  return Math.max(0, Math.round(snapped * 1000) / 1000);
}

/**
 * Resize a whole floor's plan by a factor.
 *
 * A drawing is resized as a whole when the plot is bigger or the brief changes,
 * so every room's place and size on that floor scale together and the plan
 * keeps its shape. Every opening keeps its share of the wall it sits on, because
 * a door that was in the middle of a wall is still in the middle of it; door and
 * window widths do not scale, because a 900 mm door stays a 900 mm door in a
 * bigger house, so an opening that no longer fits is held at the end of what is
 * left of its wall.
 *
 * Other floors are left alone, and so are the plot, the wall thicknesses, the
 * ceilings and the room names. A factor that is not a positive number, or one
 * that would leave the plan as it is, returns the document unchanged, so a
 * caller can commit it without adding an undo step that does nothing.
 */
export function scaleFloorPlan(
  document: PresetDocument,
  floor: number,
  factor: number,
  grid = PRESET_GRID_M,
): PresetDocument {
  if (!Number.isFinite(factor) || factor <= 0) return document;
  const scale = Math.round(factor * 1000) / 1000;
  if (scale === 1) return document;
  const onFloor = (room: PresetRoom) =>
    Math.max(0, Math.trunc(room.floor ?? 0)) === floor;
  if (!document.rooms.some(onFloor)) return document;
  return {
    ...document,
    // A partition is part of the plan, so both its ends scale with it; its
    // doors keep their widths and stay on what is left of the wall.
    ...(document.partitions
      ? {
          partitions: document.partitions.map((wall) => {
            if (partitionFloorOf(wall) !== floor) return wall;
            return refitPartitionOpenings({
              ...wall,
              x1: snapToGrid(Math.max(0, wall.x1 * scale), grid),
              y1: snapToGrid(Math.max(0, wall.y1 * scale), grid),
              x2: snapToGrid(Math.max(0, wall.x2 * scale), grid),
              y2: snapToGrid(Math.max(0, wall.y2 * scale), grid),
              // A curve scales with the plan.
              ...(wall.sagittaMm
                ? {
                    sagittaMm: Math.round(wall.sagittaMm * scale * 1000) / 1000,
                  }
                : {}),
            });
          }),
        }
      : {}),
    // A bed keeps its size in a bigger house; it keeps its place in the room,
    // so its centre scales with the plan.
    ...(document.furniture
      ? {
          furniture: document.furniture.map((item) => {
            if (Math.max(0, Math.trunc(item.floor ?? 0)) !== floor) return item;
            return {
              ...item,
              x: snapToGrid(
                Math.max(0, (item.x + item.w / 2) * scale - item.w / 2),
                grid,
              ),
              y: snapToGrid(
                Math.max(0, (item.y + item.h / 2) * scale - item.h / 2),
                grid,
              ),
            };
          }),
        }
      : {}),
    rooms: document.rooms.map((room) => {
      if (!onFloor(room)) return room;
      const smallest = minSideForRoom(room);
      const w = snapToGrid(
        Math.min(PRESET_MAX_ROOM_M, Math.max(smallest, room.w * scale)),
        grid,
      );
      const h = snapToGrid(
        Math.min(PRESET_MAX_ROOM_M, Math.max(smallest, room.h * scale)),
        grid,
      );
      const scaled: PresetRoom = {
        ...room,
        x: snapToGrid(Math.max(0, room.x * scale), grid),
        y: snapToGrid(Math.max(0, room.y * scale), grid),
        w,
        h,
      };
      const openings = roomOpenings(room);
      if (!openings.length) return scaled;
      return {
        ...scaled,
        openings: openings.map((opening) => {
          const wallMm = wallLengthM(scaled, opening.wall) * 1000;
          return {
            ...opening,
            offsetMm: Math.round(
              Math.min(
                Math.max(0, opening.offsetMm * scale),
                Math.max(0, wallMm - opening.widthMm),
              ),
            ),
          };
        }),
      };
    }),
  };
}

const clean = (value: number) => Math.round(value * 1000) / 1000;

/** Round to the drafting grid, either side of zero: a position mid-drag. */
export function snapSigned(value: number, grid = PRESET_GRID_M): number {
  if (!Number.isFinite(value)) return 0;
  const snapped = Math.round(value / grid) * grid;
  return Math.round(snapped * 1000) / 1000 || 0;
}

/**
 * Bring a plan that has been pulled past the board's origin back onto it, by
 * moving every room on every floor the same distance. A room at the top-left
 * of the plan could not be widened to the left or moved up: the origin is a
 * hard edge of the document, so the plan now moves away from it instead. Floors
 * move together so a stair still lands on the stair above it. Returns the same
 * document when nothing is past the origin.
 */
export function shiftToOrigin(document: PresetDocument): PresetDocument {
  if (document.rooms.length === 0) return document;
  const minX = Math.min(...document.rooms.map((room) => room.x));
  const minY = Math.min(...document.rooms.map((room) => room.y));
  const dx = minX < -1e-9 ? -minX : 0;
  const dy = minY < -1e-9 ? -minY : 0;
  return translatePlan(document, dx, dy);
}

/**
 * Move every room, piece of furniture and hand-drawn wall on every floor by
 * the same distance, so the plan keeps its shape and its floors stay lined up.
 */
export function translatePlan(
  document: PresetDocument,
  dx: number,
  dy: number,
): PresetDocument {
  if (dx === 0 && dy === 0) return document;
  return {
    ...document,
    rooms: document.rooms.map((room) => translateRoomWithPolygon(room, dx, dy)),
    // Furniture is laid out in the same frame, so it moves with the rooms.
    ...(document.furniture
      ? {
          furniture: document.furniture.map((item) => ({
            ...item,
            x: clean(item.x + dx),
            y: clean(item.y + dy),
          })),
        }
      : {}),
    // So are the hand-drawn walls: left behind, a partition would end up in
    // another room the moment the plan was pulled back onto the grid.
    ...(document.partitions
      ? {
          partitions: document.partitions.map((wall) => ({
            ...wall,
            x1: clean(wall.x1 + dx),
            y1: clean(wall.y1 + dy),
            x2: clean(wall.x2 + dx),
            y2: clean(wall.y2 + dy),
          })),
        }
      : {}),
  };
}

export function roomArea(
  room: Pick<PresetRoom, "w" | "h" | "polygon">,
): number {
  if (hasCustomPolygon(room)) {
    return polygonArea(room.polygon);
  }
  return Math.max(0, room.w) * Math.max(0, room.h);
}

const overlaps1D = (a1: number, a2: number, b1: number, b2: number) =>
  Math.min(a2, b2) - Math.max(a1, b1);

/** True when two rooms share floor area, beyond a hairline tolerance. */
export function roomsOverlap(a: PresetRoom, b: PresetRoom): boolean {
  if (hasCustomPolygon(a) || hasCustomPolygon(b)) {
    return polygonsOverlapArea(roomCorners(a), roomCorners(b)) > 0.001;
  }
  if (roomRotationDeg(a) !== 0 || roomRotationDeg(b) !== 0) {
    return boxesOverlap(roomCorners(a), roomCorners(b), 0.001);
  }
  const dx = overlaps1D(a.x, a.x + a.w, b.x, b.x + b.w);
  const dy = overlaps1D(a.y, a.y + a.h, b.y, b.y + b.h);
  return dx > 0.001 && dy > 0.001;
}

/**
 * True when `inner` sits wholly inside (or flush with the walls of) `outer`,
 * with strictly smaller floor area (e.g., an ensuite inside a bedroom or a
 * store inside a kitchen). Works for both square and rotated rooms.
 */
export function roomContains(
  outer: PresetRoom,
  inner: PresetRoom,
  tolerance = 0.001,
): boolean {
  const outerArea = roomArea(outer);
  const innerArea = roomArea(inner);
  if (outerArea <= innerArea + tolerance) return false;
  if (hasCustomPolygon(outer) || hasCustomPolygon(inner)) {
    const outerRing = roomCorners(outer);
    const innerRing = roomCorners(inner);
    return (
      polygonsOverlapArea(outerRing, innerRing) >= innerArea - tolerance * 2
    );
  }
  if (roomRotationDeg(outer) === 0 && roomRotationDeg(inner) === 0) {
    return (
      inner.x >= outer.x - tolerance &&
      inner.y >= outer.y - tolerance &&
      inner.x + inner.w <= outer.x + outer.w + tolerance &&
      inner.y + inner.h <= outer.y + outer.h + tolerance
    );
  }
  const cx = outer.x + outer.w / 2;
  const cy = outer.y + outer.h / 2;
  const rad = (-roomRotationDeg(outer) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return roomCorners(inner).every((corner) => {
    const dx = corner.x - cx;
    const dy = corner.y - cy;
    const lx = dx * cos - dy * sin;
    const ly = dx * sin + dy * cos;
    return (
      Math.abs(lx) <= outer.w / 2 + tolerance &&
      Math.abs(ly) <= outer.h / 2 + tolerance
    );
  });
}

/** Return the enclosing/nested pair when one room sits inside the other. */
export function roomNestedPair(
  a: PresetRoom,
  b: PresetRoom,
): { outer: PresetRoom; inner: PresetRoom } | null {
  if (roomContains(a, b)) return { outer: a, inner: b };
  if (roomContains(b, a)) return { outer: b, inner: a };
  return null;
}

/**
 * Outlines already worked out, keyed by the geometry that decides them.
 *
 * One drag frame asked for the same outline several times over: the board,
 * its floor measures, the sidebar's floor measures and the whole-plan measures
 * each traced the union of the rooms again, and on a large plan that union is
 * the heaviest thing a frame does. The answer depends only on each room's
 * rectangle and turn, so it is kept by that and handed back while the geometry
 * is unchanged. Rooms on the floors a drag is not touching hit the cache on
 * every frame. Outlines are read, never written, so sharing one is safe.
 */
const OUTLINE_CACHE_LIMIT = 24;
const outlineCache = new Map<string, PresetOutline>();
let outlineComputations = 0;

function outlineKey(rooms: PresetRoom[]): string {
  let key = "";
  for (const room of rooms) {
    if (hasCustomPolygon(room)) {
      key += `P:${room.polygon.map((p) => `${p.x},${p.y}`).join(",")};`;
    } else {
      key += `${room.x},${room.y},${room.w},${room.h},${roomRotationDeg(room)};`;
    }
  }
  return key;
}

/** How many outlines were traced rather than reused. For tests. */
export function outlineComputationCount(): number {
  return outlineComputations;
}

/** Forget every cached outline. For tests. */
export function clearOutlineCache(): void {
  outlineCache.clear();
  outlineComputations = 0;
}

/** The union of the rooms, as a rectilinear boundary with exact measures. */
export function outlineOf(rooms: PresetRoom[]): PresetOutline {
  const key = outlineKey(rooms);
  const hit = outlineCache.get(key);
  if (hit) {
    // Most recently used goes to the back, so the oldest is dropped first.
    outlineCache.delete(key);
    outlineCache.set(key, hit);
    return hit;
  }
  const outline = traceOutline(rooms);
  outlineComputations += 1;
  outlineCache.set(key, outline);
  if (outlineCache.size > OUTLINE_CACHE_LIMIT) {
    const oldest = outlineCache.keys().next().value;
    if (oldest !== undefined) outlineCache.delete(oldest);
  }
  return outline;
}

function traceOutline(rooms: PresetRoom[]): PresetOutline {
  if (rooms.length === 0)
    return { outer: [], holes: [], areaM2: 0, perimeterM: 0, segments: [] };
  // A rotated room is not a set of grid cells, so its boundary comes from a
  // polygon union instead. Square plans keep the exact grid path unchanged.
  if (!isAxisAligned(rooms)) return rotatedOutline(rooms);

  const xs = [
    ...new Set(rooms.flatMap((r) => [clean(r.x), clean(r.x + r.w)])),
  ].sort((a, b) => a - b);
  const ys = [
    ...new Set(rooms.flatMap((r) => [clean(r.y), clean(r.y + r.h)])),
  ].sort((a, b) => a - b);

  const nx = xs.length - 1;
  const ny = ys.length - 1;
  /** owner[i][j] = index of the room covering that cell, or -1. */
  const owner: number[][] = Array.from({ length: nx }, () =>
    Array.from({ length: ny }, () => -1),
  );

  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = (ys[j] + ys[j + 1]) / 2;
      owner[i][j] = rooms.findIndex(
        (room) =>
          cx > room.x &&
          cx < room.x + room.w &&
          cy > room.y &&
          cy < room.y + room.h,
      );
    }
  }

  const cellW = (i: number) => xs[i + 1] - xs[i];
  const cellH = (j: number) => ys[j + 1] - ys[j];

  let areaM2 = 0;
  let perimeterM = 0;
  const edges: Array<{ from: Point; to: Point }> = [];

  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      if (owner[i][j] < 0) continue;
      areaM2 += cellW(i) * cellH(j);
      const x0 = xs[i];
      const x1 = xs[i + 1];
      const y0 = ys[j];
      const y1 = ys[j + 1];
      // A side with no covered neighbour is boundary. Each edge is directed so
      // the covered cells stay on one side of travel, which is what lets the
      // boundary be chained into cycles without guessing at corners.
      if (j === 0 || owner[i][j - 1] < 0) {
        perimeterM += cellW(i);
        edges.push({ from: { x: x0, y: y0 }, to: { x: x1, y: y0 } });
      }
      if (i === nx - 1 || owner[i + 1][j] < 0) {
        perimeterM += cellH(j);
        edges.push({ from: { x: x1, y: y0 }, to: { x: x1, y: y1 } });
      }
      if (j === ny - 1 || owner[i][j + 1] < 0) {
        perimeterM += cellW(i);
        edges.push({ from: { x: x1, y: y1 }, to: { x: x0, y: y1 } });
      }
      if (i === 0 || owner[i - 1][j] < 0) {
        perimeterM += cellH(j);
        edges.push({ from: { x: x0, y: y1 }, to: { x: x0, y: y0 } });
      }
    }
  }

  const cycles = chainCycles(edges);
  const withArea = cycles
    .map((cycle) => {
      const signed = signedArea(cycle);
      return { cycle, signed, area: Math.abs(signed) };
    })
    .sort((a, b) => b.area - a.area);
  const outer = withArea[0]?.cycle ?? [];
  // Every edge keeps the covered cells on the same side of travel, so an outer
  // ring and a courtyard run in opposite directions. Only a ring turning the
  // other way from the main outline is a hole; a ring turning the same way is a
  // separate block (a detached garage), which keeps its outline and its grips
  // (audit 2026-12-15, item 16).
  const mainSign = Math.sign(withArea[0]?.signed ?? 0);
  const rest = withArea.slice(1);
  const holes = rest
    .filter((entry) => Math.sign(entry.signed) !== mainSign)
    .map((entry) => entry.cycle);
  const islands = rest
    .filter((entry) => Math.sign(entry.signed) === mainSign)
    .map((entry) => entry.cycle);

  return {
    outer,
    holes,
    islands,
    areaM2: clean(areaM2),
    perimeterM: clean(perimeterM),
    // Numbered across every ring, not per ring. Each ring used to start again
    // at 0, so a plan with a detached block had two handles called 0, 1, 2...
    // The board keys its handles by this number, and React, finding the same
    // key twice, left the old handles on the board: teal dots where a room had
    // been, each over a finger-wide invisible target that took a press meant
    // for the room under it and dragged an outer wall instead.
    segments: [outer, ...islands]
      .flatMap((ring) => segmentsOf(ring))
      .map((segment, index) => ({ ...segment, index })),
  };
}

/** True when a point lies inside a ring (convex or concave), clear of its edges. */
function strictlyInside(point: Point, ring: Point[], margin: number): boolean {
  return pointInPolygon(point, ring, margin);
}

/**
 * Total length of room edges that run through the floor of another room,
 * measured in 1 cm steps. Zero for a plan whose rooms do not overlap.
 */
function edgeInsideOtherRooms(rooms: PresetRoom[]): number {
  const rings = rooms.map((room) => roomCorners(room));
  const overlapping = rooms.map((room, i) =>
    rooms.some((other, j) => j !== i && roomsOverlap(room, other)),
  );
  let total = 0;
  rings.forEach((ring, i) => {
    if (!overlapping[i]) return;
    const cx = ring.reduce((t, c) => t + c.x, 0) / ring.length;
    const cy = ring.reduce((t, c) => t + c.y, 0) / ring.length;
    for (let k = 0; k < ring.length; k += 1) {
      const a = ring[k];
      const b = ring[(k + 1) % ring.length];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      const steps = Math.max(1, Math.ceil(length / 0.01));
      const piece = length / steps;
      for (let n = 0; n < steps; n += 1) {
        const t = (n + 0.5) / steps;
        const p = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
        const otherIndexes = rings
          .map((_, j) => j)
          .filter((j) => j !== i && overlapping[j]);
        const containerIdx = otherIndexes.find((j) =>
          strictlyInside(p, rings[j], 0.0005),
        );
        if (containerIdx !== undefined) {
          // If this room is nested inside the containing room, this interior
          // edge is a real single internal wall rather than a phantom overlap:
          // subtract piece so (own - perimeter - inside) / 2 counts it once.
          const isNestedInContainer =
            roomNestedPair(rooms[i], rooms[containerIdx])?.inner.id ===
            rooms[i].id;
          total += isNestedInContainer ? -piece : piece;
          continue;
        }
        const others = otherIndexes.map((j) => rings[j]);
        // An edge lying along another room's edge with both floors on the
        // same side is an overlap, not a shared wall. Both rooms list it and
        // the outline once, so each room takes out half.
        const nx = -(b.y - a.y) / length;
        const ny = (b.x - a.x) / length;
        const probePos = { x: p.x + nx * 0.002, y: p.y + ny * 0.002 };
        const probeNeg = { x: p.x - nx * 0.002, y: p.y - ny * 0.002 };
        const inward = pointInPolygon(probePos, ring, 0.0001)
          ? probePos
          : pointInPolygon(probeNeg, ring, 0.0001)
            ? probeNeg
            : (cx - p.x) * nx + (cy - p.y) * ny >= 0
              ? probePos
              : probeNeg;
        if (others.some((other) => strictlyInside(inward, other, 0.0005)))
          total += piece / 2;
      }
    }
  });
  return total;
}

/** Length of wall two rooms share. Counted once, on a per-cell basis. */
export function internalWallRun(rooms: PresetRoom[]): number {
  if (rooms.length < 2) return 0;
  if (!isAxisAligned(rooms)) {
    // Every wall is counted twice, once on each room's own perimeter, and the
    // boundary walls are the union's perimeter, so half of what is left is the
    // length of the partitions. This holds for any angles.
    const own = rooms.reduce(
      (total, room) => total + polygonPerimeter(roomCorners(room)),
      0,
    );
    // Where turned rooms overlap, the edge of one runs inside the other. That
    // edge is on no outline, so the formula above read it as half a wall and
    // priced walls that are not there (audit 2026-12-15, item 18). Edge that
    // lies inside another room is taken out first.
    const inside = edgeInsideOtherRooms(rooms);
    return clean(Math.max(0, (own - outlineOf(rooms).perimeterM - inside) / 2));
  }
  const xs = [
    ...new Set(rooms.flatMap((r) => [clean(r.x), clean(r.x + r.w)])),
  ].sort((a, b) => a - b);
  const ys = [
    ...new Set(rooms.flatMap((r) => [clean(r.y), clean(r.y + r.h)])),
  ].sort((a, b) => a - b);
  const ownerAt = (x: number, y: number) => {
    // Pick the smallest containing room so a room placed inside another room
    // keeps its own interior partitions counted once.
    let best = -1;
    let bestArea = Infinity;
    for (let idx = 0; idx < rooms.length; idx += 1) {
      const room = rooms[idx];
      if (
        x > room.x &&
        x < room.x + room.w &&
        y > room.y &&
        y < room.y + room.h
      ) {
        const area = room.w * room.h;
        if (area < bestArea) {
          bestArea = area;
          best = idx;
        }
      }
    }
    return best;
  };

  let run = 0;
  for (let i = 0; i < xs.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = (ys[j] + ys[j + 1]) / 2;
      const here = ownerAt(cx, cy);
      if (here < 0) continue;
      const right = ownerAt(xs[i + 1] + 0.001, cy);
      if (right >= 0 && right !== here) run += ys[j + 1] - ys[j];
      const below = ownerAt(cx, ys[j + 1] + 0.001);
      if (below >= 0 && below !== here) run += xs[i + 1] - xs[i];
    }
  }
  return clean(run);
}

const CIRCULATION: SpaceType[] = ["corridor", "staircase"];

/** Every figure the page prints, measured from the rooms. */
/** The figures for one floor on its own. */
export function measuresOfFloor(
  document: PresetDocument,
  floor: number,
): PresetMeasures {
  return withPartitions(
    measureRooms(roomsOnFloor(document, floor)),
    roomsOnFloor(document, floor),
    partitionsOnFloor(document, floor),
  );
}

/**
 * Add the hand-drawn walls to a floor's figures. A partition is a wall a
 * blocklayer builds and a painter paints on both faces, so its run joins the
 * internal run the engines price, at its own height where one was set and at
 * the floor's ceiling otherwise.
 */
const DEFAULT_STANDALONE_WALL_HEIGHT_M = 3;

function withPartitions(
  measures: PresetMeasures,
  rooms: PresetRoom[],
  partitions: PresetWall[],
): PresetMeasures {
  if (partitions.length === 0) return measures;
  const ceiling = rooms.length
    ? Math.max(...rooms.map((room) => room.ceilingM))
    : DEFAULT_STANDALONE_WALL_HEIGHT_M;
  let run = 0;
  let area = 0;
  // A stretch drawn along a room wall or an earlier hand-drawn wall is that
  // wall, already in the run: it is counted once, not twice.
  const built = partitionBuiltLengths({ rooms, partitions });
  for (const wall of partitions) {
    const length = built.get(wall.id) ?? partitionRunLengthM(wall);
    if (!(length > 0)) continue;
    const height =
      wall.heightMm && wall.heightMm > 0 ? wall.heightMm / 1000 : ceiling;
    run += length;
    area += length * height;
  }
  let widthM = measures.widthM;
  let depthM = measures.depthM;
  if (rooms.length === 0) {
    const xs = partitions.flatMap((w) => [w.x1, w.x2]);
    const ys = partitions.flatMap((w) => [w.y1, w.y2]);
    widthM = clean(Math.max(...xs) - Math.min(...xs));
    depthM = clean(Math.max(...ys) - Math.min(...ys));
  }
  return {
    ...measures,
    widthM,
    depthM,
    internalWallM: clean(measures.internalWallM + run),
    internalWallAreaM2: clean(measures.internalWallAreaM2 + area),
    grossWallAreaM2: clean(measures.grossWallAreaM2 + area),
  };
}

/** The figures for the whole building: every drawn floor, added up. */
export function measuresOf(document: PresetDocument): PresetMeasures {
  const floors = floorCount(document);
  if (floors <= 1) {
    return withPartitions(
      measureRooms(document.rooms),
      document.rooms,
      document.partitions ?? [],
    );
  }
  const perFloor = Array.from({ length: floors }, (_, floor) =>
    measuresOfFloor(document, floor),
  );
  const sum = (pick: (entry: PresetMeasures) => number) =>
    clean(perFloor.reduce((total, entry) => total + pick(entry), 0));
  return {
    floorAreaM2: sum((entry) => entry.floorAreaM2),
    roomAreaM2: sum((entry) => entry.roomAreaM2),
    externalWallM: sum((entry) => entry.externalWallM),
    internalWallM: sum((entry) => entry.internalWallM),
    rooms: document.rooms.length,
    widthM: clean(Math.max(...perFloor.map((entry) => entry.widthM))),
    depthM: clean(Math.max(...perFloor.map((entry) => entry.depthM))),
    circulationAreaM2: sum((entry) => entry.circulationAreaM2),
    externalWallAreaM2: sum((entry) => entry.externalWallAreaM2),
    internalWallAreaM2: sum((entry) => entry.internalWallAreaM2),
    grossWallAreaM2: sum((entry) => entry.grossWallAreaM2),
    bayAreaM2: sum((entry) => entry.bayAreaM2),
  };
}

/** Floor inside the bay and bow windows of these rooms, m². */
export function bayFloorAreaOf(rooms: PresetRoom[]): number {
  let total = 0;
  for (const room of rooms) {
    if (isOpenSpace(room.spaceType)) continue;
    for (const opening of roomOpenings(room)) {
      if (isBayOpening(opening)) total += bayFloorAreaM2(opening);
    }
  }
  return clean(total);
}

/**
 * Bay and bow floor outside the drawing's overall rectangle, m², split into
 * the ground floor and the floors above. The build-to-roof engine prices a
 * floor as one L × W rectangle; a bay that stands inside it (into a recess) is
 * already in that rectangle and must not be added a second time.
 */
export function bayAreaBeyondExtent(document: PresetDocument): {
  groundM2: number;
  upperM2: number;
} {
  const extent = roomsExtent(document.rooms);
  if (!extent) return { groundM2: 0, upperM2: 0 };
  let groundM2 = 0;
  let upperM2 = 0;
  for (const room of document.rooms) {
    if (isOpenSpace(room.spaceType)) continue;
    for (const opening of roomOpenings(room)) {
      if (!isBayOpening(opening)) continue;
      const outside = bayAreaOutsideM2(room, opening, extent);
      if (floorOf(room) === 0) groundM2 += outside;
      else upperM2 += outside;
    }
  }
  return { groundM2: clean(groundM2), upperM2: clean(upperM2) };
}

/** The measure of a set of rooms that all sit on one floor. */
function measureRooms(rooms: PresetRoom[]): PresetMeasures {
  const outline = outlineOf(rooms);
  const extent = roomsExtent(rooms);
  const roomAreaM2 = clean(
    rooms.reduce((total, room) => total + roomArea(room), 0),
  );
  const circulationAreaM2 = clean(
    rooms
      .filter((room) => CIRCULATION.includes(room.spaceType))
      .reduce((total, room) => total + roomArea(room), 0),
  );
  const wallHeightM = rooms.length
    ? Math.max(...rooms.map((room) => room.ceilingM))
    : 0;
  // A bay or bow window is floor too: it stands out past the room's wall line,
  // so the outline of the rooms does not hold it.
  const bayAreaM2 = bayFloorAreaOf(rooms);
  return {
    floorAreaM2: clean(outline.areaM2 + bayAreaM2),
    roomAreaM2: clean(roomAreaM2 + bayAreaM2),
    externalWallM: outline.perimeterM,
    internalWallM: internalWallRun(rooms),
    rooms: rooms.length,
    widthM: extent ? clean(extent.maxX - extent.minX) : 0,
    depthM: extent ? clean(extent.maxY - extent.minY) : 0,
    circulationAreaM2,
    externalWallAreaM2: clean(outline.perimeterM * wallHeightM),
    internalWallAreaM2: clean(internalWallRun(rooms) * wallHeightM),
    grossWallAreaM2: clean(
      (outline.perimeterM + internalWallRun(rooms)) * wallHeightM,
    ),
    bayAreaM2,
  };
}

/** Everything wrong with one floor's rooms. */
function validateRooms(rooms: PresetRoom[], where: string): PresetIssue[] {
  const issues: PresetIssue[] = [];

  if (rooms.length === 0) {
    return issues;
  }

  for (let i = 0; i < rooms.length; i += 1) {
    const room = rooms[i];
    const minSide = minSideForRoom(room);
    if (
      room.w < minSide - GRID_TOLERANCE_M ||
      room.h < minSide - GRID_TOLERANCE_M
    ) {
      issues.push({
        level: "error",
        code: "too-small",
        message: `${where}${room.name} is ${room.w.toFixed(2)} × ${room.h.toFixed(2)} m. No side may be under ${minSide} m, because nothing smaller can be built or measured.`,
        roomIds: [room.id],
      });
    }
    if (room.w > PLAN_EDIT_MAX_ROOM_M || room.h > PLAN_EDIT_MAX_ROOM_M) {
      issues.push({
        level: "error",
        code: "too-large",
        message: `${where}${room.name} has a side over ${PLAN_EDIT_MAX_ROOM_M} m. Split it or bring it back inside the limit.`,
        roomIds: [room.id],
      });
    }
    if (
      !Number.isFinite(room.ceilingM) ||
      room.ceilingM < PRESET_MIN_CEILING_M ||
      room.ceilingM > PRESET_MAX_CEILING_M
    ) {
      issues.push({
        level: "error",
        code: "ceiling-out-of-range",
        message: `${where}${room.name} has a ${room.ceilingM} m ceiling. Plaster, paint and wall areas are measured from it, so it must be between ${PRESET_MIN_CEILING_M} and ${PRESET_MAX_CEILING_M} m.`,
        roomIds: [room.id],
      });
    }
    const bounds = roomBounds(room);
    if (bounds.x < -1e-6 || bounds.y < -1e-6) {
      issues.push({
        level: "error",
        code: "outside-origin",
        message: `${where}${room.name} starts outside the plan's origin.`,
        roomIds: [room.id],
      });
    }
    for (let j = i + 1; j < rooms.length; j += 1) {
      if (roomsOverlap(room, rooms[j])) {
        const nested = roomNestedPair(room, rooms[j]);
        if (nested) {
          issues.push({
            level: "warning",
            code: "nested-room",
            message: `${where}${nested.inner.name} sits inside ${nested.outer.name}. Shared merged walls are counted once; floor area follows the outer footprint.`,
            roomIds: [nested.outer.id, nested.inner.id],
          });
          const innerDoors = openingCounts(nested.inner).doors;
          const hasPlacedDoor = (nested.inner.openings ?? []).some(
            (opening) => opening.category !== "window",
          );
          if (innerDoors <= 0 && !hasPlacedDoor) {
            issues.push({
              level: "warning",
              code: "nested-no-door",
              message: `${where}${nested.inner.name} sits inside ${nested.outer.name} with no door or opening recorded. Add a door if the space should be reachable.`,
              roomIds: [nested.outer.id, nested.inner.id],
            });
          }
        } else {
          issues.push({
            level: "error",
            code: "overlap",
            message: `${where}${room.name} and ${rooms[j].name} overlap. Two rooms cannot share floor area, or the area is counted twice.`,
            roomIds: [room.id, rooms[j].id],
          });
        }
      }
    }
  }

  const names = new Map<string, number>();
  rooms.forEach((room) => {
    const key = room.name.trim().toLowerCase();
    names.set(key, (names.get(key) ?? 0) + 1);
  });
  names.forEach((count, name) => {
    if (count > 1) {
      issues.push({
        level: "warning",
        code: "duplicate-name",
        message: `${count} rooms are called "${name}". Rename all but one, so the schedules read clearly.`,
      });
    }
  });

  if (!rooms.some((room) => CIRCULATION.includes(room.spaceType))) {
    issues.push({
      level: "warning",
      code: "no-circulation",
      message:
        "No corridor or stair. Every other room then has to open off another room, which is how a plan becomes a maze.",
    });
  }

  // Detached rooms: a room whose edges touch no other room and no boundary of
  // the union is a separate building, not part of this plan.
  const outline = outlineOf(rooms);
  rooms.forEach((room) => {
    const touchesAnother = rooms.some((other) => {
      if (other.id === room.id) return false;
      const meetsVertically =
        (Math.abs(other.x + other.w - room.x) < 0.001 ||
          Math.abs(room.x + room.w - other.x) < 0.001) &&
        overlaps1D(room.y, room.y + room.h, other.y, other.y + other.h) > 0.001;
      const meetsHorizontally =
        (Math.abs(other.y + other.h - room.y) < 0.001 ||
          Math.abs(room.y + room.h - other.y) < 0.001) &&
        overlaps1D(room.x, room.x + room.w, other.x, other.x + other.w) > 0.001;
      return meetsVertically || meetsHorizontally;
    });
    if (!touchesAnother && outline.outer.length > 0 && rooms.length > 1) {
      issues.push({
        level: "warning",
        code: "detached-room",
        message: `${where}${room.name} touches no other room. Drag it against the plan, or remove it.`,
        roomIds: [room.id],
      });
    }
  });

  return issues;
}

/**
 * Everything wrong with the drawing, worst first: each floor's rooms, the
 * floors that were claimed but not drawn, and the openings that do not fit the
 * wall they are on.
 */
export function validatePreset(document: PresetDocument): PresetIssue[] {
  const issues: PresetIssue[] = [];

  if (document.rooms.length === 0) {
    if ((document.partitions?.length ?? 0) > 0) {
      return [
        {
          level: "warning",
          code: "no-rooms",
          message:
            "Standalone walls are drawn without rooms. They are measured and priced as wall runs.",
        },
      ];
    }
    return [
      {
        level: "error",
        code: "no-rooms",
        message: "The plan has no rooms yet. Add one to start drawing.",
      },
    ];
  }

  const floors = floorCount(document);
  for (let floor = 0; floor < floors; floor += 1) {
    const where = floors > 1 ? `Floor ${floor + 1}: ` : "";
    issues.push(...validateRooms(roomsOnFloor(document, floor), where));
  }

  // Floors the document claims and has not drawn are not priced, so say so
  // rather than letting a storey count imply rooms nobody drew.
  for (const floor of emptyFloors(document)) {
    issues.push({
      level: "warning",
      code: "empty-floor",
      message: `Floor ${floor + 1} has no rooms yet, so it is not priced. Draw it, or remove the floor.`,
    });
  }

  // A plan whose floors differ cannot be handed to the engines as one layout
  // repeated, which is what a storey count means to them.
  if (floors > 1) {
    const signatures = new Set(
      Array.from({ length: floors }, (_, floor) =>
        roomsOnFloor(document, floor)
          .map(
            (room) =>
              `${room.x},${room.y},${room.w},${room.h},${room.spaceType}`,
          )
          .sort()
          .join("|"),
      ),
    );
    if (signatures.size > 1) {
      issues.push({
        level: "warning",
        code: "floors-differ",
        message:
          "The floors are laid out differently. The calculators price the ground floor repeated on every storey, so a differing upper floor is drawn but not priced room by room.",
      });
    }
  }

  // A storey has to be reachable: a stair on every floor below the top, landing
  // on a stair drawn on the floor above.
  issues.push(...stairIssues(document));

  // Openings have to fit the wall they sit on, and cannot sit on top of each
  // other. Both are checked in millimetres, the shared model's unit.
  for (const room of document.rooms) {
    const placed = roomOpenings(room);
    for (const opening of placed) {
      const wallMm = wallLengthM(room, opening.wall) * 1000;
      if (opening.widthMm > wallMm) {
        issues.push({
          level: "error",
          code: "opening-too-wide",
          message: `${room.name}: a ${opening.widthMm} mm opening does not fit its ${opening.wall} wall, which is ${Math.round(wallMm)} mm.`,
          roomIds: [room.id],
        });
      }
      for (const styleIssue of openingStyleIssues(
        opening,
        wallMm,
        placed.filter((entry) => entry.wall === opening.wall),
      )) {
        issues.push({
          level:
            styleIssue.code === "opening-style-too-narrow"
              ? "error"
              : "warning",
          code: styleIssue.code,
          message: `${room.name}: ${styleIssue.message}`,
          roomIds: [room.id],
        });
      }
      const sillMm = opening.sillMm ?? 0;
      if (sillMm + opening.heightMm > room.ceilingM * 1000) {
        issues.push({
          level: "error",
          code: "opening-too-tall",
          message: `${room.name}: an opening ${opening.heightMm} mm tall on a ${sillMm} mm sill runs into a ${room.ceilingM} m ceiling.`,
          roomIds: [room.id],
        });
      }
    }
    for (const wall of PRESET_WALLS) {
      const onWall = placed
        .filter((opening) => opening.wall === wall)
        .sort((a, b) => a.offsetMm - b.offsetMm);
      for (let i = 1; i < onWall.length; i += 1) {
        const previous = onWall[i - 1];
        if (previous.offsetMm + previous.widthMm > onWall[i].offsetMm + 0.5) {
          issues.push({
            level: "error",
            code: "openings-overlap",
            message: `${room.name}: two openings overlap on the ${wall} wall.`,
            roomIds: [room.id],
          });
        }
      }
    }
  }

  // The land is part of the drawing now, so a plan that runs past its setbacks
  // is an error rather than a matter of taste: it is not buildable on the plot.
  const fit = plotFit(document);
  if (fit && !fit.fits) {
    const sides = (
      [
        ["left", fit.overhang.left],
        ["right", fit.overhang.right],
        ["top", fit.overhang.top],
        ["bottom", fit.overhang.bottom],
      ] as const
    )
      .filter(([, value]) => value > AREA_EPSILON)
      .map(([side, value]) =>
        side === "left" || side === "right"
          ? `${value.toFixed(2)} m wider than the side setbacks allow (${side} side)`
          : `${value.toFixed(2)} m deeper than the front and rear setbacks allow (${side === "top" ? "rear" : "front"})`,
      );
    issues.push({
      level: "error",
      code: "outside-plot",
      message: `The building is ${sides.join(" and ")}. Make it smaller, reduce a setback, or enlarge the plot.`,
    });
  } else if (plotOf(document) && !buildableArea(document)) {
    issues.push({
      level: "error",
      code: "plot-too-small",
      message:
        "The setbacks leave no buildable area on this plot. Reduce a setback or choose a larger plot.",
    });
  }

  return issues;
}

/** The area a polygon encloses, signed: positive clockwise in a y-down drawing. */
export function signedArea(points: Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

/** Split the boundary edges into closed cycles. */
function chainCycles(edges: Array<{ from: Point; to: Point }>): Point[][] {
  const key = (p: Point) => `${clean(p.x)}:${clean(p.y)}`;
  const outgoing = new Map<string, Array<{ from: Point; to: Point }>>();
  for (const edge of edges) {
    const list = outgoing.get(key(edge.from)) ?? [];
    list.push(edge);
    outgoing.set(key(edge.from), list);
  }
  const used = new Set<{ from: Point; to: Point }>();
  const cycles: Point[][] = [];

  for (const start of edges) {
    if (used.has(start)) continue;
    const cycle: Point[] = [start.from];
    let current = start;
    let guard = 0;
    while (guard < edges.length + 1) {
      guard += 1;
      used.add(current);
      cycle.push(current.to);
      if (key(current.to) === key(start.from)) break;
      const candidates = (outgoing.get(key(current.to)) ?? []).filter(
        (edge) => !used.has(edge),
      );
      if (candidates.length === 0) break;
      current = candidates[0];
    }
    if (cycle.length > 3) cycles.push(cycle);
  }
  return cycles;
}

/** The outer boundary as draggable segments, with the inner side worked out. */
export function segmentsOf(cycle: Point[]): OutlineSegment[] {
  const segments: OutlineSegment[] = [];
  for (let i = 0; i < cycle.length - 1; i += 1) {
    const from = cycle[i];
    const to = cycle[i + 1];
    const vertical = Math.abs(from.x - to.x) < 0.001;
    const horizontal = Math.abs(from.y - to.y) < 0.001;
    if (!vertical && !horizontal) continue;
    segments.push({
      index: segments.length,
      from,
      to,
      axis: vertical ? "vertical" : "horizontal",
      at: vertical ? clean(from.x) : clean(from.y),
      start: vertical ? Math.min(from.y, to.y) : Math.min(from.x, to.x),
      end: vertical ? Math.max(from.y, to.y) : Math.max(from.x, to.x),
      lengthM: clean(Math.abs(to.x - from.x) + Math.abs(to.y - from.y)),
    });
  }
  return segments;
}

/**
 * Move one edge of the plan's outline.
 *
 * The rooms whose own edge lies on that segment move with it, which is what
 * reshaping a preset means: the outer wall moves and the room behind it grows or
 * shrinks. Rooms are never allowed under the minimum, so a drag that would
 * collapse a room stops at the minimum instead of producing a drawing that
 * cannot be built.
 */
/**
 * Move one outer wall a set distance, as the bar over the board does: out
 * (the building grows) or in. A north or west wall on the plan's edge cannot
 * go past the origin, so to move it out the whole plan first steps the other
 * way by the same distance; the wall then has room, and nothing else moves
 * relative to anything else.
 */
export function nudgeOutlineSegment(
  document: PresetDocument,
  segment: OutlineSegment,
  deltaM: number,
  floor?: number,
): PresetDocument {
  if (Math.abs(deltaM) < 1e-9) return document;
  if (segment.at + deltaM >= -1e-9) {
    return moveOutlineSegment(document, segment, deltaM, floor);
  }
  const room = -deltaM;
  const shifted =
    segment.axis === "vertical"
      ? translatePlan(document, room, 0)
      : translatePlan(document, 0, room);
  const along =
    segment.axis === "vertical" ? { x: room, y: 0 } : { x: 0, y: room };
  const moved: OutlineSegment = {
    ...segment,
    at: segment.at + room,
    start: segment.start + (segment.axis === "vertical" ? along.y : along.x),
    end: segment.end + (segment.axis === "vertical" ? along.y : along.x),
    from: { x: segment.from.x + along.x, y: segment.from.y + along.y },
    to: { x: segment.to.x + along.x, y: segment.to.y + along.y },
  };
  const next = moveOutlineSegment(shifted, moved, deltaM, floor);
  return next === shifted ? document : next;
}

export function moveOutlineSegment(
  document: PresetDocument,
  segment: OutlineSegment,
  deltaM: number,
  /**
   * The floor the outline was drawn from. The board draws one floor; without
   * this, a room on another floor whose wall happened to sit on the same line
   * (every room of a floor added "as a copy") moved with it, unseen.
   */
  floor?: number,
): PresetDocument {
  if (Math.abs(deltaM) < 1e-9) return document;
  const rooms = document.rooms.map((room) => ({ ...room }));

  for (const room of rooms) {
    if (floor !== undefined && floorOf(room) !== floor) continue;
    if (segment.axis === "vertical") {
      const overlapsSpan =
        overlaps1D(room.y, room.y + room.h, segment.start, segment.end) > 0.001;
      if (!overlapsSpan) continue;
      const onRight = Math.abs(room.x + room.w - segment.at) < 0.001;
      const onLeft = Math.abs(room.x - segment.at) < 0.001;
      if (onRight) {
        room.w = snapToGrid(
          Math.min(
            PLAN_EDIT_MAX_ROOM_M,
            Math.max(minSideForRoom(room), room.w + deltaM),
          ),
        );
      } else if (onLeft) {
        const nextX = snapToGrid(Math.max(0, room.x + deltaM));
        const nextW = snapToGrid(room.x + room.w - nextX);
        if (
          nextW >= minSideForRoom(room) &&
          nextW <= PLAN_EDIT_MAX_ROOM_M + 1e-9
        ) {
          room.x = nextX;
          room.w = nextW;
        }
      }
    } else {
      const overlapsSpan =
        overlaps1D(room.x, room.x + room.w, segment.start, segment.end) > 0.001;
      if (!overlapsSpan) continue;
      const onBottom = Math.abs(room.y + room.h - segment.at) < 0.001;
      const onTop = Math.abs(room.y - segment.at) < 0.001;
      if (onBottom) {
        room.h = snapToGrid(
          Math.min(
            PLAN_EDIT_MAX_ROOM_M,
            Math.max(minSideForRoom(room), room.h + deltaM),
          ),
        );
      } else if (onTop) {
        const nextY = snapToGrid(Math.max(0, room.y + deltaM));
        const nextH = snapToGrid(room.y + room.h - nextY);
        if (
          nextH >= minSideForRoom(room) &&
          nextH <= PLAN_EDIT_MAX_ROOM_M + 1e-9
        ) {
          room.y = nextY;
          room.h = nextH;
        }
      }
    }
  }

  return { ...document, rooms: rooms.map(fitOpeningsToRoom) };
}

/**
 * Keep a room's placed openings on its walls after the room changes size.
 *
 * An opening is placed by its offset along a wall. Shrinking the wall used to
 * leave the offset where it was, so a window was drawn hanging in the garden and
 * the checks blamed the window rather than the resize. The offset is pulled back
 * so the opening ends at the wall's end; an opening wider than the whole wall
 * starts at its corner and the checks list it as too wide.
 */
export function fitOpeningsToRoom(room: PresetRoom): PresetRoom {
  if (!room.openings || room.openings.length === 0) return room;
  let changed = false;
  const openings = room.openings.map((opening) => {
    const wallMm = Math.round(wallLengthM(room, opening.wall) * 1000);
    const offsetMm = Math.round(
      Math.min(
        Math.max(0, opening.offsetMm),
        Math.max(0, wallMm - opening.widthMm),
      ),
    );
    if (offsetMm === opening.offsetMm) return opening;
    changed = true;
    return { ...opening, offsetMm };
  });
  return changed ? { ...room, openings } : room;
}

/** Move or resize a room, snapped to the grid. */
export function setRoomRect(
  document: PresetDocument,
  roomId: string,
  rect: Partial<Pick<PresetRoom, "x" | "y" | "w" | "h">>,
  grid: number = PRESET_GRID_M,
  /**
   * Let the position go past the origin. Only a live drag asks for this; the
   * plan is brought back with shiftToOrigin when the drag ends.
   */
  freeOrigin = false,
): PresetDocument {
  const place = freeOrigin ? snapSigned : snapToGrid;
  return {
    ...document,
    rooms: document.rooms.map((room) => {
      if (room.id !== roomId) return room;
      const next = { ...room };
      // A side is held to this room's own floor (1 m for a corridor or WC,
      // 1.5 m for a habitable room) and to the single-room maximum. Holding
      // every room to 1.5 m turned a 1.2 m corridor into 1.5 m the moment it
      // was touched.
      const side = (value: number) =>
        snapToGrid(
          Math.min(PLAN_EDIT_MAX_ROOM_M, Math.max(minSideForRoom(room), value)),
          grid,
        );
      if (hasCustomPolygon(room)) {
        const dx = rect.x !== undefined ? place(rect.x, grid) - room.x : 0;
        const dy = rect.y !== undefined ? place(rect.y, grid) - room.y : 0;
        const shifted = translateRoomWithPolygon(room, dx, dy);
        next.x = shifted.x;
        next.y = shifted.y;
        next.polygon = shifted.polygon;
        if (shifted.polygon) {
          const bounds = polygonBounds(shifted.polygon);
          next.w = bounds.w;
          next.h = bounds.h;
        }
        return fitOpeningsToRoom(next);
      }
      if (rect.x !== undefined) next.x = place(rect.x, grid);
      if (rect.y !== undefined) next.y = place(rect.y, grid);
      if (rect.w !== undefined) next.w = side(rect.w);
      if (rect.h !== undefined) next.h = side(rect.h);
      return fitOpeningsToRoom(next);
    }),
  };
}

let roomSequence = 0;
export function nextRoomId(prefix = "room"): string {
  roomSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${roomSequence}`;
}

export function addRoom(
  document: PresetDocument,
  room: Partial<PresetRoom> = {},
): PresetDocument {
  const outline = outlineOf(document.rooms);
  const width = snapToGrid(room.w ?? 3.6);
  const height = snapToGrid(room.h ?? 3.0);
  // A new room lands to the right of the drawing, at the top, so it never
  // lands on top of an existing room and never hides one.
  const x = snapToGrid(
    room.x ??
      (outline.outer.length
        ? outline.outer.reduce((max, p) => Math.max(max, p.x), 0)
        : 0),
  );
  const y = snapToGrid(room.y ?? 0);
  const created: PresetRoom = {
    id: room.id ?? nextRoomId(),
    name: room.name ?? `Room ${document.rooms.length + 1}`,
    spaceType: room.spaceType ?? "other",
    x,
    y,
    w: width,
    h: height,
    ceilingM: room.ceilingM ?? 3,
    doors: room.doors ?? 1,
    windows: room.windows ?? 1,
    floor: Math.max(0, Math.trunc(room.floor ?? 0)),
    openings: room.openings,
  };
  return { ...document, rooms: [...document.rooms, created] };
}

export function removeRoom(
  document: PresetDocument,
  roomId: string,
): PresetDocument {
  return {
    ...document,
    rooms: document.rooms.filter((room) => room.id !== roomId),
  };
}

/** Turn one room to an absolute angle, snapped to whole degrees. */
export function setRoomRotation(
  document: PresetDocument,
  roomId: string,
  degrees: number,
): PresetDocument {
  return {
    ...document,
    rooms: document.rooms.map((room) =>
      room.id === roomId
        ? rotateRoomWithPolygon(room, roomRotationDeg({ rotationDeg: degrees }))
        : room,
    ),
  };
}

/** Turn one room by a step, the way a rotate handle or an arrow key does. */
export function rotateRoomBy(
  document: PresetDocument,
  roomId: string,
  degrees: number,
): PresetDocument {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return document;
  return setRoomRotation(document, roomId, roomRotationDeg(room) + degrees);
}

export function updateRoom(
  document: PresetDocument,
  roomId: string,
  patch: Partial<Omit<PresetRoom, "id">>,
): PresetDocument {
  return {
    ...document,
    rooms: document.rooms.map((room) =>
      room.id === roomId ? { ...room, ...patch } : room,
    ),
  };
}

/** A fresh, empty preset. */
/**
 * Put the doors and windows a room counts onto its walls.
 *
 * A published plan, and every preset saved before the board placed openings,
 * carries counts rather than positions: two doors, three windows. The
 * estimators only ever needed the counts, so the drawing could get away with
 * them, but a 3D view cannot: a wall with a count and no position is a solid
 * wall, and the model then disagrees with the schedule it was built from.
 *
 * So the counts are placed once, with the market's own opening sizes and the
 * first gap on a wall that fits them, which is what the studio already does
 * when a visitor adds a door by hand. Placement is deterministic and idempotent:
 * a room that already has openings is left exactly as it is, so opening a plan
 * twice cannot double its doors.
 */
export function placeCountedOpenings(
  document: PresetDocument,
  marketCode?: string | null,
  /**
   * Only these rooms are considered. An import uses it to seed the rooms that
   * arrived with counts alone, and to leave alone a room whose saved openings
   * were rejected: the file had positions and they were wrong, so guessing new
   * ones would hide the damage instead of dropping it.
   */
  onlyRoomIds?: ReadonlySet<string>,
): PresetDocument {
  const defaults = openingDefaultsForMarket(
    marketCode ?? document.marketCode ?? null,
  );
  let changed = false;
  const rooms = document.rooms.map((room) => {
    if (onlyRoomIds && !onlyRoomIds.has(room.id)) return room;
    if (roomOpenings(room).length > 0) return room;
    const counted =
      Math.max(0, Math.round(room.doors ?? 0)) +
      Math.max(0, Math.round(room.windows ?? 0));
    if (counted === 0) return room;
    const openings = seedFromCounts(room, defaults);
    if (openings.length === 0) return room;
    changed = true;
    const counts = openingCounts({ ...room, openings });
    return { ...room, openings, doors: counts.doors, windows: counts.windows };
  });
  return changed ? { ...document, rooms } : document;
}

export function emptyPreset(
  name = "Untitled plan",
  marketCode?: string,
): PresetDocument {
  return {
    id: `preset-${Date.now().toString(36)}`,
    name,
    description: "",
    typeKey: null,
    marketCode,
    storeys: 1,
    rooms: [],
  };
}

// =========================================================
// Floors
//
// A plan is drawn floor by floor. Each room carries the floor it belongs to, so
// a duplex is two room sets rather than one set multiplied, and every figure is
// measured per floor and then added. A floor with no rooms is not priced: the
// page says so instead of quietly charging for a storey nobody drew.
// =========================================================

/** The floor a room belongs to. Absent means the ground floor. */
export function floorOf(room: PresetRoom): number {
  return Math.max(0, Math.trunc(room.floor ?? 0));
}

/** The rooms drawn on one floor. */
export function roomsOnFloor(
  document: PresetDocument,
  floor: number,
): PresetRoom[] {
  return document.rooms.filter((room) => floorOf(room) === floor);
}

/**
 * How many floors the drawing actually contains: the highest floor with a room
 * on it, plus one. This is what gets priced, so an empty upper floor cannot
 * inflate a total.
 */
export function floorCount(document: PresetDocument): number {
  return Math.max(1, ...document.rooms.map((room) => floorOf(room) + 1));
}

/** Floors the document claims but has not drawn. */
export function emptyFloors(document: PresetDocument): number[] {
  const claimed = Math.max(1, Math.trunc(document.storeys ?? 1));
  const drawn = floorCount(document);
  const empty: number[] = [];
  for (let floor = 0; floor < claimed; floor += 1) {
    if (floor >= drawn || roomsOnFloor(document, floor).length === 0) {
      empty.push(floor);
    }
  }
  return empty;
}

/** Copy one floor's rooms onto another, with fresh ids. */
export function copyFloor(
  document: PresetDocument,
  from: number,
  to: number,
): PresetDocument {
  const source = roomsOnFloor(document, from);
  if (source.length === 0) return document;
  const copies = source.map((room) => ({
    ...room,
    id: nextRoomId(),
    floor: to,
    openings: room.openings?.map((opening) => ({
      ...opening,
      id: nextRoomId("opening"),
    })),
  }));
  // The floor's hand-drawn walls come with it, with fresh ids, and replace
  // whatever walls the target floor had, exactly as its rooms do.
  const existing = document.partitions ?? [];
  const sourceWalls = partitionsOnFloor(document, from);
  let partitions: PresetWall[] | undefined;
  if (existing.length > 0) {
    const kept = existing.filter((wall) => partitionFloorOf(wall) !== to);
    const taken = new Set(kept.map((wall) => wall.id));
    let n = 1;
    const freshId = () => {
      while (taken.has(`wall-${n}`)) n += 1;
      const id = `wall-${n}`;
      taken.add(id);
      return id;
    };
    partitions = [
      ...kept,
      ...sourceWalls.map((wall) => ({
        ...wall,
        id: freshId(),
        floor: to,
        openings: wall.openings?.map((opening) => ({
          ...opening,
          id: nextRoomId("opening"),
        })),
      })),
    ];
  }
  return {
    ...document,
    rooms: [
      ...document.rooms.filter((room) => floorOf(room) !== to),
      ...copies,
    ],
    ...(partitions ? { partitions } : {}),
    storeys: Math.max(document.storeys ?? 1, to + 1),
  };
}

/**
 * Add a floor above the highest one drawn. It starts as a copy of that floor,
 * because a second storey is usually the first with a stair through it; the
 * draughtsman then edits it rather than starting from an empty grid.
 */
export function addFloor(document: PresetDocument): PresetDocument {
  const top = floorCount(document) - 1;
  return copyFloor(document, top, top + 1);
}

/** Remove a floor and drop the floors above it down one. */
export function removeFloor(
  document: PresetDocument,
  floor: number,
): PresetDocument {
  if (floorCount(document) <= 1) return document;
  const rooms = document.rooms
    .filter((room) => floorOf(room) !== floor)
    .map((room) =>
      floorOf(room) > floor ? { ...room, floor: floorOf(room) - 1 } : room,
    );
  const furniture = document.furniture
    ?.filter((item) => (item.floor ?? 0) !== floor)
    .map((item) =>
      (item.floor ?? 0) > floor
        ? { ...item, floor: (item.floor ?? 0) - 1 }
        : item,
    );
  const partitions = document.partitions
    ?.filter((wall) => partitionFloorOf(wall) !== floor)
    .map((wall) =>
      partitionFloorOf(wall) > floor
        ? { ...wall, floor: partitionFloorOf(wall) - 1 }
        : wall,
    );
  return {
    ...document,
    rooms,
    ...(furniture ? { furniture } : {}),
    ...(partitions ? { partitions } : {}),
    storeys: Math.max(
      1,
      Math.min(document.storeys ?? 1, floorCount({ ...document, rooms })),
    ),
  };
}

/** Move a room to another floor, or start a new floor with it. */
export function setRoomFloor(
  document: PresetDocument,
  roomId: string,
  floor: number,
): PresetDocument {
  const target = Math.max(0, Math.trunc(floor));
  return {
    ...document,
    rooms: document.rooms.map((room) =>
      room.id === roomId ? { ...room, floor: target } : room,
    ),
    storeys: Math.max(document.storeys ?? 1, target + 1),
  };
}

/**
 * Materialise the floors a legacy document claimed with a storey count. Presets
 * saved before floors existed said "2 storeys" and drew one plan, which every
 * engine multiplied. Copying that plan onto the missing floors keeps the priced
 * area the same while giving the draughtsman real floors to edit.
 */
export function materialiseFloors(document: PresetDocument): PresetDocument {
  let next = document;
  const claimed = Math.max(1, Math.trunc(document.storeys ?? 1));
  for (let floor = 1; floor < claimed; floor += 1) {
    if (roomsOnFloor(next, floor).length === 0) {
      next = copyFloor(next, floor - 1, floor);
    }
  }
  return next;
}

// =========================================================
// Staircases
//
// A storey nobody can reach is not a storey. A stair is drawn as a room of use
// "staircase" on the floor it rises from, with the same footprint on the floor
// it arrives at, so the two plans line up the way a builder sets them out. The
// flight itself is sized from the floor-to-floor height using the common
// domestic limits (riser at most 175 mm, going at least 250 mm); these are
// planning figures, not a check against any one country's regulations.
// =========================================================

/** Largest riser the flight is sized to, mm. */
export const STAIR_MAX_RISER_MM = 175;
/** Going (tread depth) the flight is sized to, mm. */
export const STAIR_GOING_MM = 250;
/** Clear width of one flight, metres. */
export const STAIR_FLIGHT_WIDTH_M = 1;
/** Depth of a quarter or half landing, metres. */
export const STAIR_LANDING_M = 1;
/** Floor build-up added to a ceiling height to give floor-to-floor, metres. */
export const STAIR_SLAB_M = 0.15;

export interface StairFlight {
  /** Floor-to-floor height the flight climbs, mm. */
  riseMm: number;
  risers: number;
  riserMm: number;
  treads: number;
  goingMm: number;
  /** Plan length of one straight flight with no landing, metres. */
  straightRunM: number;
  /** A dog-leg (two flights and a half landing) footprint, metres. */
  dogLeg: { w: number; h: number };
}

/** Size a flight for a floor-to-floor height in metres. */
export function stairFlight(floorToFloorM: number): StairFlight {
  const riseMm = Math.round(Math.max(1, floorToFloorM) * 1000);
  const risers = Math.ceil(riseMm / STAIR_MAX_RISER_MM);
  const riserMm = Math.round((riseMm / risers) * 10) / 10;
  const treads = risers - 1;
  const straightRunM = clean((treads * STAIR_GOING_MM) / 1000);
  // Two flights side by side with a half landing at the far end. The longer
  // flight carries the odd tread.
  const longFlightTreads = Math.ceil(treads / 2);
  const depth = snapUp(
    (longFlightTreads * STAIR_GOING_MM) / 1000 + STAIR_LANDING_M,
  );
  const width = snapUp(STAIR_FLIGHT_WIDTH_M * 2 + 0.1);
  return {
    riseMm,
    risers,
    riserMm,
    treads,
    goingMm: STAIR_GOING_MM,
    straightRunM,
    dogLeg: { w: width, h: depth },
  };
}

/** Round up to the drafting grid, so a stair is never drawn short. */
function snapUp(value: number): number {
  return clean(Math.ceil(value / PRESET_GRID_M - 1e-9) * PRESET_GRID_M);
}

/** The flight a stair rising from this floor needs. */
export function stairFlightFrom(
  document: PresetDocument,
  floor: number,
): StairFlight {
  const below = roomsOnFloor(document, floor);
  const ceiling = below.length
    ? Math.max(...below.map((room) => room.ceilingM))
    : 3;
  return stairFlight(ceiling + STAIR_SLAB_M);
}

export function isStair(room: PresetRoom): boolean {
  return room.spaceType === "staircase";
}

/**
 * Add a staircase rising from `floor`. A floor above is created when there is
 * none, because a stair to nowhere is not a stair. The same footprint is drawn
 * on the floor above so the two plans agree on where the stairwell is.
 * Returns the document and the id of the stair on `floor`.
 */
export function addStaircase(
  document: PresetDocument,
  floor: number,
  at?: { x: number; y: number },
): { document: PresetDocument; stairId: string } {
  const from = Math.max(0, Math.trunc(floor));
  const flight = stairFlightFrom(document, from);
  const onFloor = roomsOnFloor(document, from);
  // Beside the rooms of the two floors it joins, so it lands clear of both.
  const neighbours = [...onFloor, ...roomsOnFloor(document, from + 1)];
  const x =
    at?.x ??
    (neighbours.length
      ? Math.max(...neighbours.map((room) => room.x + room.w))
      : 0);
  const y = at?.y ?? 0;
  const stairId = nextRoomId("stair");
  const base = {
    spaceType: "staircase" as SpaceType,
    x: snapToGrid(x),
    y: snapToGrid(y),
    w: flight.dogLeg.w,
    h: flight.dogLeg.h,
    doors: 0,
    windows: 0,
  };
  let next = addRoom(document, {
    ...base,
    id: stairId,
    name: "Staircase",
    floor: from,
    ceilingM: onFloor[0]?.ceilingM ?? 3,
  });
  const above = roomsOnFloor(next, from + 1);
  const aligned = above.some(
    (room) => isStair(room) && rectsOverlap(room, base),
  );
  if (!aligned) {
    next = addRoom(next, {
      ...base,
      name: "Staircase",
      floor: from + 1,
      ceilingM: above[0]?.ceilingM ?? onFloor[0]?.ceilingM ?? 3,
    });
  }
  return {
    document: {
      ...next,
      storeys: Math.max(next.storeys ?? 1, from + 2),
    },
    stairId,
  };
}

/**
 * Put the stairwell on the floor above in the same place as this stair: the
 * nearest staircase drawn there is moved and resized to match, or one is added
 * when there is none. Used after a stair is moved, so the two plans stay in line.
 */
export function alignStairAbove(
  document: PresetDocument,
  stairId: string,
): PresetDocument {
  const stair = document.rooms.find((room) => room.id === stairId);
  if (!stair || !isStair(stair)) return document;
  const above = floorOf(stair) + 1;
  const candidates = roomsOnFloor(document, above).filter(isStair);
  const rect = { x: stair.x, y: stair.y, w: stair.w, h: stair.h };
  if (candidates.length === 0) {
    return {
      ...addRoom(document, {
        ...rect,
        name: stair.name || "Staircase",
        spaceType: "staircase",
        floor: above,
        ceilingM: roomsOnFloor(document, above)[0]?.ceilingM ?? stair.ceilingM,
        doors: 0,
        windows: 0,
      }),
      storeys: Math.max(document.storeys ?? 1, above + 1),
    };
  }
  const distance = (room: PresetRoom) =>
    Math.hypot(room.x - stair.x, room.y - stair.y);
  const target = [...candidates].sort((a, b) => distance(a) - distance(b))[0];
  return {
    ...document,
    rooms: document.rooms.map((room) =>
      room.id === target.id ? fitOpeningsToRoom({ ...room, ...rect }) : room,
    ),
  };
}

function rectsOverlap(
  a: Pick<PresetRoom, "x" | "y" | "w" | "h">,
  b: Pick<PresetRoom, "x" | "y" | "w" | "h">,
): boolean {
  const tol = 1e-6;
  return (
    a.x < b.x + b.w - tol &&
    b.x < a.x + a.w - tol &&
    a.y < b.y + b.h - tol &&
    b.y < a.y + a.h - tol
  );
}

/**
 * Share of the smaller stairwell that two stairs on adjacent floors must have
 * in common to count as the same shaft. Any sliver of overlap used to pass, so a
 * stair two metres off its landing read as aligned (audit 2026-12-15, item 17).
 */
export const STAIR_ALIGN_SHARE = 0.8;

export function stairsAligned(
  a: Pick<PresetRoom, "x" | "y" | "w" | "h">,
  b: Pick<PresetRoom, "x" | "y" | "w" | "h">,
): boolean {
  if (!rectsOverlap(a, b)) return false;
  const shared =
    Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) *
    Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
  const smaller = Math.min(a.w * a.h, b.w * b.h);
  return smaller > 0 && shared + 1e-6 >= smaller * STAIR_ALIGN_SHARE;
}

/**
 * Stair checks for a plan of more than one floor: every floor below the top
 * needs a stair, and each stair has to land on a stair drawn on the floor
 * above. Warnings, not errors, so a draughtsman can draw floors in any order.
 */
export function stairIssues(document: PresetDocument): PresetIssue[] {
  const floors = floorCount(document);
  if (floors < 2) return [];
  const issues: PresetIssue[] = [];
  for (let floor = 0; floor < floors - 1; floor += 1) {
    const stairs = roomsOnFloor(document, floor).filter(isStair);
    if (stairs.length === 0) {
      issues.push({
        level: "warning",
        code: "no-stair",
        message: `Floor ${floor + 1} has no staircase, so floor ${floor + 2} cannot be reached. Use Add staircase.`,
      });
      continue;
    }
    const upper = roomsOnFloor(document, floor + 1).filter(isStair);
    for (const stair of stairs) {
      if (!upper.some((room) => stairsAligned(room, stair))) {
        issues.push({
          level: "warning",
          code: "stair-misaligned",
          message: `${stair.name.trim() || "The staircase"} on floor ${floor + 1} does not line up with a staircase on floor ${floor + 2}. Draw the stairwell in the same place on both floors.`,
          roomIds: [stair.id],
        });
      }
    }
    const flight = stairFlightFrom(document, floor);
    for (const stair of stairs) {
      const long = Math.max(stair.w, stair.h);
      const short = Math.min(stair.w, stair.h);
      const fitsStraight =
        long + GRID_TOLERANCE_M >= flight.straightRunM &&
        short + GRID_TOLERANCE_M >= STAIR_FLIGHT_WIDTH_M;
      const fitsDogLeg =
        long + GRID_TOLERANCE_M >= flight.dogLeg.h &&
        short + GRID_TOLERANCE_M >= flight.dogLeg.w;
      if (!fitsStraight && !fitsDogLeg) {
        issues.push({
          level: "warning",
          code: "stair-too-small",
          message: `${stair.name.trim() || "The staircase"} on floor ${floor + 1} is too small for its flight: ${flight.risers} risers of about ${Math.round(flight.riserMm)} mm need a straight run of ${flight.straightRunM.toFixed(2)} m by ${STAIR_FLIGHT_WIDTH_M.toFixed(2)} m, or a dog-leg of ${flight.dogLeg.w.toFixed(2)} × ${flight.dogLeg.h.toFixed(2)} m.`,
          roomIds: [stair.id],
        });
      }
    }
  }
  return issues;
}

// =========================================================
// Openings on a chosen wall
//
// An opening belongs to one wall of one room and carries the shared openings
// model's category and millimetre dimensions, so the schedule the calculators
// read and the marks on the drawing are the same objects. The count fields on a
// room are derived from these whenever any are placed.
// =========================================================

/** The openings placed on a room. */
export function roomOpenings(room: PresetRoom): PresetOpening[] {
  return room.openings ?? [];
}

/**
 * Door and window counts for the engines. Placed openings win; a room that has
 * none keeps the counts it was saved with, which is how presets from before
 * placement existed still price correctly.
 */
export function openingCounts(room: PresetRoom): {
  doors: number;
  windows: number;
} {
  const placed = roomOpenings(room);
  if (placed.length === 0) {
    return { doors: room.doors, windows: room.windows };
  }
  const doors = placed.filter(
    (opening) => opening.category !== "window",
  ).length;
  const windows = placed.filter(
    (opening) => opening.category === "window",
  ).length;
  return { doors, windows };
}

/** Re-derive a room's counts from its placed openings. */
function withDerivedCounts(room: PresetRoom): PresetRoom {
  if (!room.openings || room.openings.length === 0) return room;
  const counts = openingCounts(room);
  return { ...room, doors: counts.doors, windows: counts.windows };
}

export interface NewOpening {
  category: OpeningCategory;
  wall: OpeningWall;
  widthMm?: number;
  heightMm?: number;
  sillMm?: number;
  offsetMm?: number;
  label?: string;
  style?: OpeningStyle;
  panes?: number;
  /** Bay and bow windows: how far it stands out from the wall, mm. */
  projectionMm?: number;
}

export const DEFAULT_SILL_MM: Record<OpeningCategory, number> = {
  window: 900,
  internal_door: 0,
  entrance_door: 0,
};

/** The first offset on a wall where an opening of this width fits, or null. */
/** The widest gap left on a wall, in millimetres. */
function largestGap(
  openings: PresetOpening[],
  wall: OpeningWall,
  wallMm: number,
): number {
  const onWall = openings
    .filter((entry) => entry.wall === wall)
    .sort((a, b) => a.offsetMm - b.offsetMm);
  let widest = 0;
  let cursor = 0;
  for (const entry of onWall) {
    widest = Math.max(widest, entry.offsetMm - cursor);
    cursor = Math.max(cursor, entry.offsetMm + entry.widthMm);
  }
  return Math.max(widest, wallMm - cursor);
}

function firstGap(
  openings: PresetOpening[],
  wall: OpeningWall,
  widthMm: number,
  wallMm: number,
): number | null {
  const onWall = openings
    .filter((entry) => entry.wall === wall)
    .sort((a, b) => a.offsetMm - b.offsetMm);
  let cursor = 0;
  for (const entry of onWall) {
    if (entry.offsetMm - cursor >= widthMm) return cursor;
    cursor = Math.max(cursor, entry.offsetMm + entry.widthMm);
  }
  return cursor + widthMm <= wallMm ? cursor : null;
}

/**
 * Put a room's counted doors and windows onto its walls.
 *
 * A room saved with "2 doors, 3 windows" said how many, not where. The moment
 * the draughtsman places one opening, placement becomes the truth for that room,
 * so the counts are carried onto walls first rather than thrown away: doors on
 * the south wall, windows on the north, moving round the room when a wall runs
 * out of space. Nothing that was priced before placement disappears from the
 * schedule because of it.
 */
function seedFromCounts(
  room: PresetRoom,
  defaults: ReturnType<typeof openingDefaultsForMarket>,
  idFor: (index: number) => string = () => nextRoomId("opening"),
): PresetOpening[] {
  const seeded: PresetOpening[] = [];
  const walls: OpeningWall[] = ["north", "east", "south", "west"];
  const place = (category: OpeningCategory, preferred: OpeningWall) => {
    const size = defaults[category];
    let wall = preferred;
    let widthMm = size.widthMm;
    let offset = firstGap(
      seeded,
      wall,
      widthMm,
      wallLengthM(room, wall) * 1000,
    );
    if (offset === null) {
      for (const candidate of walls) {
        const gap = firstGap(
          seeded,
          candidate,
          widthMm,
          wallLengthM(room, candidate) * 1000,
        );
        if (gap !== null) {
          wall = candidate;
          offset = gap;
          break;
        }
      }
    }
    // A small room cannot take the market's standard size: an ensuite with a
    // 1.4 m wall cannot hold a 750 mm door and a 1200 mm window side by side.
    // The opening narrows to the space that is there, which is what a designer
    // does, rather than being stacked on top of the door.
    if (offset === null) {
      let best = { wall: preferred, gap: 0 };
      for (const candidate of walls) {
        const gap = largestGap(
          seeded,
          candidate,
          wallLengthM(room, candidate) * 1000,
        );
        if (gap > best.gap) best = { wall: candidate, gap };
      }
      const narrow = Math.min(widthMm, Math.floor(best.gap / 10) * 10);
      if (narrow >= 300) {
        const gap = firstGap(
          seeded,
          best.wall,
          narrow,
          wallLengthM(room, best.wall) * 1000,
        );
        if (gap !== null) {
          wall = best.wall;
          widthMm = narrow;
          offset = gap;
        }
      }
    }
    // Nothing on any wall can hold it: the room's walls are already full, so
    // the count is not drawn rather than drawn on top of something else.
    if (offset === null) return;
    seeded.push({
      id: idFor(seeded.length),
      category,
      label: OPENING_CATEGORY_LABELS[category],
      widthMm,
      heightMm: size.heightMm,
      sillMm: DEFAULT_SILL_MM[category],
      count: 1,
      wall,
      offsetMm: offset,
      room: room.name,
    });
  };
  for (let index = 0; index < Math.max(0, Math.round(room.doors)); index += 1) {
    place("internal_door", "south");
  }
  for (
    let index = 0;
    index < Math.max(0, Math.round(room.windows));
    index += 1
  ) {
    place("window", "north");
  }
  return seeded;
}

/**
 * Place an opening on a wall. The size defaults to the market's typical size for
 * that category; the offset defaults to the first position on the wall where it
 * fits beside what is already there, and is clamped so an opening never hangs
 * off the end of its wall.
 *
 * The first placement on a room carries that room's counted doors and windows
 * onto its walls, so placement replaces the counts without losing any.
 */
export function addOpening(
  document: PresetDocument,
  roomId: string,
  opening: NewOpening,
  marketCode?: string | null,
): PresetDocument {
  return placeOpening(document, roomId, opening, marketCode).document;
}

/** What placing an opening did, so the page can say so. */
export interface OpeningPlacement {
  document: PresetDocument;
  /** The opening as placed, or null when no wall of the room had room for it. */
  placed: PresetOpening | null;
  /** True when the chosen wall was full and it went on another wall. */
  movedWall: boolean;
  /** True when it was slid along its wall off something already there. */
  slid: boolean;
}

/** Whether a span overlaps any opening already on that wall. */
function overlapsOnWall(
  openings: PresetOpening[],
  wall: OpeningWall,
  offsetMm: number,
  widthMm: number,
): boolean {
  return openings.some(
    (entry) =>
      entry.wall === wall &&
      offsetMm < entry.offsetMm + entry.widthMm &&
      entry.offsetMm < offsetMm + widthMm,
  );
}

/**
 * Place an opening and report where it went.
 *
 * A wall that is already full used to take the new opening at 0 mm, on top of
 * whatever was there: the count went up but nothing new could be seen on the
 * drawing, so a window looked as if it had not been added. Now an opening with
 * no position goes in the first gap on its wall, then on the next wall round
 * the room with space; one asked for at a position that is taken slides to the
 * first gap on the same wall. When no wall can hold it the plan is unchanged
 * and `placed` is null.
 */
export function placeOpening(
  document: PresetDocument,
  roomId: string,
  opening: NewOpening,
  marketCode?: string | null,
): OpeningPlacement {
  const unchanged: OpeningPlacement = {
    document,
    placed: null,
    movedWall: false,
    slid: false,
  };
  const defaults = openingDefaultsForMarket(marketCode);
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return unchanged;
  const size = defaults[opening.category];
  const widthMm = Math.max(300, Math.round(opening.widthMm ?? size.widthMm));
  const heightMm = Math.max(300, Math.round(opening.heightMm ?? size.heightMm));
  const sillMm = Math.max(
    0,
    Math.round(opening.sillMm ?? DEFAULT_SILL_MM[opening.category]),
  );
  const base =
    roomOpenings(room).length > 0
      ? roomOpenings(room)
      : seedFromCounts(room, defaults);

  let wall = opening.wall;
  let movedWall = false;
  let slid = false;
  let offsetMm: number | null = null;
  const lengthOf = (side: OpeningWall) => wallLengthM(room, side) * 1000;
  if (opening.offsetMm !== undefined && opening.offsetMm !== null) {
    const wanted = Math.round(
      Math.min(
        Math.max(0, opening.offsetMm),
        Math.max(0, lengthOf(wall) - widthMm),
      ),
    );
    if (
      widthMm <= lengthOf(wall) &&
      !overlapsOnWall(base, wall, wanted, widthMm)
    ) {
      offsetMm = wanted;
    } else {
      offsetMm = firstGap(base, wall, widthMm, lengthOf(wall));
      slid = offsetMm !== null;
    }
  } else {
    offsetMm = firstGap(base, wall, widthMm, lengthOf(wall));
    if (offsetMm === null) {
      const order: OpeningWall[] = ["north", "east", "south", "west"];
      const start = order.indexOf(opening.wall);
      for (let step = 1; step < order.length; step += 1) {
        const candidate = order[(start + step) % order.length];
        const gap = firstGap(base, candidate, widthMm, lengthOf(candidate));
        if (gap !== null) {
          wall = candidate;
          offsetMm = gap;
          movedWall = true;
          break;
        }
      }
    }
  }
  if (offsetMm === null) return unchanged;

  const placed: PresetOpening = {
    id: nextRoomId("opening"),
    category: opening.category,
    label: opening.label ?? OPENING_CATEGORY_LABELS[opening.category],
    widthMm,
    heightMm,
    sillMm,
    count: 1,
    wall,
    offsetMm,
    room: room.name,
    ...(opening.style && styleFitsCategory(opening.style, opening.category)
      ? { style: opening.style }
      : {}),
    ...(Number.isFinite(opening.panes) && (opening.panes as number) >= 1
      ? { panes: Math.min(MAX_PANES, Math.round(opening.panes as number)) }
      : {}),
    ...(opening.category === "window" &&
    isProjectingStyle(opening.style) &&
    Number.isFinite(opening.projectionMm)
      ? { projectionMm: bayProjectionMm(opening) }
      : {}),
  };
  return {
    document: {
      ...document,
      rooms: document.rooms.map((entry) =>
        entry.id === roomId
          ? withDerivedCounts({
              ...entry,
              openings: [...base, placed],
            })
          : entry,
      ),
    },
    placed,
    movedWall,
    slid,
  };
}

/**
 * The doors and windows a room is priced on but that have not been placed:
 * where they will land when the first opening is placed (the same layout
 * `addOpening` carries them onto), with ids that stay the same from one
 * drawing to the next. Empty once anything is placed.
 *
 * The board used to draw only placed openings, so a new room said "1 door,
 * 1 window" and typing "Windows 3" changed the price but nothing on the
 * drawing: the windows looked as if they had not been added.
 */
export function countedOpenings(
  room: PresetRoom,
  marketCode?: string | null,
): PresetOpening[] {
  if (roomOpenings(room).length > 0) return [];
  const counted =
    Math.max(0, Math.round(room.doors ?? 0)) +
    Math.max(0, Math.round(room.windows ?? 0));
  if (counted === 0) return [];
  return seedFromCounts(
    room,
    openingDefaultsForMarket(marketCode),
    (index) => `counted-${room.id}-${index}`,
  );
}

/** What a drawing shows on a room's walls: placed openings, else the counted ones. */
export function drawnOpenings(
  room: PresetRoom,
  marketCode?: string | null,
): PresetOpening[] {
  const placed = roomOpenings(room);
  return placed.length > 0 ? placed : countedOpenings(room, marketCode);
}

/**
 * Promote a room's counted (not yet placed) openings onto its walls so they can
 * be clicked, dragged, resized, restyled or deleted like any placed opening.
 * Preserves the exact positions drawn by `countedOpenings`, and returns the
 * promoted opening that matches `countedOpeningId` (or the first opening when
 * no id is specified). Idempotent once openings are already placed.
 */
export function promoteCountedOpening(
  document: PresetDocument,
  roomId: string,
  countedOpeningId?: string | null,
  marketCode?: string | null,
): {
  document: PresetDocument;
  opening: PresetOpening | null;
  promoted: boolean;
} {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return { document, opening: null, promoted: false };
  const existing = roomOpenings(room);
  if (existing.length > 0) {
    const match = countedOpeningId
      ? (existing.find((entry) => entry.id === countedOpeningId) ?? null)
      : (existing[0] ?? null);
    return { document, opening: match, promoted: false };
  }
  const counted =
    Math.max(0, Math.round(room.doors ?? 0)) +
    Math.max(0, Math.round(room.windows ?? 0));
  if (counted === 0) return { document, opening: null, promoted: false };
  const defaults = openingDefaultsForMarket(
    marketCode ?? document.marketCode ?? null,
  );
  const seeded = seedFromCounts(room, defaults);
  if (seeded.length === 0) return { document, opening: null, promoted: false };
  const prefix = `counted-${room.id}-`;
  let targetIndex = 0;
  if (countedOpeningId && countedOpeningId.startsWith(prefix)) {
    const parsed = Number.parseInt(countedOpeningId.slice(prefix.length), 10);
    if (Number.isInteger(parsed) && parsed >= 0 && parsed < seeded.length) {
      targetIndex = parsed;
    }
  }
  const nextDoc: PresetDocument = {
    ...document,
    rooms: document.rooms.map((entry) =>
      entry.id === roomId
        ? withDerivedCounts({ ...entry, openings: seeded })
        : entry,
    ),
  };
  return {
    document: nextDoc,
    opening: seeded[targetIndex] ?? seeded[0] ?? null,
    promoted: true,
  };
}

/** Move, resize or retype a placed opening. */
export function updateOpening(
  document: PresetDocument,
  roomId: string,
  openingId: string,
  patch: Partial<Omit<PresetOpening, "id">>,
): PresetDocument {
  let docChanged = false;
  const rooms = document.rooms.map((room) => {
    if (room.id !== roomId) return room;
    let roomChanged = false;
    const next = roomOpenings(room).map((opening) => {
      if (opening.id !== openingId) return opening;
      const merged: PresetOpening = { ...opening, ...patch };
      // A style belongs to its category: a door turned into a window stops
      // being a pocket door rather than carrying a style windows do not have.
      if (merged.style && !styleFitsCategory(merged.style, merged.category)) {
        delete merged.style;
        delete merged.panes;
      }
      if (merged.category !== "window" || !isProjectingStyle(merged.style)) {
        delete merged.projectionMm;
      } else if (merged.projectionMm !== undefined) {
        merged.projectionMm = bayProjectionMm(merged);
      }
      if (merged.panes !== undefined) {
        if (!Number.isFinite(merged.panes) || merged.panes < 1) {
          delete merged.panes;
        } else {
          merged.panes = Math.min(MAX_PANES, Math.round(merged.panes));
        }
      }
      const wallMm = wallLengthM(room, merged.wall) * 1000;
      merged.widthMm = Math.max(300, Math.round(merged.widthMm));
      merged.heightMm = Math.max(300, Math.round(merged.heightMm));
      merged.sillMm = Math.max(0, Math.round(merged.sillMm ?? 0));
      merged.offsetMm = Math.round(
        Math.min(
          Math.max(0, merged.offsetMm),
          Math.max(0, wallMm - merged.widthMm),
        ),
      );
      const origKeys = Object.keys(opening) as (keyof PresetOpening)[];
      const nextKeys = Object.keys(merged) as (keyof PresetOpening)[];
      const same =
        origKeys.length === nextKeys.length &&
        nextKeys.every((key) => Object.is(opening[key], merged[key]));
      if (same) return opening;
      roomChanged = true;
      return merged;
    });
    if (!roomChanged) return room;
    docChanged = true;
    return withDerivedCounts({ ...room, openings: next });
  });
  return docChanged ? { ...document, rooms } : document;
}

/** Remove a placed opening. */
export function removeOpening(
  document: PresetDocument,
  roomId: string,
  openingId: string,
): PresetDocument {
  return {
    ...document,
    rooms: document.rooms.map((room) => {
      if (room.id !== roomId) return room;
      return withDerivedCounts({
        ...room,
        openings: roomOpenings(room).filter(
          (opening) => opening.id !== openingId,
        ),
      });
    }),
  };
}

/**
 * Every opening in the plan as the shared schedule takes them, floor by floor.
 * Rooms that carry only counts are expanded into a group per category at the
 * market's typical size, so a preset saved before placement still produces a
 * full schedule rather than nothing.
 */
export function openingSchedule(
  document: PresetDocument,
  marketCode?: string | null,
): OpeningGroup[] {
  const groups: OpeningGroup[] = [];
  for (const room of document.rooms) {
    const floor = floorOf(room);
    const placed = roomOpenings(room);
    if (placed.length > 0) {
      for (const opening of placed) {
        groups.push({
          ...opening,
          room: room.name,
          level: `Floor ${floor + 1}`,
          floorIndex: floor,
        });
      }
      continue;
    }
    const defaults = openingDefaultsForMarket(marketCode);
    const counts: Array<[OpeningCategory, number]> = [
      ["window", Math.max(0, room.windows)],
      ["internal_door", Math.max(0, room.doors)],
    ];
    for (const [category, count] of counts) {
      if (count === 0) continue;
      groups.push({
        category,
        label: OPENING_CATEGORY_LABELS[category],
        widthMm: defaults[category].widthMm,
        heightMm: defaults[category].heightMm,
        count,
        room: room.name,
        level: `Floor ${floor + 1}`,
        floorIndex: floor,
      });
    }
  }
  // Doors and windows cut into hand-drawn walls are bought and fixed like any
  // other. A plain opening has no leaf or frame to buy, and the wall it
  // removes is never built, which the partition run already reflects only in
  // part; it is left out of the schedule rather than priced as a door.
  const partitionDefaults = openingDefaultsForMarket(marketCode);
  for (const wall of document.partitions ?? []) {
    const floor = partitionFloorOf(wall);
    for (const opening of wall.openings ?? []) {
      if (opening.category === "opening") continue;
      const category: OpeningCategory =
        opening.category === "window" ? "window" : "internal_door";
      groups.push({
        id: opening.id,
        category,
        label: opening.label || OPENING_CATEGORY_LABELS[category],
        widthMm: opening.widthMm,
        heightMm: opening.heightMm || partitionDefaults[category].heightMm,
        ...(opening.sillMm !== undefined ? { sillMm: opening.sillMm } : {}),
        count: 1,
        room: wall.note ? `Wall: ${wall.note}` : "Partition wall",
        level: `Floor ${floor + 1}`,
        floorIndex: floor,
      });
    }
  }
  return groups;
}

/**
 * The drawing the page renders. `planSvg` takes placed rooms, so the document's
 * own rectangles are handed over as they are: no layout runs again, which is why
 * the drawing cannot drift from the figures.
 */
export function documentToGeometry(document: PresetDocument): PlanGeometry {
  const measures = measuresOf(document);
  const placed: PlacedRoom[] = document.rooms.map((room) => ({
    room: {
      name: room.name,
      spaceType: room.spaceType,
      lengthM: room.w,
      widthM: room.h,
      ceilingHeightM: room.ceilingM,
      quantity: 1,
      areaM2: clean(roomArea(room)),
      floorFinish: "screed",
      ceilingFinish: "pop",
      wallTileHeightMm: null,
      doors: openingCounts(room).doors,
      windows: openingCounts(room).windows,
      ensuite: false,
      wardrobe: false,
    } as PlanRoom,
    x: room.x,
    y: room.y,
    w: room.w,
    h: room.h,
    floor: floorOf(room),
    rotationDeg: roomRotationDeg(room),
  }));
  return {
    placed,
    lengthM: measures.widthM,
    widthM: measures.depthM,
    internalWallM: measures.internalWallM,
    externalWallM: measures.externalWallM,
    storeys: floorCount(document),
  };
}

/** The rooms as the measuring engines take them. */
export function documentToRoomDrafts(document: PresetDocument) {
  return document.rooms.map((room) => ({
    id: room.id,
    spaceType: room.spaceType,
    label: room.name,
    length: room.w,
    width: room.h,
    height: room.ceilingM,
    quantity: 1,
    doors: openingCounts(room).doors,
    windows: openingCounts(room).windows,
    floor: floorOf(room),
    // The sizes that were drawn travel with the counts, so a calculator prices
    // the door on the wall rather than the category's standard size.
    openings: roomOpenings(room).map((opening) => ({
      id: opening.id,
      category: opening.category,
      widthMm: opening.widthMm,
      heightMm: opening.heightMm,
      sillMm: opening.sillMm,
      wall: opening.wall,
      offsetMm: opening.offsetMm,
      label: opening.label,
    })),
  }));
}

/**
 * Seed a document from a published plan, so editing starts from a real house.
 *
 * The ground floor's rooms are carried as they are drawn. Splayed bays and upper
 * floors are not: a bay is a projection off a room rather than a room, and a
 * second storey is a second document. The editor therefore states the area of
 * the floor it is drawing, and the plan's own total may be larger by exactly
 * those parts.
 */
export function documentFromPlan(plan: PlanSpecification): PresetDocument {
  const document: PresetDocument = {
    id: `preset-${plan.id}`,
    name: plan.name,
    // The plan summary is the owner's own words, written once the plan is
    // drawn; the catalogue's generated line is not carried into it.
    description: "",
    typeKey: plan.typeKey,
    marketCode: plan.marketCode,
    // The plan is specified in its market's wall, so the drawing opens with the
    // same thicknesses the plan card states.
    walls: {
      externalThicknessMm:
        plan.walls.find((wall) => wall.kind === "external")?.thicknessMm ||
        DEFAULT_WALLS.externalThicknessMm,
      internalThicknessMm:
        plan.walls.find((wall) => wall.kind === "internal")?.thicknessMm ||
        DEFAULT_WALLS.internalThicknessMm,
    },
    storeys: plan.storeys,
    rooms: plan.geometry.placed
      .filter((entry) => (entry.floor ?? 0) === 0)
      .map((entry) => {
        // Snap the EDGES, not the dimensions. Rounding x and w separately moves
        // each room's two sides independently, so a shared wall stops being
        // shared: neighbours gained slivers of overlap and the studio reported
        // two rooms sharing floor area on a plan that had none. Rounding the
        // left and right edge means a wall both rooms share lands on the same
        // grid line and stays shared.
        const left = snapToGrid(entry.x);
        const right = snapToGrid(entry.x + entry.w);
        const top = snapToGrid(entry.y);
        const bottom = snapToGrid(entry.y + entry.h);
        return {
          id: nextRoomId(),
          name: entry.room.name,
          spaceType: entry.room.spaceType,
          x: left,
          y: top,
          w: right - left,
          h: bottom - top,
          ceilingM: entry.room.ceilingHeightM,
          doors: entry.room.doors,
          windows: entry.room.windows,
        };
      }),
  };
  // The plan states counts; the drawing needs positions for them to be holes.
  return placeCountedOpenings(document, plan.marketCode);
}

/**
 * Walls drawn by hand, from a saved document.
 *
 * A wall arrives from a file, a shared link or an older export, so it is held
 * to the same rules the studio keeps: a real length, a buildable thickness and
 * openings that sit inside it. A wall that fails is dropped rather than loaded
 * half-drawn, and a wall the file did not carry simply is not there.
 */
function parsePartitions(raw: unknown): { partitions?: PresetWall[] } {
  if (!Array.isArray(raw)) return {};
  const walls: PresetWall[] = [];
  for (const entry of raw as Array<Partial<PresetWall>>) {
    if (!entry || typeof entry !== "object") continue;
    const numbers = [entry.x1, entry.y1, entry.x2, entry.y2];
    if (numbers.some((value) => !Number.isFinite(value))) continue;
    const x1 = snapToGrid(entry.x1 as number);
    const y1 = snapToGrid(entry.y1 as number);
    const x2 = snapToGrid(entry.x2 as number);
    const y2 = snapToGrid(entry.y2 as number);
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (length < 0.05) continue;
    const thickness = Number.isFinite(entry.thicknessMm)
      ? Math.round(entry.thicknessMm as number)
      : undefined;
    walls.push({
      id:
        typeof entry.id === "string" && entry.id
          ? entry.id
          : nextWallIdFor(walls),
      x1,
      y1,
      x2,
      y2,
      ...(thickness && thickness >= 50 && thickness <= 1000
        ? { thicknessMm: thickness }
        : {}),
      ...(Number.isFinite(entry.heightMm) && (entry.heightMm as number) > 0
        ? { heightMm: Math.round(entry.heightMm as number) }
        : {}),
      floor:
        Number.isFinite(entry.floor) && (entry.floor as number) >= 0
          ? Math.trunc(entry.floor as number)
          : 0,
      ...(typeof entry.note === "string" && entry.note
        ? { note: entry.note }
        : {}),
      openings: parseWallOpenings(entry.openings),
    });
  }
  return walls.length ? { partitions: walls } : {};
}

function nextWallIdFor(existing: readonly PresetWall[]): string {
  let index = existing.length + 1;
  const taken = new Set(existing.map((wall) => wall.id));
  while (taken.has(`wall-${index}`)) index += 1;
  return `wall-${index}`;
}

/** The doors and windows cut into a saved wall. */
function parseWallOpenings(raw: unknown): PresetWallOpening[] {
  if (!Array.isArray(raw)) return [];
  const openings: PresetWallOpening[] = [];
  for (const entry of raw as Array<Partial<PresetWallOpening>>) {
    if (!entry || typeof entry !== "object") continue;
    if (!Number.isFinite(entry.widthMm) || !Number.isFinite(entry.offsetMm))
      continue;
    const category =
      entry.category === "window" || entry.category === "opening"
        ? entry.category
        : "door";
    openings.push({
      id:
        typeof entry.id === "string" && entry.id
          ? entry.id
          : `wall-opening-${openings.length + 1}`,
      category,
      widthMm: Math.round(entry.widthMm as number),
      offsetMm: Math.max(0, Math.round(entry.offsetMm as number)),
      ...(Number.isFinite(entry.heightMm)
        ? { heightMm: Math.round(entry.heightMm as number) }
        : {}),
      ...(Number.isFinite(entry.sillMm)
        ? { sillMm: Math.round(entry.sillMm as number) }
        : {}),
      ...(typeof entry.label === "string" && entry.label
        ? { label: entry.label }
        : {}),
      ...(entry.hinge === "start" || entry.hinge === "end"
        ? { hinge: entry.hinge }
        : {}),
      ...(entry.swing === "in" || entry.swing === "out"
        ? { swing: entry.swing }
        : {}),
    });
  }
  return openings;
}

/** Serialise for saving and for the export button. */
export function serializePreset(document: PresetDocument): string {
  return JSON.stringify(document, null, 2);
}

/**
 * Snap a position or size read from a plan file. A plan drawn in feet keeps to
 * the inch grid, so snapping it to 50 mm on import moved its edges (audit
 * 2026-12-15, item 15). A value already on the 50 mm grid is kept; one within
 * a millimetre-rounding of a whole inch is held to the inch; anything else goes
 * to the 50 mm grid as before.
 */
export function snapImported(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const onMetric =
    Math.abs(value / PRESET_GRID_M - Math.round(value / PRESET_GRID_M)) < 1e-6;
  if (onMetric) return snapToGrid(value);
  const inches = value / PRESET_IMPERIAL_GRID_M;
  if (
    Math.abs(inches - Math.round(inches)) * PRESET_IMPERIAL_GRID_M <=
    0.0006
  ) {
    return snapToGrid(value, PRESET_IMPERIAL_GRID_M);
  }
  return snapToGrid(value);
}

/** Where a stored room's box is read back to: the grid, unless it is turned. */
function placeOnLoad(
  entry: Partial<PresetRoom>,
  key: "x" | "y" | "w" | "h",
): number {
  const value = entry[key] as number;
  const rotationDeg = Number.isFinite(entry.rotationDeg)
    ? (entry.rotationDeg as number)
    : 0;
  if (roomRotationDeg({ rotationDeg }) === 0 && !hasCustomPolygon(entry)) {
    return snapImported(value);
  }
  if (!Number.isFinite(value)) return 0;
  const rounded = Math.round(value * 10000) / 10000;
  // A size cannot be negative; a turned room's corner can sit left of or above
  // the origin.
  return key === "w" || key === "h" ? Math.max(0, rounded) : rounded;
}

/** Parse a saved or imported preset, rejecting anything that is not one. */
export function parsePreset(raw: string): PresetDocument | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const candidate = parsed as Partial<PresetDocument>;
  if (typeof candidate.name !== "string") return null;
  if (!Array.isArray(candidate.rooms)) return null;
  if (candidate.rooms.length > PRESET_MAX_ROOMS) return null;
  if (
    Number.isFinite(candidate.storeys) &&
    (candidate.storeys as number) > PRESET_MAX_FLOORS
  )
    return null;
  const rooms: PresetRoom[] = [];
  /**
   * Ids already handed out. A file with two rooms (or two openings) under one
   * id made editing one change both and deleting one remove several, so a
   * repeat is given a fresh id here.
   */
  const usedRoomIds = new Set<string>();
  const usedOpeningIds = new Set<string>();
  /** Rooms that arrived with counts alone, which is where a position is safe. */
  const seedable = new Set<string>();
  for (const entry of candidate.rooms as Array<Partial<PresetRoom>>) {
    if (!entry || typeof entry.name !== "string") return null;
    if (
      !Number.isFinite(entry.x) ||
      !Number.isFinite(entry.y) ||
      !Number.isFinite(entry.w) ||
      !Number.isFinite(entry.h)
    )
      return null;
    if (
      Number.isFinite(entry.floor) &&
      (entry.floor as number) >= PRESET_MAX_FLOORS
    )
      return null;
    if (
      Array.isArray(entry.openings) &&
      entry.openings.length > PRESET_MAX_OPENINGS_PER_ROOM
    )
      return null;
    let roomId =
      typeof entry.id === "string" && entry.id ? entry.id : nextRoomId();
    while (usedRoomIds.has(roomId)) roomId = nextRoomId();
    usedRoomIds.add(roomId);
    const size = {
      w: placeOnLoad(entry, "w"),
      h: placeOnLoad(entry, "h"),
    };
    const openings = parseOpenings(entry.openings)
      // A door or window has to be on its wall: one that starts before the
      // wall does or runs past its end was carried into the schedule and the
      // costing as though it fitted.
      .filter(
        (opening) =>
          opening.offsetMm >= 0 &&
          opening.offsetMm + opening.widthMm <=
            wallLengthM(size, opening.wall) * 1000 + 0.5,
      )
      .map((opening) => {
        let openingId = opening.id;
        while (usedOpeningIds.has(openingId)) {
          openingId = nextRoomId("opening");
        }
        usedOpeningIds.add(openingId);
        return openingId === opening.id
          ? opening
          : { ...opening, id: openingId };
      });
    const parsedPolygon = Array.isArray(entry.polygon)
      ? normalizePolygonRing(
          entry.polygon.filter(
            (pt): pt is Point =>
              Boolean(pt) &&
              typeof pt === "object" &&
              Number.isFinite((pt as Point).x) &&
              Number.isFinite((pt as Point).y),
          ),
        )
      : null;
    const polyBounds = parsedPolygon ? polygonBounds(parsedPolygon) : null;
    rooms.push({
      id: roomId,
      name: entry.name,
      spaceType: (entry.spaceType as SpaceType) ?? "other",
      // A turned or elastically stretched room keeps the place its edits gave
      // it, to a tenth of a millimetre: snapping its box to the plan grid on
      // load pulled divided rooms apart and lost the wall between them.
      x: polyBounds ? polyBounds.x : placeOnLoad(entry, "x"),
      y: polyBounds ? polyBounds.y : placeOnLoad(entry, "y"),
      w: polyBounds ? polyBounds.w : size.w,
      h: polyBounds ? polyBounds.h : size.h,
      ceilingM: Number.isFinite(entry.ceilingM)
        ? (entry.ceilingM as number)
        : 3,
      doors: Number.isFinite(entry.doors) ? (entry.doors as number) : 1,
      windows: Number.isFinite(entry.windows) ? (entry.windows as number) : 1,
      rotationDeg: roomRotationDeg({
        rotationDeg: Number.isFinite(entry.rotationDeg)
          ? (entry.rotationDeg as number)
          : 0,
      }),
      floor:
        Number.isFinite(entry.floor) && (entry.floor as number) >= 0
          ? Math.trunc(entry.floor as number)
          : 0,
      openings,
      ...(parsedPolygon ? { polygon: parsedPolygon } : {}),
    });
    const added = rooms[rooms.length - 1];
    if (!Array.isArray(entry.openings) || entry.openings.length === 0) {
      seedable.add(added.id);
    }
  }
  const restored = materialiseFloors({
    id:
      typeof candidate.id === "string"
        ? candidate.id
        : `preset-${Date.now().toString(36)}`,
    name: candidate.name,
    description:
      typeof candidate.description === "string" ? candidate.description : "",
    typeKey: typeof candidate.typeKey === "string" ? candidate.typeKey : null,
    storeys: Number.isFinite(candidate.storeys)
      ? (candidate.storeys as number)
      : 1,
    marketCode:
      typeof candidate.marketCode === "string"
        ? candidate.marketCode
        : undefined,
    rooms,
    // The wall build and the land are part of the drawing: an exported plan
    // re-imported without them was re-specified in the default block and
    // stopped being checked against its plot.
    ...parseWalls(candidate.walls),
    ...parsePlot(candidate.plot),
    ...(Array.isArray(candidate.furniture)
      ? { furniture: parseFurniture(candidate.furniture) }
      : {}),
    ...parsePartitions(candidate.partitions),
  });
  return placeCountedOpenings(restored, undefined, seedable);
}

/** Wall thicknesses from a saved document, when they are real thicknesses. */
function parseWalls(raw: unknown): { walls?: PresetWalls } {
  if (!raw || typeof raw !== "object") return {};
  const entry = raw as Partial<PresetWalls>;
  const ok = (value: unknown) =>
    Number.isFinite(value) &&
    (value as number) >= 50 &&
    (value as number) <= 1000;
  if (!ok(entry.externalThicknessMm) || !ok(entry.internalThicknessMm)) {
    return {};
  }
  return {
    walls: {
      externalThicknessMm: Math.round(entry.externalThicknessMm as number),
      internalThicknessMm: Math.round(entry.internalThicknessMm as number),
    },
  };
}

/** The plot from a saved document, when it describes real land. */
function parsePlot(raw: unknown): { plot?: PresetPlot } {
  if (!raw || typeof raw !== "object") return {};
  const entry = raw as Partial<PresetPlot>;
  const size = (value: unknown) =>
    Number.isFinite(value) &&
    (value as number) > 0 &&
    (value as number) <= 10000;
  const setback = (value: unknown) =>
    Number.isFinite(value) && (value as number) >= 0 ? (value as number) : 0;
  if (!size(entry.widthM) || !size(entry.depthM)) return {};
  return {
    plot: {
      widthM: entry.widthM as number,
      depthM: entry.depthM as number,
      frontSetbackM: setback(entry.frontSetbackM),
      sideSetbackM: setback(entry.sideSetbackM),
      rearSetbackM: setback(entry.rearSetbackM),
      ...(typeof entry.presetKey === "string"
        ? { presetKey: entry.presetKey }
        : {}),
    },
  };
}

/** Read placed openings from a saved document, dropping anything malformed. */
function parseOpenings(raw: unknown): PresetOpening[] {
  if (!Array.isArray(raw)) return [];
  const openings: PresetOpening[] = [];
  for (const entry of raw as Array<Partial<PresetOpening>>) {
    if (!entry || typeof entry !== "object") continue;
    const category = entry.category;
    if (
      category !== "window" &&
      category !== "internal_door" &&
      category !== "entrance_door"
    )
      continue;
    const wall = entry.wall;
    if (
      wall !== "north" &&
      wall !== "east" &&
      wall !== "south" &&
      wall !== "west"
    )
      continue;
    if (!Number.isFinite(entry.widthMm) || !Number.isFinite(entry.heightMm))
      continue;
    // A door or window with no width or height is not one.
    if ((entry.widthMm as number) <= 0 || (entry.heightMm as number) <= 0)
      continue;
    openings.push({
      id: typeof entry.id === "string" ? entry.id : nextRoomId("opening"),
      category,
      label:
        typeof entry.label === "string"
          ? entry.label
          : OPENING_CATEGORY_LABELS[category],
      widthMm: Math.round(entry.widthMm as number),
      heightMm: Math.round(entry.heightMm as number),
      count: 1,
      sillMm: Number.isFinite(entry.sillMm)
        ? Math.round(entry.sillMm as number)
        : 0,
      wall,
      offsetMm: Number.isFinite(entry.offsetMm)
        ? Math.round(entry.offsetMm as number)
        : 0,
      room: typeof entry.room === "string" ? entry.room : undefined,
      ...(entry.hinge === "end" ? { hinge: "end" as const } : {}),
      ...(entry.swing === "out" ? { swing: "out" as const } : {}),
      ...((
        category === "window"
          ? isWindowStyle(entry.style)
          : isDoorStyle(entry.style)
      )
        ? { style: entry.style as OpeningStyle }
        : {}),
      ...(Number.isFinite(entry.panes) && (entry.panes as number) >= 1
        ? { panes: Math.min(MAX_PANES, Math.round(entry.panes as number)) }
        : {}),
      ...(category === "window" &&
      isProjectingStyle(entry.style) &&
      Number.isFinite(entry.projectionMm) &&
      (entry.projectionMm as number) > 0
        ? {
            projectionMm: bayProjectionMm({
              category,
              style: entry.style as OpeningStyle,
              projectionMm: entry.projectionMm as number,
            }),
          }
        : {}),
    });
  }
  return openings;
}
