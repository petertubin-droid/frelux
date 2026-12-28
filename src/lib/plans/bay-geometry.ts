/**
 * Where a bay or bow window actually stands, in plan.
 *
 * One outline serves the 3D shell, the four elevations and the measured floor
 * area, so the three cannot disagree. The outline is given in the opening's
 * own frame first — `s` along the wall from the opening's start corner, `n`
 * out from the wall line — and then placed on the room's wall, turned with
 * the room when the room is turned.
 *
 * A splayed bay is the trapezium of `bayFloorAreaM2`: two cheeks running out
 * to the front light. When the window is narrower than two projections the
 * cheeks meet in a point (a triangle), as the area formula already assumes. A
 * bow is the circular segment on the window's width with the projection as its
 * rise, cut into straight facets for drawing.
 *
 * Pure geometry: no React, no DOM, no document imports, so the measuring code
 * can use it without an import cycle.
 */

import {
  bayFloorAreaM2,
  bayProjectionMm,
  isProjectingStyle,
  type OpeningStyle,
} from "./opening-styles";
import type { OpeningCategory } from "@/lib/estimation/openings";

export type BayWall = "north" | "south" | "east" | "west";

export interface BayOpeningLike {
  category: OpeningCategory;
  wall: BayWall;
  offsetMm: number;
  widthMm: number;
  style?: OpeningStyle;
  projectionMm?: number;
}

export interface BayRoomLike {
  x: number;
  y: number;
  w: number;
  h: number;
  rotationDeg?: number;
}

/** A point in the opening's own frame, metres: along the wall, out from it. */
export interface BayLocalPoint {
  s: number;
  n: number;
}

export interface PlanPoint {
  x: number;
  y: number;
}

/** Straight facets a bow is drawn with. */
export const BOW_FACETS = 6;

/** True for a placed bay or bow window. */
export function isBayOpening(opening: {
  category: OpeningCategory;
  style?: OpeningStyle;
}): boolean {
  return opening.category === "window" && isProjectingStyle(opening.style);
}

/**
 * The glazing line of a bay or bow in its own frame, from the wall at the
 * opening's start (s = 0) round to the wall at its end (s = width). Empty for
 * any other window or door.
 */
export function bayLocalOutline(
  opening: Pick<BayOpeningLike, "category" | "widthMm" | "style" | "projectionMm">,
  facets = BOW_FACETS,
): BayLocalPoint[] {
  if (!isBayOpening(opening)) return [];
  const p = bayProjectionMm(opening) / 1000;
  const w = Math.max(0, opening.widthMm) / 1000;
  if (!(p > 0) || !(w > 0)) return [];
  if (opening.style === "bay") {
    const c = Math.min(p, w / 2);
    const points: BayLocalPoint[] = [
      { s: 0, n: 0 },
      { s: c, n: p },
    ];
    if (w - 2 * c > 1e-9) points.push({ s: w - c, n: p });
    points.push({ s: w, n: 0 });
    return points;
  }
  // Bow: chord w, rise p. Circle centre sits on the centre line, r - p behind
  // the wall line.
  const r = (w * w) / (8 * p) + p / 2;
  const half = Math.asin(Math.min(1, w / (2 * r)));
  const count = Math.max(2, Math.round(facets));
  const points: BayLocalPoint[] = [];
  for (let i = 0; i <= count; i += 1) {
    const a = -half + (2 * half * i) / count;
    points.push({ s: w / 2 + r * Math.sin(a), n: r * Math.cos(a) - (r - p) });
  }
  // Pin the ends to the wall line exactly.
  points[0] = { s: 0, n: 0 };
  points[points.length - 1] = { s: w, n: 0 };
  return points;
}

/**
 * Turns the opening's own frame into plan coordinates on the room's wall.
 * North and south walls run west to east, east and west walls run north to
 * south (the Plan Studio opening convention); `n` points out of the room.
 * A turned room is turned about its centre, as the 3D shell turns it.
 */
export function bayFrame(
  room: BayRoomLike,
  opening: Pick<BayOpeningLike, "wall" | "offsetMm">,
): { toPlan: (point: BayLocalPoint) => PlanPoint; alongDeg: number } {
  const at = Math.max(0, opening.offsetMm ?? 0) / 1000;
  let origin: PlanPoint;
  let u: PlanPoint;
  let v: PlanPoint;
  switch (opening.wall) {
    case "north":
      origin = { x: room.x + at, y: room.y };
      u = { x: 1, y: 0 };
      v = { x: 0, y: -1 };
      break;
    case "south":
      origin = { x: room.x + at, y: room.y + room.h };
      u = { x: 1, y: 0 };
      v = { x: 0, y: 1 };
      break;
    case "west":
      origin = { x: room.x, y: room.y + at };
      u = { x: 0, y: 1 };
      v = { x: -1, y: 0 };
      break;
    case "east":
    default:
      origin = { x: room.x + room.w, y: room.y + at };
      u = { x: 0, y: 1 };
      v = { x: 1, y: 0 };
      break;
  }
  const raw = Number(room.rotationDeg ?? 0);
  const angle = Number.isFinite(raw) ? ((raw % 360) + 360) % 360 : 0;
  const rad = (angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const cx = room.x + room.w / 2;
  const cy = room.y + room.h / 2;
  const turn = (point: PlanPoint): PlanPoint =>
    angle === 0
      ? point
      : {
          x: cx + (point.x - cx) * cos - (point.y - cy) * sin,
          y: cy + (point.x - cx) * sin + (point.y - cy) * cos,
        };
  const uWorld = angle === 0 ? u : { x: u.x * cos - u.y * sin, y: u.x * sin + u.y * cos };
  return {
    toPlan: ({ s, n }) =>
      turn({ x: origin.x + u.x * s + v.x * n, y: origin.y + u.y * s + v.y * n }),
    alongDeg: (Math.atan2(uWorld.y, uWorld.x) * 180) / Math.PI,
  };
}

/** The bay's floor as a closed plan polygon (glazing line, closed along the wall). */
export function bayPlanPolygon(
  room: BayRoomLike,
  opening: BayOpeningLike,
): PlanPoint[] {
  const local = bayLocalOutline(opening);
  if (local.length < 3) return [];
  const { toPlan } = bayFrame(room, opening);
  return local.map(toPlan);
}

/** Shoelace area of a simple polygon, m². */
export function polygonAreaM2(points: PlanPoint[]): number {
  let twice = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    twice += a.x * b.y - b.x * a.y;
  }
  return Math.abs(twice) / 2;
}

/** A convex polygon clipped to an axis-aligned rectangle (Sutherland–Hodgman). */
export function clipToRect(
  points: PlanPoint[],
  rect: { minX: number; minY: number; maxX: number; maxY: number },
): PlanPoint[] {
  type Edge = { inside: (p: PlanPoint) => boolean; cut: (a: PlanPoint, b: PlanPoint) => PlanPoint };
  const atX = (x: number) => (a: PlanPoint, b: PlanPoint): PlanPoint => {
    const t = (x - a.x) / (b.x - a.x);
    return { x, y: a.y + (b.y - a.y) * t };
  };
  const atY = (y: number) => (a: PlanPoint, b: PlanPoint): PlanPoint => {
    const t = (y - a.y) / (b.y - a.y);
    return { x: a.x + (b.x - a.x) * t, y };
  };
  const edges: Edge[] = [
    { inside: (p) => p.x >= rect.minX, cut: atX(rect.minX) },
    { inside: (p) => p.x <= rect.maxX, cut: atX(rect.maxX) },
    { inside: (p) => p.y >= rect.minY, cut: atY(rect.minY) },
    { inside: (p) => p.y <= rect.maxY, cut: atY(rect.maxY) },
  ];
  let out = points;
  for (const edge of edges) {
    if (out.length === 0) break;
    const next: PlanPoint[] = [];
    for (let i = 0; i < out.length; i += 1) {
      const current = out[i];
      const previous = out[(i + out.length - 1) % out.length];
      const inCurrent = edge.inside(current);
      const inPrevious = edge.inside(previous);
      if (inCurrent) {
        if (!inPrevious) next.push(edge.cut(previous, current));
        next.push(current);
      } else if (inPrevious) {
        next.push(edge.cut(previous, current));
      }
    }
    out = next;
  }
  return out;
}

/**
 * The part of a bay's floor that lies outside a rectangle, m². The cost engine
 * prices a floor as one L × W rectangle, so only this part is floor it does not
 * already count.
 */
export function bayAreaOutsideM2(
  room: BayRoomLike,
  opening: BayOpeningLike,
  rect: { minX: number; minY: number; maxX: number; maxY: number },
): number {
  const polygon = bayPlanPolygon(room, opening);
  if (polygon.length < 3) return 0;
  const whole = polygonAreaM2(polygon);
  if (!(whole > 0)) return 0;
  const inside = polygonAreaM2(clipToRect(polygon, rect));
  // The facets of a bow cut a little off the true segment; the share outside
  // is taken from the facets and applied to the exact area.
  const share = Math.min(1, Math.max(0, (whole - inside) / whole));
  return bayFloorAreaM2(opening) * share;
}
