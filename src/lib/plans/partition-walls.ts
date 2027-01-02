/**
 * Partition walls: the walls a draughtsman draws that are not the edge of a
 * room.
 *
 * Until now every wall in a plan came from the rooms: two rooms side by side
 * made the wall between them, and the outside of the building made the rest.
 * That covers a schedule but not a drawing. A client asks for a screen between
 * the lounge and the dining, a nib beside a door, a store partitioned off a
 * kitchen, or a wall moved 600 mm while the room either side keeps its name.
 * None of that can be said with rectangles alone, so a wall is now a thing in
 * its own right: a line with a thickness, on a floor, carrying its own doors
 * and windows.
 *
 * Everything here is a plain document-in, document-out step. The page, the
 * board and the tests run the same arithmetic, and no function keeps a second
 * copy of the drawing: a wall is edited, and the drawing is the document.
 *
 * Two rules run through all of it. Nothing may end up shorter than a wall can
 * be built (300 mm) or thicker than a block can be laid (1 m), and an opening
 * may never hang off the end of its wall or eat into its neighbour. Where a
 * person's drag would break either rule, the drag is held at the limit rather
 * than thrown away, so the wall follows the pointer as far as it can and stops.
 */

import {
  PRESET_GRID_M,
  PLAN_EDIT_MAX_ROOM_M,
  floorOf,
  roomBounds,
  snapSigned,
  snapToGrid,
  type Point,
  type PresetDocument,
  type PresetIssue,
  type PresetRoom,
  partitionSharedSpans,
} from "./preset-document";
import type { OpeningStyle } from "./opening-styles";

/** The shortest wall worth drawing: a nib beside a door. */
export const WALL_MIN_LENGTH_M = 0.3;
/** The longest, matching the single-room limit the document already keeps. */
export const WALL_MAX_LENGTH_M = PLAN_EDIT_MAX_ROOM_M;
/** A stud partition, up to a block wall. */
export const WALL_MIN_THICKNESS_MM = 50;
export const WALL_MAX_THICKNESS_MM = 1000;
/** Turning a wall with the handle holds it to these angles. */
export const WALL_ROTATE_SNAP_DEG = 15;
/** The narrowest opening worth putting in a partition. */
export const WALL_OPENING_MIN_MM = 300;
/** Wall left standing at each end of an opening, so it has something to hold. */
export const WALL_OPENING_NIB_MM = 50;

export type WallOpeningCategory = "door" | "window" | "opening";

/** A door, window or plain opening cut into a partition wall. */
export interface PresetWallOpening {
  id: string;
  category: WallOpeningCategory;
  /** Free text for the schedule, e.g. "Sliding door". */
  label?: string;
  widthMm: number;
  heightMm?: number;
  /** Near edge, measured from the wall's first point, in millimetres. */
  offsetMm: number;
  sillMm?: number;
  /** Which side the leaf hangs on, and which way it swings. */
  hinge?: "start" | "end";
  swing?: "in" | "out";
  /** Door or window style chosen when it was placed: "sliding", "louvre". */
  style?: OpeningStyle;
}

/**
 * A wall drawn by hand. Coordinates are plan metres in the drawing's own space,
 * which runs y down, the same as a room's.
 */
export interface PresetWall {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** Absent means the document's internal thickness. */
  thicknessMm?: number;
  /** Absent means the ceiling of the rooms it stands between. */
  heightMm?: number;
  /** Which floor it is drawn on. Absent means the ground floor. */
  floor?: number;
  /** What it is for, when it is worth saying: "screen", "nib", "store". */
  note?: string;
  openings?: PresetWallOpening[];
  /**
   * Set on the pieces a reshape made from one stretch of a wall (a shift, a
   * bend or a curve), so the studio can name them together and straighten
   * them again. Each piece is still an ordinary straight wall.
   */
  shape?: { group: string; kind: "shift" | "bend" | "curve" };
  /**
   * A curved piece: how far the middle of its arc stands off the straight
   * line between its ends, millimetres. Positive bulges to the left of the
   * run as drawn, (−uy, ux) with y down the page; absent is a straight wall.
   * The arc is a true circular arc: drawn as one, measured along it.
   */
  sagittaMm?: number;
}

type ArcLike = Pick<PresetWall, "x1" | "y1" | "x2" | "y2" | "sagittaMm">;

/** The circle a curved piece follows. */
export interface WallArc {
  centre: Point;
  radiusM: number;
  /** Angle the arc turns through, radians (under π for a piece). */
  sweepRad: number;
  /** Length along the arc, metres. */
  lengthM: number;
  /** The arc's middle point. */
  apex: Point;
  /** SVG arc sweep flag in the board's y-down space. */
  sweepFlag: 0 | 1;
  /** SVG large-arc flag. */
  largeArc: 0 | 1;
}

/** A sagitta below half a millimetre is a straight wall. */
const ARC_MIN_SAGITTA_M = 0.0005;

/** The arc of a curved piece, or null for a straight one. */
export function wallArc(wall: ArcLike): WallArc | null {
  const sagitta = (wall.sagittaMm ?? 0) / 1000;
  const chord = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
  if (!(Math.abs(sagitta) >= ARC_MIN_SAGITTA_M) || chord < 1e-6) return null;
  const ux = (wall.x2 - wall.x1) / chord;
  const uy = (wall.y2 - wall.y1) / chord;
  const nx = -uy;
  const ny = ux;
  const depth = Math.abs(sagitta);
  const sign = Math.sign(sagitta);
  const radiusM = (chord * chord) / (8 * depth) + depth / 2;
  const half = Math.asin(Math.min(1, chord / (2 * radiusM)));
  const large = depth > chord / 2 + 1e-9;
  const sweepRad = large ? 2 * Math.PI - 2 * half : 2 * half;
  const mid = { x: (wall.x1 + wall.x2) / 2, y: (wall.y1 + wall.y2) / 2 };
  const apex = { x: mid.x + nx * sagitta, y: mid.y + ny * sagitta };
  const toCentre = radiusM - depth;
  const centre = {
    x: mid.x - nx * sign * toCentre,
    y: mid.y - ny * sign * toCentre,
  };
  return {
    centre,
    radiusM,
    sweepRad,
    lengthM: radiusM * sweepRad,
    apex,
    // Bulging to the left of the run, the arc turns the negative way in
    // y-down space; to the right, the positive way.
    sweepFlag: sagitta > 0 ? 0 : 1,
    largeArc: large ? 1 : 0,
  };
}

/**
 * The length a wall is built to, metres: along the arc for a curved piece,
 * end to end for a straight one. Quantities use this; openings and handles,
 * which sit on straight walls only, use the end-to-end length.
 */
export function wallRunLengthM(wall: ArcLike): number {
  return (
    wallArc(wall)?.lengthM ?? Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1)
  );
}

/** The SVG path of a wall's centre line: a true arc when it is curved. */
export function wallPathD(wall: ArcLike): string {
  const arc = wallArc(wall);
  if (!arc) return `M ${wall.x1} ${wall.y1} L ${wall.x2} ${wall.y2}`;
  const r = Math.round(arc.radiusM * 1e6) / 1e6;
  return `M ${wall.x1} ${wall.y1} A ${r} ${r} 0 ${arc.largeArc} ${arc.sweepFlag} ${wall.x2} ${wall.y2}`;
}

/**
 * Points along a wall's centre line, ends included: the two ends of a straight
 * wall, or a point at least every `maxTurnDeg` of a curved one, for the 3D
 * model, which builds in straight boxes.
 */
export function wallCentrePoints(wall: ArcLike, maxTurnDeg = 3): Point[] {
  const arc = wallArc(wall);
  const start = { x: wall.x1, y: wall.y1 };
  const end = { x: wall.x2, y: wall.y2 };
  if (!arc) return [start, end];
  const count = Math.max(
    1,
    Math.ceil((arc.sweepRad * 180) / Math.PI / maxTurnDeg),
  );
  const a0 = Math.atan2(start.y - arc.centre.y, start.x - arc.centre.x);
  const direction = arc.sweepFlag === 1 ? 1 : -1;
  const points: Point[] = [start];
  for (let index = 1; index < count; index += 1) {
    const angle = a0 + (direction * arc.sweepRad * index) / count;
    points.push({
      x: arc.centre.x + arc.radiusM * Math.cos(angle),
      y: arc.centre.y + arc.radiusM * Math.sin(angle),
    });
  }
  points.push(end);
  return points;
}

export type WallEnd = "start" | "end";

const EPS = 1e-6;
const round3 = (value: number) => Math.round(value * 1000) / 1000;
const roundMm = (value: number) => Math.round(value);

export function wallLengthM(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
): number {
  return Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
}

/** Length in whole millimetres, the unit a wall is specified in. */
export function wallLengthMm(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
): number {
  return roundMm(wallLengthM(wall) * 1000);
}

/** The wall's direction, 0 at due east, growing anticlockwise on paper. */
export function wallAngleDeg(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
): number {
  const deg =
    (Math.atan2(-(wall.y2 - wall.y1), wall.x2 - wall.x1) * 180) / Math.PI;
  return round3(((deg % 360) + 360) % 360);
}

export function wallCentre(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
): Point {
  return {
    x: round3((wall.x1 + wall.x2) / 2),
    y: round3((wall.y1 + wall.y2) / 2),
  };
}

export function wallEnds(wall: PresetWall): { start: Point; end: Point } {
  return {
    start: { x: wall.x1, y: wall.y1 },
    end: { x: wall.x2, y: wall.y2 },
  };
}

export function isAxisAlignedWall(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
): boolean {
  return Math.abs(wall.x1 - wall.x2) < EPS || Math.abs(wall.y1 - wall.y2) < EPS;
}

export function wallsOnFloor(
  document: PresetDocument,
  floor = 0,
): PresetWall[] {
  return (document.partitions ?? []).filter(
    (wall) => (wall.floor ?? 0) === floor,
  );
}

export function findWall(
  document: PresetDocument,
  wallId: string,
): PresetWall | null {
  return (document.partitions ?? []).find((wall) => wall.id === wallId) ?? null;
}

/** A thickness a wall may actually be built at, in whole millimetres. */
export function clampWallThickness(value: number, fallback = 115): number {
  if (!Number.isFinite(value)) return fallback;
  return roundMm(
    Math.min(WALL_MAX_THICKNESS_MM, Math.max(WALL_MIN_THICKNESS_MM, value)),
  );
}

/** The thickness in force for a wall, in metres, for drawing. */
export function wallThicknessM(
  document: PresetDocument,
  wall: PresetWall,
): number {
  const fallback = document.walls?.internalThicknessMm ?? 115;
  return clampWallThickness(wall.thicknessMm ?? fallback, fallback) / 1000;
}

function nextWallId(existing: readonly PresetWall[]): string {
  let index = existing.length + 1;
  const taken = new Set(existing.map((wall) => wall.id));
  while (taken.has(`wall-${index}`)) index += 1;
  return `wall-${index}`;
}

function nextWallOpeningId(existing: readonly PresetWallOpening[]): string {
  let index = existing.length + 1;
  const taken = new Set(existing.map((opening) => opening.id));
  while (taken.has(`wall-opening-${index}`)) index += 1;
  return `wall-opening-${index}`;
}

/** Put a wall back into the document, replacing the one with its id. */
function replaceWall(
  document: PresetDocument,
  wall: PresetWall,
): PresetDocument {
  const partitions = (document.partitions ?? []).map((entry) =>
    entry.id === wall.id ? wall : entry,
  );
  return { ...document, partitions };
}

/**
 * A point snapped for the kind of wall it belongs to.
 *
 * An axis-aligned wall snaps to the drafting grid, because that is what makes
 * rooms line up. An angled wall does not: rounding both ends of a wall drawn at
 * 22 degrees would bend it, so its ends are held to the millimetre instead.
 */
function placePoint(
  point: Point,
  axisAligned: boolean,
  grid: number = PRESET_GRID_M,
): Point {
  return axisAligned
    ? { x: snapToGrid(point.x, grid), y: snapToGrid(point.y, grid) }
    : { x: round3(point.x), y: round3(point.y) };
}

/**
 * A wall drawn by hand is never perfectly straight, and a partition that is a
 * few millimetres off vertical is a wall a builder cannot set out. Anything
 * within `AXIS_TOLERANCE_M` of an axis is squared onto it and snapped to the
 * grid; anything further off is left as drawn, to the millimetre, so an angled
 * screen keeps its angle.
 */
export const AXIS_TOLERANCE_M = 0.15;

export function alignWallEnds(
  start: Point,
  end: Point,
  grid: number = PRESET_GRID_M,
): { a: Point; b: Point } {
  const dx = Math.abs(end.x - start.x);
  const dy = Math.abs(end.y - start.y);
  if (dx <= AXIS_TOLERANCE_M && dx <= dy) {
    const x = snapToGrid((start.x + end.x) / 2, grid);
    return {
      a: { x, y: snapToGrid(Math.min(start.y, end.y), grid) },
      b: { x, y: snapToGrid(Math.max(start.y, end.y), grid) },
    };
  }
  if (dy <= AXIS_TOLERANCE_M) {
    const y = snapToGrid((start.y + end.y) / 2, grid);
    return {
      a: { x: snapToGrid(Math.min(start.x, end.x), grid), y },
      b: { x: snapToGrid(Math.max(start.x, end.x), grid), y },
    };
  }
  return { a: placePoint(start, false, grid), b: placePoint(end, false, grid) };
}

/**
 * Draw a new wall between two points.
 *
 * A wall shorter than a nib, or one that repeats a wall already drawn, is
 * refused by returning the document untouched: the caller can say why without
 * having to undo anything.
 */
export function addWall(
  document: PresetDocument,
  start: Point,
  end: Point,
  options: {
    thicknessMm?: number;
    heightMm?: number;
    floor?: number;
    note?: string;
    grid?: number;
  } = {},
): PresetDocument {
  const { a, b } = alignWallEnds(start, end, options.grid ?? PRESET_GRID_M);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  if (length < WALL_MIN_LENGTH_M - EPS) return document;

  const floor = options.floor ?? 0;
  const existing = document.partitions ?? [];
  const same = (p: Point, q: Point) =>
    Math.abs(p.x - q.x) < 0.005 && Math.abs(p.y - q.y) < 0.005;
  const stands = (from: Point, to: Point) =>
    existing.some((wall) => {
      if ((wall.floor ?? 0) !== floor) return false;
      return (
        (same({ x: wall.x1, y: wall.y1 }, from) &&
          same({ x: wall.x2, y: wall.y2 }, to)) ||
        (same({ x: wall.x1, y: wall.y1 }, to) &&
          same({ x: wall.x2, y: wall.y2 }, from))
      );
    });

  // Two walls in the same place is one wall, but a second press of "add wall"
  // has to give the draughtsman something to place rather than nothing at all,
  // so the newcomer steps aside until it stands on its own.
  let from = a;
  let to = b;
  for (let step = 1; step <= 20 && stands(from, to); step += 1) {
    const shift = (options.grid ?? PRESET_GRID_M) * step * 10;
    from = { x: a.x + shift, y: a.y };
    to = { x: b.x + shift, y: b.y };
  }
  if (stands(from, to)) return document;
  const a2 = from;
  const b2 = to;

  const fallback = document.walls?.internalThicknessMm ?? 115;
  const wall: PresetWall = {
    id: nextWallId(existing),
    x1: a2.x,
    y1: a2.y,
    x2: b2.x,
    y2: b2.y,
    thicknessMm: clampWallThickness(options.thicknessMm ?? fallback, fallback),
    floor,
    ...(options.heightMm && options.heightMm > 0
      ? { heightMm: options.heightMm }
      : {}),
    ...(options.note ? { note: options.note } : {}),
    openings: [],
  };
  return { ...document, partitions: [...existing, wall] };
}

/** Move a wall bodily, by a step in metres. */
export function moveWall(
  document: PresetDocument,
  wallId: string,
  dx: number,
  dy: number,
  grid: number = PRESET_GRID_M,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  let stepX = snapSigned(dx, grid);
  let stepY = snapSigned(dy, grid);
  // A wall is held on the building it belongs to: a drag past the outside
  // wall stops at it rather than leaving a partition standing in the garden.
  const box = roomBoundsOf(roomsOnWallFloor(document, wall));
  if (box) {
    const hold = (
      step: number,
      low: number,
      high: number,
      a: number,
      b: number,
    ) => {
      const lo = low - Math.min(a, b);
      const hi = high - Math.max(a, b);
      // A wall already outside may still come back towards the plan.
      if (lo > hi) return Math.min(Math.max(step, hi), lo);
      return Math.min(Math.max(step, Math.min(lo, 0)), Math.max(hi, 0));
    };
    stepX = round3(hold(stepX, box.x, box.x + box.w, wall.x1, wall.x2));
    stepY = round3(hold(stepY, box.y, box.y + box.h, wall.y1, wall.y2));
  }
  if (stepX === 0 && stepY === 0) return document;
  return replaceWall(document, {
    ...wall,
    x1: round3(wall.x1 + stepX),
    y1: round3(wall.y1 + stepY),
    x2: round3(wall.x2 + stepX),
    y2: round3(wall.y2 + stepY),
  });
}

/** Move a wall so its centre lands on a point: what a drag actually says. */
export function placeWallCentre(
  document: PresetDocument,
  wallId: string,
  centre: Point,
  grid: number = PRESET_GRID_M,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  const axisAligned = isAxisAlignedWall(wall);
  const target = placePoint(centre, axisAligned, grid);
  const current = wallCentre(wall);
  return moveWall(
    document,
    wallId,
    target.x - current.x,
    target.y - current.y,
    grid,
  );
}

/**
 * Drag one end of a wall. The other end stays exactly where it was, which is
 * the rule a draughtsman expects; a drag that would leave a stub shorter than
 * a nib is held at the shortest wall instead of being dropped.
 */
export function moveWallEnd(
  document: PresetDocument,
  wallId: string,
  end: WallEnd,
  point: Point,
  grid: number = PRESET_GRID_M,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  const fixed =
    end === "start" ? { x: wall.x2, y: wall.y2 } : { x: wall.x1, y: wall.y1 };
  const axisAligned =
    Math.abs(fixed.x - point.x) < 0.05 || Math.abs(fixed.y - point.y) < 0.05;
  // The dragged end stays on the building, like the whole wall does.
  const box = roomBoundsOf(roomsOnWallFloor(document, wall));
  const held = box
    ? {
        x: Math.min(Math.max(point.x, box.x), box.x + box.w),
        y: Math.min(Math.max(point.y, box.y), box.y + box.h),
      }
    : point;
  let next = placePoint(held, axisAligned, grid);

  const length = Math.hypot(next.x - fixed.x, next.y - fixed.y);
  if (length < WALL_MIN_LENGTH_M - EPS) {
    // Hold the end at the shortest wall along the same direction.
    const angle = Math.atan2(next.y - fixed.y, next.x - fixed.x);
    next = {
      x: round3(fixed.x + Math.cos(angle) * WALL_MIN_LENGTH_M),
      y: round3(fixed.y + Math.sin(angle) * WALL_MIN_LENGTH_M),
    };
  }
  if (length > WALL_MAX_LENGTH_M) {
    const angle = Math.atan2(next.y - fixed.y, next.x - fixed.x);
    next = {
      x: round3(fixed.x + Math.cos(angle) * WALL_MAX_LENGTH_M),
      y: round3(fixed.y + Math.sin(angle) * WALL_MAX_LENGTH_M),
    };
  }

  const updated: PresetWall =
    end === "start"
      ? { ...wall, x1: next.x, y1: next.y }
      : { ...wall, x2: next.x, y2: next.y };
  // A shorter wall may leave an opening hanging off its end.
  return replaceWall(document, {
    ...updated,
    openings: fitOpeningsToWall(updated, updated.openings ?? []),
  });
}

/** The nearest angle a turned wall is allowed to hold, when snapping is on. */
export function snapWallAngle(
  deg: number,
  step = WALL_ROTATE_SNAP_DEG,
): number {
  if (!Number.isFinite(deg) || step <= 0) return 0;
  const snapped = Math.round(deg / step) * step;
  return ((snapped % 360) + 360) % 360;
}

/** Turn a wall about its centre to an absolute angle, keeping its length. */
export function setWallAngle(
  document: PresetDocument,
  wallId: string,
  deg: number,
  options: { snap?: boolean; step?: number } = {},
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  const angle = options.snap === false ? deg : snapWallAngle(deg, options.step);
  const length = wallLengthM(wall);
  const centre = wallCentre(wall);
  const rad = (angle * Math.PI) / 180;
  const halfX = (Math.cos(rad) * length) / 2;
  const halfY = (-Math.sin(rad) * length) / 2;
  const quarter = Math.abs(angle / 90 - Math.round(angle / 90)) < 1e-9;
  const next: PresetWall = quarter
    ? squaredWall(wall, centre, length, angle)
    : {
        ...wall,
        x1: round3(centre.x - halfX),
        y1: round3(centre.y - halfY),
        x2: round3(centre.x + halfX),
        y2: round3(centre.y + halfY),
      };
  return replaceWall(document, {
    ...next,
    openings: fitOpeningsToWall(next, next.openings ?? []),
  });
}

/**
 * A wall turned onto an axis, written on the grid rather than 0.4 mm off it.
 * A quarter turn of a 4 m partition must come back as exactly 4 m, not 3.9996,
 * or the dimension chain and the schedule stop agreeing with the drawing.
 */
function squaredWall(
  wall: PresetWall,
  centre: Point,
  length: number,
  angle: number,
): PresetWall {
  const half = snapToGrid(length / 2);
  const horizontal = Math.abs(Math.sin((angle * Math.PI) / 180)) < 1e-9;
  const cx = snapToGrid(centre.x);
  const cy = snapToGrid(centre.y);
  return horizontal
    ? {
        ...wall,
        x1: round3(cx - half),
        y1: cy,
        x2: round3(cx + half),
        y2: cy,
      }
    : {
        ...wall,
        x1: cx,
        y1: round3(cy - half),
        x2: cx,
        y2: round3(cy + half),
      };
}

/** Turn a wall by a step, the way the rotate button and the arrow keys do. */
export function rotateWallBy(
  document: PresetDocument,
  wallId: string,
  deltaDeg: number,
  options: { snap?: boolean; step?: number } = {},
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  return setWallAngle(document, wallId, wallAngleDeg(wall) + deltaDeg, options);
}

/** Set a wall's length about its centre, so neither end is favoured. */
export function setWallLength(
  document: PresetDocument,
  wallId: string,
  lengthM: number,
  grid: number = PRESET_GRID_M,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  if (!Number.isFinite(lengthM)) return document;
  const target = Math.min(
    WALL_MAX_LENGTH_M,
    Math.max(WALL_MIN_LENGTH_M, lengthM),
  );
  const length = isAxisAlignedWall(wall)
    ? snapToGrid(target, grid)
    : round3(target);
  const angle = wallAngleDeg(wall);
  const centre = wallCentre(wall);
  const rad = (angle * Math.PI) / 180;
  const halfX = (Math.cos(rad) * length) / 2;
  const halfY = (-Math.sin(rad) * length) / 2;
  const next: PresetWall = {
    ...wall,
    x1: round3(centre.x - halfX),
    y1: round3(centre.y - halfY),
    x2: round3(centre.x + halfX),
    y2: round3(centre.y + halfY),
  };
  return replaceWall(document, {
    ...next,
    openings: fitOpeningsToWall(next, next.openings ?? []),
  });
}

/** Change a wall's thickness. */
export function setWallThickness(
  document: PresetDocument,
  wallId: string,
  thicknessMm: number,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  const fallback = document.walls?.internalThicknessMm ?? 115;
  return replaceWall(document, {
    ...wall,
    thicknessMm: clampWallThickness(thicknessMm, fallback),
  });
}

/** Set the height a partition is built to, or clear it back to the ceiling. */
export function setWallHeight(
  document: PresetDocument,
  wallId: string,
  heightMm: number | null,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  if (heightMm === null || !Number.isFinite(heightMm) || heightMm <= 0) {
    const { heightMm: _drop, ...rest } = wall;
    return replaceWall(document, rest);
  }
  return replaceWall(document, {
    ...wall,
    heightMm: Math.min(20000, Math.max(300, roundMm(heightMm))),
  });
}

/** Take a wall out, with whatever was hung on it. */
export function removeWall(
  document: PresetDocument,
  wallId: string,
): PresetDocument {
  const partitions = (document.partitions ?? []).filter(
    (wall) => wall.id !== wallId,
  );
  return { ...document, partitions };
}

/** The width a new opening gets when none is given, by what it is. */
export function defaultOpeningWidthMm(category: WallOpeningCategory): number {
  if (category === "window") return 1200;
  if (category === "opening") return 900;
  return 900;
}

/** The span an opening occupies on its wall, in millimetres. */
export function openingSpan(opening: PresetWallOpening): {
  from: number;
  to: number;
} {
  const width = Math.max(WALL_OPENING_MIN_MM, roundMm(opening.widthMm));
  return { from: opening.offsetMm, to: opening.offsetMm + width };
}

/** Do two openings on the same wall ask for the same piece of it? */
export function openingsOverlap(
  a: PresetWallOpening,
  b: PresetWallOpening,
): boolean {
  const first = openingSpan(a);
  const second = openingSpan(b);
  return first.from < second.to - EPS && second.from < first.to - EPS;
}

/** The longest an opening on this wall may be, nibs included. */
export function maxOpeningWidthMm(wall: PresetWall): number {
  // A door or window frame is straight: it cannot be set in a curved piece.
  if (wallArc(wall)) return 0;
  return Math.max(0, wallLengthMm(wall) - 2 * WALL_OPENING_NIB_MM);
}

/**
 * Hold an opening to its wall: inside the nibs, and clear of its neighbours.
 *
 * Where the asked-for position would overlap another opening, the opening is
 * pushed against the neighbour instead of being refused, so a drag slides along
 * the wall and stops at the door rather than jumping back.
 */
export function clampOpeningOffset(
  wall: PresetWall,
  opening: Pick<PresetWallOpening, "widthMm" | "offsetMm">,
  others: readonly PresetWallOpening[],
): number {
  const length = wallLengthMm(wall);
  const maxWidth = length - 2 * WALL_OPENING_NIB_MM;
  // A wall too short to hold an opening with a nib at each end holds none:
  // better to say so than to cut away the pier the wall needs to stand on.
  if (maxWidth < WALL_OPENING_MIN_MM) return -1;
  const width = Math.min(
    Math.max(WALL_OPENING_MIN_MM, roundMm(opening.widthMm)),
    maxWidth,
  );
  const lowest = WALL_OPENING_NIB_MM;
  const highest = Math.max(lowest, length - width - WALL_OPENING_NIB_MM);
  let offset = Math.min(highest, Math.max(lowest, roundMm(opening.offsetMm)));

  // Every stretch of wall still free, between the nibs and the neighbours,
  // with a millimetre between openings. A single pass that slid past one
  // neighbour could land on the one before it, so the nearest free place is
  // chosen from all of them at once.
  const spans = others
    .map((other) => openingSpan(other))
    .sort((a, b) => a.from - b.from);
  let best: number | null = null;
  const consider = (from: number, to: number) => {
    if (from > to) return;
    const candidate = Math.min(to, Math.max(from, offset));
    if (
      best === null ||
      Math.abs(candidate - offset) < Math.abs(best - offset)
    ) {
      best = candidate;
    }
  };
  let gapStart = lowest;
  for (const span of spans) {
    consider(gapStart, Math.min(highest, span.from - 1 - width));
    gapStart = Math.max(gapStart, span.to + 1);
  }
  consider(gapStart, highest);
  if (best === null) return -1; // No room on this wall for another opening.
  offset = best;
  return offset;
}

/**
 * Keep every opening on a wall inside it, after the wall itself has changed.
 * An opening that no longer fits is dropped rather than left hanging off the
 * end; the caller is told by the count coming back shorter.
 */
export function fitOpeningsToWall(
  wall: PresetWall,
  openings: readonly PresetWallOpening[],
): PresetWallOpening[] {
  const length = wallLengthMm(wall);
  const kept: PresetWallOpening[] = [];
  for (const opening of openings) {
    const maxWidth = length - 2 * WALL_OPENING_NIB_MM;
    if (maxWidth < WALL_OPENING_MIN_MM) continue;
    const width = Math.min(
      Math.max(WALL_OPENING_MIN_MM, opening.widthMm),
      maxWidth,
    );
    const candidate: PresetWallOpening = {
      ...opening,
      widthMm: roundMm(width),
      offsetMm: opening.offsetMm,
    };
    const offset = clampOpeningOffset(wall, candidate, kept);
    if (offset < 0) continue;
    kept.push({ ...candidate, offsetMm: offset });
  }
  return kept;
}

/** Cut a door, window or plain opening into a wall. */
export function addWallOpening(
  document: PresetDocument,
  wallId: string,
  request: {
    category?: WallOpeningCategory;
    widthMm?: number;
    heightMm?: number;
    offsetMm?: number;
    sillMm?: number;
    label?: string;
    hinge?: "start" | "end";
    swing?: "in" | "out";
    style?: OpeningStyle;
  } = {},
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  const category = request.category ?? "door";
  const maxWidth = maxOpeningWidthMm(wall);
  if (maxWidth < WALL_OPENING_MIN_MM) return document;
  const width = Math.min(
    Math.max(
      WALL_OPENING_MIN_MM,
      roundMm(request.widthMm ?? defaultOpeningWidthMm(category)),
    ),
    maxWidth,
  );
  const existing = wall.openings ?? [];
  const wanted =
    request.offsetMm ??
    // No place given: the middle of the wall, then the first free slot.
    Math.round((wallLengthMm(wall) - width) / 2);
  const offset = clampOpeningOffset(
    wall,
    { widthMm: width, offsetMm: wanted },
    existing,
  );
  if (offset < 0) return document;

  const opening: PresetWallOpening = {
    id: nextWallOpeningId(existing),
    category,
    widthMm: width,
    offsetMm: offset,
    ...(request.heightMm && request.heightMm > 0
      ? { heightMm: roundMm(request.heightMm) }
      : {}),
    ...(request.sillMm !== undefined
      ? { sillMm: roundMm(request.sillMm) }
      : {}),
    ...(request.label ? { label: request.label } : {}),
    ...(request.hinge ? { hinge: request.hinge } : {}),
    ...(request.swing ? { swing: request.swing } : {}),
    ...(request.style ? { style: request.style } : {}),
  };
  return replaceWall(document, {
    ...wall,
    openings: [...existing, opening],
  });
}

/** Slide an opening along its wall. */
export function moveWallOpening(
  document: PresetDocument,
  wallId: string,
  openingId: string,
  offsetMm: number,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  const existing = wall.openings ?? [];
  const opening = existing.find((entry) => entry.id === openingId);
  if (!opening) return document;
  const others = existing.filter((entry) => entry.id !== openingId);
  const offset = clampOpeningOffset(wall, { ...opening, offsetMm }, others);
  if (offset < 0 || offset === opening.offsetMm) return document;
  return replaceWall(document, {
    ...wall,
    openings: existing.map((entry) =>
      entry.id === openingId ? { ...entry, offsetMm: offset } : entry,
    ),
  });
}

/** Widen or narrow an opening, keeping it on the wall. */
export function setWallOpeningWidth(
  document: PresetDocument,
  wallId: string,
  openingId: string,
  widthMm: number,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  const existing = wall.openings ?? [];
  const opening = existing.find((entry) => entry.id === openingId);
  if (!opening) return document;
  const maxWidth = maxOpeningWidthMm(wall);
  const width = Math.min(
    Math.max(WALL_OPENING_MIN_MM, roundMm(widthMm)),
    maxWidth,
  );
  const others = existing.filter((entry) => entry.id !== openingId);
  const offset = clampOpeningOffset(
    wall,
    { ...opening, widthMm: width },
    others,
  );
  if (offset < 0) return document;
  return replaceWall(document, {
    ...wall,
    openings: existing.map((entry) =>
      entry.id === openingId
        ? { ...entry, widthMm: width, offsetMm: offset }
        : entry,
    ),
  });
}

/** Take an opening out of a wall. */
export function removeWallOpening(
  document: PresetDocument,
  wallId: string,
  openingId: string,
): PresetDocument {
  const wall = findWall(document, wallId);
  if (!wall) return document;
  return replaceWall(document, {
    ...wall,
    openings: (wall.openings ?? []).filter((entry) => entry.id !== openingId),
  });
}

/** Every wall and opening problem the document has, in the studio's own voice. */
export function wallIssues(
  document: PresetDocument,
  rooms: readonly PresetRoom[] = document.rooms,
): PresetIssue[] {
  const issues: PresetIssue[] = [];
  const walls = document.partitions ?? [];
  if (walls.length === 0) return issues;

  const bounds = roomBoundsOf(rooms);
  const shared = partitionSharedSpans(rooms, walls);
  for (const wall of walls) {
    const length = wallLengthMm(wall);
    const sharedMm = Math.round(
      (shared.get(wall.id) ?? []).reduce(
        (total, [lo, hi]) => total + hi - lo,
        0,
      ) * 1000,
    );
    if (sharedMm > 0) {
      issues.push({
        level: "warning",
        code: "wall-on-wall",
        message:
          sharedMm >= length - 1
            ? "A wall is drawn on top of another wall, so it is the same wall. It is priced once; remove the copy if you did not mean to draw it."
            : `${sharedMm} mm of a wall runs along another wall. That stretch is one wall and is priced once.`,
        roomIds: [wall.id],
      });
    }
    if (length < WALL_MIN_LENGTH_M * 1000 - 1) {
      issues.push({
        level: "warning",
        code: "wall-too-short",
        message: `A wall is ${length} mm long, shorter than the ${Math.round(
          WALL_MIN_LENGTH_M * 1000,
        )} mm a wall can be built at. Lengthen it or remove it.`,
        roomIds: [wall.id],
      });
    }
    if (bounds && !segmentTouchesBox(wall, bounds)) {
      issues.push({
        level: "warning",
        code: "wall-outside",
        message:
          "A wall stands outside the building. Move it onto the plan, or remove it.",
        roomIds: [wall.id],
      });
    } else if (bounds && !wallEndsInsideBox(wall, bounds)) {
      // Only the middle used to be looked at, so a wall lengthened or turned
      // until it ran out past the building passed (audit 2026-12-15, item 24).
      issues.push({
        level: "warning",
        code: "wall-past-building",
        message:
          "A wall runs out past the building. Shorten it or move its end back onto the plan.",
        roomIds: [wall.id],
      });
    }
    const openings = wall.openings ?? [];
    for (let i = 0; i < openings.length; i += 1) {
      const opening = openings[i];
      if (
        opening.offsetMm < 0 ||
        opening.offsetMm + opening.widthMm > length + 1
      ) {
        issues.push({
          level: "error",
          code: "wall-opening-too-wide",
          message: `An opening is ${opening.widthMm} mm wide on a ${length} mm wall, so it runs off the end. Narrow it or widen the wall.`,
          roomIds: [wall.id],
        });
      }
      for (let j = i + 1; j < openings.length; j += 1) {
        if (openingsOverlap(opening, openings[j])) {
          issues.push({
            level: "error",
            code: "wall-opening-overlap",
            message:
              "Two openings share the same piece of a wall. Move one along.",
            roomIds: [wall.id],
          });
        }
      }
    }
  }
  return issues;
}

/** The rooms on the floor a wall stands on. */
function roomsOnWallFloor(
  document: PresetDocument,
  wall: Pick<PresetWall, "floor">,
): PresetRoom[] {
  const floor = Math.max(0, Math.trunc(wall.floor ?? 0));
  return document.rooms.filter(
    (room) => Math.max(0, Math.trunc(room.floor ?? 0)) === floor,
  );
}

function roomBoundsOf(
  rooms: readonly PresetRoom[],
): { x: number; y: number; w: number; h: number } | null {
  if (rooms.length === 0) return null;
  const boxes = rooms.map((room) => roomBounds(room));
  const xs = boxes.flatMap((box) => [box.x, box.x + box.w]);
  const ys = boxes.flatMap((box) => [box.y, box.y + box.h]);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

/** Do both ends of the wall stand on the building's footprint box? */
function wallEndsInsideBox(
  wall: PresetWall,
  box: { x: number; y: number; w: number; h: number },
): boolean {
  const tolerance = 0.025;
  const inside = (x: number, y: number) =>
    x >= box.x - tolerance &&
    x <= box.x + box.w + tolerance &&
    y >= box.y - tolerance &&
    y <= box.y + box.h + tolerance;
  return inside(wall.x1, wall.y1) && inside(wall.x2, wall.y2);
}

/** Does any part of the wall stand over the building's footprint box? */
function segmentTouchesBox(
  wall: PresetWall,
  box: { x: number; y: number; w: number; h: number },
): boolean {
  const within = (value: number, low: number, high: number) =>
    value >= low - 0.05 && value <= high + 0.05;
  const points = [
    { x: wall.x1, y: wall.y1 },
    { x: wall.x2, y: wall.y2 },
    wallCentre(wall),
  ];
  return points.some(
    (point) =>
      within(point.x, box.x, box.x + box.w) &&
      within(point.y, box.y, box.y + box.h),
  );
}

/** The wall a point was pressed on, so a tap picks the wall under the finger. */
export function wallAt(
  walls: readonly PresetWall[],
  point: Point,
  toleranceM: number,
): PresetWall | null {
  let best: { wall: PresetWall; distance: number } | null = null;
  for (const wall of walls) {
    const distance = distanceToWall(wall, point);
    if (distance <= toleranceM && (!best || distance < best.distance)) {
      best = { wall, distance };
    }
  }
  return best?.wall ?? null;
}

/** How far a point is from a wall's centre line (true arc distance when curved). */
export function distanceToWall(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2" | "sagittaMm">,
  point: Point,
): number {
  const arc = wallArc(wall);
  if (arc) {
    // Exact shortest distance to a circular arc: if the radial angle from the
    // arc centre lies within the swept span, the closest point is on the arc;
    // otherwise it is one of the two endpoints.
    const aStart = Math.atan2(wall.y1 - arc.centre.y, wall.x1 - arc.centre.x);
    const aPoint = Math.atan2(point.y - arc.centre.y, point.x - arc.centre.x);
    const twoPi = Math.PI * 2;
    const rawDelta =
      arc.sweepFlag === 1
        ? (((aPoint - aStart) % twoPi) + twoPi) % twoPi
        : (((aStart - aPoint) % twoPi) + twoPi) % twoPi;
    if (rawDelta <= arc.sweepRad + 1e-9) {
      const radial = Math.hypot(point.x - arc.centre.x, point.y - arc.centre.y);
      return Math.abs(radial - arc.radiusM);
    }
    return Math.min(
      Math.hypot(point.x - wall.x1, point.y - wall.y1),
      Math.hypot(point.x - wall.x2, point.y - wall.y2),
    );
  }
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const lengthSq = dx * dx + dy * dy;
  if (lengthSq < EPS) {
    return Math.hypot(point.x - wall.x1, point.y - wall.y1);
  }
  const t = Math.min(
    1,
    Math.max(
      0,
      ((point.x - wall.x1) * dx + (point.y - wall.y1) * dy) / lengthSq,
    ),
  );
  return Math.hypot(point.x - (wall.x1 + t * dx), point.y - (wall.y1 + t * dy));
}

/** A point a fraction of the way along a wall, 0 at its start and 1 at its end. */
export function pointAlongWall(wall: PresetWall, t: number): Point {
  return {
    x: round3(wall.x1 + (wall.x2 - wall.x1) * t),
    y: round3(wall.y1 + (wall.y2 - wall.y1) * t),
  };
}

/* ------------------------------------------------------------------------- *
 * Two walls that sit in line are one wall.
 *
 * A draughtsman draws a screen in two passes: the first half, then the second,
 * or a nib that ends where a longer screen begins. To the person building it
 * that is one wall, with one thickness, one finish and one line in the
 * schedule, so the drawing is allowed to say so. The join keeps every opening
 * where it sits on the finished run, and refuses rather than guesses when the
 * two walls are not the same wall: a different thickness, a different height, a
 * gap between them, or a run past the length a single wall may be.
 * ------------------------------------------------------------------------- */

/** How close two ends must be to count as touching, in metres. */
export const WALL_JOIN_TOLERANCE_M = 0.001;

export interface WallJoin {
  /** The wall that survived, carrying the merged run. */
  keptId: string;
  /** The wall that was folded into it. */
  absorbedId: string;
  lengthMm: number;
  /**
   * Openings that could not sit on the joined run with a nib at each end, so
   * they were dropped rather than left hanging off the wall.
   */
  droppedOpenings?: number;
}

export interface WallJoinRefusal {
  wallIds: [string, string];
  reason: string;
}

export interface WallJoinResult {
  document: PresetDocument;
  joined: WallJoin[];
  refused: WallJoinRefusal[];
}

/** The unit direction of a wall, and its length. */
function wallVector(wall: PresetWall): {
  ux: number;
  uy: number;
  length: number;
} {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  const length = Math.hypot(dx, dy);
  if (length < EPS) return { ux: 0, uy: 0, length: 0 };
  return { ux: dx / length, uy: dy / length, length };
}

/**
 * Whether two walls lie on one line and meet, so they are one wall.
 *
 * Same floor, same line within a millimetre, and their runs touching or
 * overlapping. A gap, a parallel offset, or a turn all answer no.
 */
export function wallsInLine(a: PresetWall, b: PresetWall): boolean {
  if ((a.floor ?? 0) !== (b.floor ?? 0)) return false;
  // Curved pieces are never one straight run.
  if (wallArc(a) || wallArc(b)) return false;
  const first = wallVector(a);
  const second = wallVector(b);
  if (first.length < EPS || second.length < EPS) return false;
  // Parallel to within a tenth of a degree, in both directions.
  const cross = Math.abs(first.ux * second.uy - first.uy * second.ux);
  if (cross > 0.0017) return false;
  // The second wall's ends must sit on the first wall's line.
  for (const point of [
    { x: b.x1, y: b.y1 },
    { x: b.x2, y: b.y2 },
  ]) {
    const dx = point.x - a.x1;
    const dy = point.y - a.y1;
    const across = Math.abs(dx * first.uy - dy * first.ux);
    if (across > WALL_JOIN_TOLERANCE_M) return false;
  }
  // And their runs must meet: overlapping, or touching end to end.
  const along = (point: { x: number; y: number }) =>
    (point.x - a.x1) * first.ux + (point.y - a.y1) * first.uy;
  const aFrom = 0;
  const aTo = first.length;
  const bFrom = Math.min(
    along({ x: b.x1, y: b.y1 }),
    along({ x: b.x2, y: b.y2 }),
  );
  const bTo = Math.max(
    along({ x: b.x1, y: b.y1 }),
    along({ x: b.x2, y: b.y2 }),
  );
  const gap = Math.max(aFrom, bFrom) - Math.min(aTo, bTo);
  return gap <= WALL_JOIN_TOLERANCE_M;
}

/**
 * The height a wall is built to, in millimetres.
 *
 * A wall with no stated height is built to the ceiling of the rooms on its
 * floor, so "3 m by the room" and "3000 mm by hand" are the same wall. Comparing
 * the raw fields instead refused that pair as different heights.
 */
export function resolvedWallHeightMm(
  document: PresetDocument,
  wall: PresetWall,
): number {
  if (wall.heightMm && wall.heightMm > 0) return roundMm(wall.heightMm);
  const floor = wall.floor ?? 0;
  const ceilings = document.rooms
    .filter((room) => floorOf(room) === floor)
    .map((room) => room.ceilingM)
    .filter((value) => Number.isFinite(value) && value > 0);
  if (ceilings.length === 0) return 3000;
  return roundMm(Math.max(...ceilings) * 1000);
}

interface MergeOutcome {
  wall: PresetWall;
  /** Openings that could not sit on the joined run with a nib at each end. */
  droppedOpenings: number;
}

/**
 * The one wall two in-line walls make, with what it cost to make it.
 *
 * Openings are placed on the drawing by their own wall's direction and then
 * measured along the finished run, so a wall dragged from its far end keeps its
 * door where the door is. An opening that cannot sit on the joined run with a
 * nib at each end is dropped and counted, never clamped into the nib.
 */
function mergeWallsInLineDetailed(
  a: PresetWall,
  b: PresetWall,
): MergeOutcome | null {
  if (!wallsInLine(a, b)) return null;
  const axis = wallVector(a);
  const along = (point: { x: number; y: number }) =>
    (point.x - a.x1) * axis.ux + (point.y - a.y1) * axis.uy;
  const projections = [
    along({ x: a.x1, y: a.y1 }),
    along({ x: a.x2, y: a.y2 }),
    along({ x: b.x1, y: b.y1 }),
    along({ x: b.x2, y: b.y2 }),
  ];
  const from = Math.min(...projections);
  const to = Math.max(...projections);
  const lengthM = to - from;
  if (lengthM <= WALL_JOIN_TOLERANCE_M) return null;
  if (lengthM > WALL_MAX_LENGTH_M + EPS) return null;

  const start = {
    x: round3(a.x1 + axis.ux * from),
    y: round3(a.y1 + axis.uy * from),
  };
  const end = {
    x: round3(a.x1 + axis.ux * to),
    y: round3(a.y1 + axis.uy * to),
  };

  const lengthMm = roundMm(lengthM * 1000);
  const openings: PresetWallOpening[] = [];
  let droppedOpenings = 0;
  for (const wall of [a, b]) {
    const own = wallVector(wall);
    // A wall drawn the other way round: its near edge is the joined run's far
    // edge, its start hinge is the run's end hinge, and its inside face is the
    // run's outside face. Measuring the near edge as-is moved a door by its own
    // width and hung it on the wrong jamb (2026-12-17).
    const reversed = own.ux * axis.ux + own.uy * axis.uy < 0;
    for (const opening of wall.openings ?? []) {
      // Where the opening's near edge sits on the drawing, then where that is
      // on the finished run.
      const edge = {
        x: wall.x1 + own.ux * (opening.offsetMm / 1000),
        y: wall.y1 + own.uy * (opening.offsetMm / 1000),
      };
      const widthMm = Math.max(WALL_OPENING_MIN_MM, roundMm(opening.widthMm));
      const offsetMm =
        roundMm((along(edge) - from) * 1000) - (reversed ? widthMm : 0);
      const fits =
        offsetMm >= WALL_OPENING_NIB_MM &&
        offsetMm + widthMm <= lengthMm - WALL_OPENING_NIB_MM;
      if (!fits) {
        droppedOpenings += 1;
        continue;
      }
      const kept: PresetWallOpening = { ...opening, widthMm, offsetMm };
      if (reversed) {
        if (opening.hinge) {
          kept.hinge = opening.hinge === "start" ? "end" : "start";
        }
        if (opening.category === "door" || opening.swing) {
          kept.swing = (opening.swing ?? "in") === "in" ? "out" : "in";
        }
      }
      if (openings.some((other) => openingsOverlap(other, kept))) {
        droppedOpenings += 1;
        continue;
      }
      openings.push(kept);
    }
  }

  return {
    droppedOpenings,
    wall: {
      id: a.id,
      x1: start.x,
      y1: start.y,
      x2: end.x,
      y2: end.y,
      ...(a.thicknessMm !== undefined ? { thicknessMm: a.thicknessMm } : {}),
      ...(a.heightMm !== undefined ? { heightMm: a.heightMm } : {}),
      ...((a.floor ?? 0) !== 0 ? { floor: a.floor } : {}),
      ...((a.note ?? b.note) ? { note: a.note ?? b.note } : {}),
      ...(openings.length > 0 ? { openings } : {}),
    },
  };
}

/** The one wall two in-line walls make, or null when they cannot be one wall. */
export function mergeWallsInLine(
  a: PresetWall,
  b: PresetWall,
): PresetWall | null {
  return mergeWallsInLineDetailed(a, b)?.wall ?? null;
}

/**
 * Join the walls in line, either across the drawing or only around one wall.
 *
 * The run is repeated until nothing else joins, so three walls in line become
 * one. A pair that cannot be one wall is reported with the reason instead of
 * being forced, because a refusal a draughtsman can read is worth more than a
 * wall that quietly changed thickness.
 */
function runJoins(
  document: PresetDocument,
  involves: (wall: PresetWall) => boolean,
): WallJoinResult {
  let current = document;
  const joined: WallJoin[] = [];
  const refused: WallJoinRefusal[] = [];
  const seenRefusals = new Set<string>();

  for (let pass = 0; pass < 20; pass += 1) {
    const walls = current.partitions ?? [];
    let mergedThisPass = false;

    for (let i = 0; i < walls.length && !mergedThisPass; i += 1) {
      for (let j = i + 1; j < walls.length && !mergedThisPass; j += 1) {
        const a = walls[i];
        const b = walls[j];
        if (!involves(a) && !involves(b)) continue;
        if (!wallsInLine(a, b)) continue;

        const refusalKey = `${a.id}|${b.id}`;
        const refuse = (reason: string) => {
          if (seenRefusals.has(refusalKey)) return;
          seenRefusals.add(refusalKey);
          refused.push({ wallIds: [a.id, b.id], reason });
        };

        if (
          Math.abs(wallThicknessM(current, a) - wallThicknessM(current, b)) >
          EPS
        ) {
          refuse("The two walls are built at different thicknesses.");
          continue;
        }
        if (
          Math.abs(
            resolvedWallHeightMm(current, a) - resolvedWallHeightMm(current, b),
          ) > 1
        ) {
          refuse("The two walls are built to different heights.");
          continue;
        }

        const outcome = mergeWallsInLineDetailed(a, b);
        if (!outcome) {
          refuse(
            `The joined wall would be longer than ${WALL_MAX_LENGTH_M} m.`,
          );
          continue;
        }

        current = {
          ...current,
          partitions: [
            ...walls.filter((wall) => wall.id !== a.id && wall.id !== b.id),
            outcome.wall,
          ],
        };
        joined.push({
          keptId: outcome.wall.id,
          absorbedId: b.id,
          lengthMm: wallLengthMm(outcome.wall),
          ...(outcome.droppedOpenings > 0
            ? { droppedOpenings: outcome.droppedOpenings }
            : {}),
        });
        mergedThisPass = true;
      }
    }

    if (!mergedThisPass) break;
  }

  return { document: current, joined, refused };
}

/** Join every pair of walls in line anywhere on the drawing. */
export function joinWallsInLine(document: PresetDocument): WallJoinResult {
  return runJoins(document, () => true);
}

/**
 * Join one wall with the walls in line with it, and leave the rest of the
 * drawing alone. This is what the inspector offers: a draughtsman who selects a
 * screen means that screen, not every pair on the floor.
 */
export function joinWallWithNeighbours(
  document: PresetDocument,
  wallId: string,
): WallJoinResult {
  return runJoins(
    document,
    // The surviving wall keeps the chosen id, so following the id follows the
    // run as it grows through its neighbours.
    (wall) => wall.id === wallId,
  );
}
