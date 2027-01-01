/**
 * Elastic room stretch geometry for Plan Studio.
 *
 * Lets any room (including porches, verandas, balconies, terraces, wet rooms,
 * bedrooms, stairs and corridors, with zero exemptions) expand part of a wall
 * or corner to close a gap or pocket against an adjacent room at any angle or
 * step without moving or overlapping the neighbor.
 *
 * Every operation uses exact polygon boolean ops (polygon-clipping):
 *   1. Build the mapped stretch region from two user points (left, right, up,
 *      down, up-left, up-right, down-left, down-right, or any diagonal angle).
 *   2. Subtract every non-nested sibling room on the same floor so the
 *      neighbor never moves and zero floor area is shared.
 *   3. Union the clipped patch into the target room's footprint polygon.
 *
 * Because unioned floor area, external perimeter, internal wall run, roofs,
 * and porch lean-tos all derive from roomCorners()/roomArea(), stretching
 * never double-counts or double-prices floor area, walls, or roofing.
 */

import polygonClipping from "polygon-clipping";
import type { PresetDocument, PresetRoom } from "./preset-document";

export interface StretchPoint {
  x: number;
  y: number;
}

export type StretchMode = "area" | "corner";

export type StretchDirection =
  | "Left"
  | "Right"
  | "Up"
  | "Down"
  | "Up-left"
  | "Up-right"
  | "Down-left"
  | "Down-right";

export interface StretchOptions {
  /** "area" maps the box between P1 and P2; "corner" pulls a diagonal wedge to P2. */
  mode?: StretchMode;
  /** Snap P1/P2 onto nearby room corners or wall faces within SNAP_TOLERANCE_M. */
  snap?: boolean;
  /** Minimum thickness / wall-span width in metres for collinear or corner pulls. */
  bandWidthM?: number;
}

export type StretchResult =
  | {
      ok: true;
      document: PresetDocument;
      direction: StretchDirection;
      addedAreaM2: number;
      clippedByNeighbor: boolean;
      summary: string;
    }
  | {
      ok: false;
      reason: string;
      direction: StretchDirection;
    };

type Ring = [number, number][];
type MultiPoly = Ring[][];

const SNAP_TOLERANCE_M = 0.15;
const MIN_AREA_M2 = 0.005;
const DEFAULT_BAND_M = 1.0;
const MIN_DIRECT_SPAN_M = 0.1;
const MAX_BRIDGE_GAP_M = 2.0;

const clean4 = (value: number): number => Math.round(value * 10000) / 10000;
const clean2 = (value: number): number => Math.round(value * 100) / 100;

export function hasCustomPolygon(
  room: Pick<PresetRoom, "polygon">,
): room is Pick<PresetRoom, "polygon"> & { polygon: StretchPoint[] } {
  return Array.isArray(room.polygon) && room.polygon.length >= 3;
}

/** Shoelace signed area (positive = clockwise in drawing y-down coordinates). */
export function polygonSignedArea(ring: readonly StretchPoint[]): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

export function polygonArea(ring: readonly StretchPoint[]): number {
  return Math.max(0, Math.abs(polygonSignedArea(ring)));
}

export function polygonPerimeter(ring: readonly StretchPoint[]): number {
  let total = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

export function polygonCentroid(ring: readonly StretchPoint[]): StretchPoint {
  if (ring.length === 0) return { x: 0, y: 0 };
  const area2 = polygonSignedArea(ring) * 2;
  if (Math.abs(area2) < 1e-8) {
    const sx = ring.reduce((acc, p) => acc + p.x, 0);
    const sy = ring.reduce((acc, p) => acc + p.y, 0);
    return { x: clean4(sx / ring.length), y: clean4(sy / ring.length) };
  }
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const cross = a.x * b.y - b.x * a.y;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  return {
    x: clean4(cx / (3 * area2)),
    y: clean4(cy / (3 * area2)),
  };
}

export function polygonBounds(ring: readonly StretchPoint[]): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  const xs = ring.map((p) => p.x);
  const ys = ring.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  return {
    x: clean4(minX),
    y: clean4(minY),
    w: clean4(Math.max(0, maxX - minX)),
    h: clean4(Math.max(0, maxY - minY)),
  };
}

function distToSegment(
  p: StretchPoint,
  a: StretchPoint,
  b: StretchPoint,
): { dist: number; closest: StretchPoint } {
  const vx = b.x - a.x;
  const vy = b.y - a.y;
  const lenSq = vx * vx + vy * vy;
  if (lenSq < 1e-12) {
    return { dist: Math.hypot(p.x - a.x, p.y - a.y), closest: { x: a.x, y: a.y } };
  }
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * vx + (p.y - a.y) * vy) / lenSq));
  const closest = { x: a.x + t * vx, y: a.y + t * vy };
  return { dist: Math.hypot(p.x - closest.x, p.y - closest.y), closest };
}

/**
 * Even-odd point-in-polygon supporting both convex and concave polygons.
 * Positive margin requires the point to be strictly inside (away from edges).
 * Negative margin treats points within |margin| of the boundary as inside.
 */
export function pointInPolygon(
  point: StretchPoint,
  ring: readonly StretchPoint[],
  margin = 0,
): boolean {
  if (ring.length < 3) return false;
  let minEdgeDist = Infinity;
  for (let i = 0; i < ring.length; i += 1) {
    const d = distToSegment(point, ring[i], ring[(i + 1) % ring.length]).dist;
    if (d < minEdgeDist) minEdgeDist = d;
  }
  if (margin < 0 && minEdgeDist <= -margin) return true;
  if (margin > 0 && minEdgeDist <= margin) return false;

  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    const crosses =
      a.y > point.y !== b.y > point.y &&
      point.x < ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y + 0) + a.x;
    if (crosses) inside = !inside;
  }
  return inside;
}

function toClosedRing(points: readonly StretchPoint[]): Ring {
  const closed: Ring = points.map((p) => [p.x, p.y]);
  if (closed.length > 0) {
    const first = closed[0];
    const last = closed[closed.length - 1];
    if (first[0] !== last[0] || first[1] !== last[1]) {
      closed.push([first[0], first[1]]);
    }
  }
  return closed;
}

function fromRing(ring: Ring): StretchPoint[] {
  const out: StretchPoint[] = [];
  for (const [x, y] of ring) {
    if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
    const pt = { x: clean4(x), y: clean4(y) };
    const prev = out[out.length - 1];
    if (!prev || Math.hypot(pt.x - prev.x, pt.y - prev.y) > 0.0005) {
      out.push(pt);
    }
  }
  if (
    out.length > 2 &&
    Math.hypot(
      out[0].x - out[out.length - 1].x,
      out[0].y - out[out.length - 1].y,
    ) <= 0.0005
  ) {
    out.pop();
  }
  return out;
}

/** Drop collinear intermediate vertices along straight wall runs. */
function simplifyRing(points: readonly StretchPoint[]): StretchPoint[] {
  const pts = [...points];
  let changed = true;
  while (changed && pts.length > 3) {
    changed = false;
    for (let i = 0; i < pts.length; i += 1) {
      const prev = pts[(i - 1 + pts.length) % pts.length];
      const curr = pts[i];
      const next = pts[(i + 1) % pts.length];
      const d = distToSegment(curr, prev, next).dist;
      if (d <= 0.0008) {
        pts.splice(i, 1);
        changed = true;
        break;
      }
    }
  }
  return pts;
}

export function normalizePolygonRing(
  raw: readonly StretchPoint[],
): StretchPoint[] | null {
  if (!Array.isArray(raw) || raw.length < 3) return null;
  const cleaned = fromRing(raw.map((p) => [p.x, p.y]));
  if (cleaned.length < 3) return null;
  const simplified = simplifyRing(cleaned);
  if (simplified.length < 3) return null;
  const area = polygonSignedArea(simplified);
  if (Math.abs(area) < MIN_AREA_M2) return null;
  // Positive signed area = clockwise in drawing y-down coordinates.
  return area < 0 ? simplified.reverse() : simplified;
}

function multiPolyArea(mp: MultiPoly): number {
  let total = 0;
  for (const poly of mp) {
    if (poly.length === 0) continue;
    total += polygonArea(fromRing(poly[0]));
    for (let h = 1; h < poly.length; h += 1) {
      total -= polygonArea(fromRing(poly[h]));
    }
  }
  return Math.max(0, total);
}

/** Exact overlap area in m² between any two polygons (convex or concave). */
export function polygonsOverlapArea(
  a: readonly StretchPoint[],
  b: readonly StretchPoint[],
): number {
  if (a.length < 3 || b.length < 3) return 0;
  try {
    const inter = polygonClipping.intersection(
      [toClosedRing(a)] as unknown as polygonClipping.Polygon,
      [toClosedRing(b)] as unknown as polygonClipping.Polygon,
    ) as unknown as MultiPoly;
    return multiPolyArea(inter);
  } catch {
    return 0;
  }
}

export function stretchDirectionLabel(
  from: StretchPoint,
  to: StretchPoint,
): StretchDirection {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
  if (angleDeg >= -22.5 && angleDeg < 22.5) return "Right";
  if (angleDeg >= 22.5 && angleDeg < 67.5) return "Down-right";
  if (angleDeg >= 67.5 && angleDeg < 112.5) return "Down";
  if (angleDeg >= 112.5 && angleDeg < 157.5) return "Down-left";
  if (angleDeg >= 157.5 || angleDeg < -157.5) return "Left";
  if (angleDeg >= -157.5 && angleDeg < -112.5) return "Up-left";
  if (angleDeg >= -112.5 && angleDeg < -67.5) return "Up";
  return "Up-right";
}

function getRoomRing(room: PresetRoom): StretchPoint[] {
  if (hasCustomPolygon(room)) {
    return room.polygon.map((p) => ({ x: clean4(p.x), y: clean4(p.y) }));
  }
  const cx = room.x + room.w / 2;
  const cy = room.y + room.h / 2;
  const hx = room.w / 2;
  const hy = room.h / 2;
  const corners = [
    { x: -hx, y: -hy },
    { x: hx, y: -hy },
    { x: hx, y: hy },
    { x: -hx, y: hy },
  ];
  const rawDeg = room.rotationDeg ?? 0;
  const deg = Number.isFinite(rawDeg) ? ((rawDeg % 360) + 360) % 360 : 0;
  if (deg === 0) {
    return corners.map((c) => ({ x: clean4(cx + c.x), y: clean4(cy + c.y) }));
  }
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return corners.map((c) => ({
    x: clean4(cx + c.x * cos - c.y * sin),
    y: clean4(cy + c.x * sin + c.y * cos),
  }));
}

export function translateRoomWithPolygon(
  room: PresetRoom,
  dx: number,
  dy: number,
): PresetRoom {
  if (dx === 0 && dy === 0) return room;
  const next: PresetRoom = {
    ...room,
    x: clean4(room.x + dx),
    y: clean4(room.y + dy),
  };
  if (hasCustomPolygon(room)) {
    next.polygon = room.polygon.map((p) => ({
      x: clean4(p.x + dx),
      y: clean4(p.y + dy),
    }));
  }
  return next;
}

export function rotateRoomWithPolygon(
  room: PresetRoom,
  nextDegrees: number,
): PresetRoom {
  const prevRaw = room.rotationDeg ?? 0;
  const prevDeg = Number.isFinite(prevRaw) ? ((prevRaw % 360) + 360) % 360 : 0;
  const normNext = Number.isFinite(nextDegrees)
    ? ((nextDegrees % 360) + 360) % 360
    : 0;
  if (!hasCustomPolygon(room)) {
    return { ...room, rotationDeg: Math.abs(normNext - 360) < 1e-9 ? 0 : normNext };
  }
  const deltaRad = ((normNext - prevDeg) * Math.PI) / 180;
  if (Math.abs(deltaRad) < 1e-9) return room;
  const centre = polygonCentroid(room.polygon);
  const cos = Math.cos(deltaRad);
  const sin = Math.sin(deltaRad);
  const rotated = room.polygon.map((p) => {
    const dx = p.x - centre.x;
    const dy = p.y - centre.y;
    return {
      x: clean4(centre.x + dx * cos - dy * sin),
      y: clean4(centre.y + dx * sin + dy * cos),
    };
  });
  const bounds = polygonBounds(rotated);
  return {
    ...room,
    ...bounds,
    rotationDeg: Math.abs(normNext - 360) < 1e-9 ? 0 : normNext,
    polygon: rotated,
  };
}

/** Snap a point to the nearest room corner or edge within SNAP_TOLERANCE_M. */
export function snapStretchPoint(
  point: StretchPoint,
  rooms: readonly PresetRoom[],
  tolerance = SNAP_TOLERANCE_M,
): StretchPoint {
  let bestCorner: StretchPoint | null = null;
  let bestCornerDist = tolerance;
  let bestEdge: StretchPoint | null = null;
  let bestEdgeDist = tolerance;

  for (const room of rooms) {
    const ring = getRoomRing(room);
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const dc = Math.hypot(point.x - a.x, point.y - a.y);
      if (dc <= bestCornerDist) {
        bestCornerDist = dc;
        bestCorner = { x: a.x, y: a.y };
      }
      const seg = distToSegment(point, a, b);
      if (seg.dist <= bestEdgeDist) {
        bestEdgeDist = seg.dist;
        bestEdge = seg.closest;
      }
    }
  }

  const chosen = bestCorner ?? bestEdge;
  return chosen ? { x: clean4(chosen.x), y: clean4(chosen.y) } : { x: clean4(point.x), y: clean4(point.y) };
}

/** Build the raw unclipped stretch polygon mapped by two points. */
export function buildStretchPatch(
  targetRing: readonly StretchPoint[],
  pointA: StretchPoint,
  pointB: StretchPoint,
  mode: StretchMode = "area",
  bandWidthM = DEFAULT_BAND_M,
): StretchPoint[] | null {
  const dx = pointB.x - pointA.x;
  const dy = pointB.y - pointA.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return null;

  if (mode === "corner") {
    // Anchor a wall span centered at the closest point on the target room edge
    // to pointA, then sweep that span directly toward pointB (works at any angle!).
    let bestSeg = { a: targetRing[0], b: targetRing[1], dist: Infinity, closest: targetRing[0] };
    for (let i = 0; i < targetRing.length; i += 1) {
      const a = targetRing[i];
      const b = targetRing[(i + 1) % targetRing.length];
      const seg = distToSegment(pointA, a, b);
      if (seg.dist < bestSeg.dist) {
        bestSeg = { a, b, dist: seg.dist, closest: seg.closest };
      }
    }
    const edgeLen = Math.hypot(bestSeg.b.x - bestSeg.a.x, bestSeg.b.y - bestSeg.a.y);
    if (edgeLen < 0.01) return null;
    const half = Math.min(edgeLen / 2, Math.max(0.25, bandWidthM / 2));
    const ux = (bestSeg.b.x - bestSeg.a.x) / edgeLen;
    const uy = (bestSeg.b.y - bestSeg.a.y) / edgeLen;
    const tCenter =
      (bestSeg.closest.x - bestSeg.a.x) * ux +
      (bestSeg.closest.y - bestSeg.a.y) * uy;
    const t0 = Math.max(0, Math.min(edgeLen - 2 * half, tCenter - half));
    const t1 = Math.min(edgeLen, t0 + Math.min(edgeLen, 2 * half));
    const pStart = { x: bestSeg.a.x + ux * t0, y: bestSeg.a.y + uy * t0 };
    const pEnd = { x: bestSeg.a.x + ux * t1, y: bestSeg.a.y + uy * t1 };

    // Project target B slightly perpendicular to the wall edge if collinear
    const nx = -uy;
    const ny = ux;
    const shiftX = dx;
    const shiftY = dy;
    let qStart = { x: pStart.x + shiftX, y: pStart.y + shiftY };
    let qEnd = { x: pEnd.x + shiftX, y: pEnd.y + shiftY };

    // If the two points lie almost strictly along the same edge, pull straight
    // to pointB symmetrically so the quad is never degenerate.
    if (Math.abs(shiftX * nx + shiftY * ny) < 0.05) {
      qStart = { x: pStart.x + nx * 0.5, y: pStart.y + ny * 0.5 };
      qEnd = { x: pEnd.x + nx * 0.5, y: pEnd.y + ny * 0.5 };
    }
    return normalizePolygonRing([pStart, pEnd, qEnd, qStart]);
  }

  // Default "area" mode: axis-aligned box mapped between pointA and pointB.
  // If user points almost straight left/right or up/down, inflate the thin axis
  // to bandWidthM so a 2-point directional pull always yields a usable band.
  let minX = Math.min(pointA.x, pointB.x);
  let maxX = Math.max(pointA.x, pointB.x);
  let minY = Math.min(pointA.y, pointB.y);
  let maxY = Math.max(pointA.y, pointB.y);

  if (maxX - minX < MIN_DIRECT_SPAN_M) {
    const mid = (minX + maxX) / 2;
    minX = mid - bandWidthM / 2;
    maxX = mid + bandWidthM / 2;
  }
  if (maxY - minY < MIN_DIRECT_SPAN_M) {
    const mid = (minY + maxY) / 2;
    minY = mid - bandWidthM / 2;
    maxY = mid + bandWidthM / 2;
  }

  return normalizePolygonRing([
    { x: clean4(minX), y: clean4(minY) },
    { x: clean4(maxX), y: clean4(minY) },
    { x: clean4(maxX), y: clean4(maxY) },
    { x: clean4(minX), y: clean4(maxY) },
  ]);
}

/** Build a slim connector strip between two nearby points if a mapped patch sits across a gap. */
function buildBridgeStrip(
  targetRing: readonly StretchPoint[],
  patchRing: readonly StretchPoint[],
  widthM = 0.6,
): StretchPoint[] | null {
  let bestDist = Infinity;
  let bestFrom = targetRing[0];
  let bestTo = patchRing[0];
  for (const pt of patchRing) {
    for (let i = 0; i < targetRing.length; i += 1) {
      const seg = distToSegment(pt, targetRing[i], targetRing[(i + 1) % targetRing.length]);
      if (seg.dist < bestDist) {
        bestDist = seg.dist;
        bestFrom = seg.closest;
        bestTo = pt;
      }
    }
  }
  if (bestDist > MAX_BRIDGE_GAP_M) return null;
  if (bestDist <= 0.02) {
    // Diagonal corner-to-corner touch: add a small chamfer collar centered on the
    // shared vertex so boolean union fuses both parts into one watertight room.
    const r = 0.2;
    return normalizePolygonRing([
      { x: clean4(bestFrom.x - r), y: clean4(bestFrom.y - r) },
      { x: clean4(bestFrom.x + r), y: clean4(bestFrom.y - r) },
      { x: clean4(bestFrom.x + r), y: clean4(bestFrom.y + r) },
      { x: clean4(bestFrom.x - r), y: clean4(bestFrom.y + r) },
    ]);
  }
  const ux = (bestTo.x - bestFrom.x) / bestDist;
  const uy = (bestTo.y - bestFrom.y) / bestDist;
  const nx = -uy * (widthM / 2);
  const ny = ux * (widthM / 2);
  // Extend slightly into both sides so boolean union fuses cleanly without hairline seams.
  const pad = 0.05;
  const a = { x: bestFrom.x - ux * pad, y: bestFrom.y - uy * pad };
  const b = { x: bestTo.x + ux * pad, y: bestTo.y + uy * pad };
  return normalizePolygonRing([
    { x: a.x + nx, y: a.y + ny },
    { x: b.x + nx, y: b.y + ny },
    { x: b.x - nx, y: b.y - ny },
    { x: a.x - nx, y: a.y - ny },
  ]);
}

/**
 * Stretches part of any room's wall or corner to cover the area mapped by
 * pointA -> pointB without moving or overlapping any neighboring room.
 */
export function stretchRoomByPoints(
  doc: PresetDocument,
  roomId: string,
  rawA: StretchPoint,
  rawB: StretchPoint,
  options: StretchOptions = {},
): StretchResult {
  const target = doc.rooms.find((r) => r.id === roomId);
  if (!target) {
    return {
      ok: false,
      reason: "Select a room first before stretching.",
      direction: stretchDirectionLabel(rawA, rawB),
    };
  }

  const mode = options.mode ?? "area";
  const snap = options.snap ?? true;
  const bandWidthM = Math.max(0.25, options.bandWidthM ?? DEFAULT_BAND_M);
  const floor = Math.max(0, Math.trunc(target.floor ?? 0));
  const sameFloor = doc.rooms.filter(
    (r) => Math.max(0, Math.trunc(r.floor ?? 0)) === floor,
  );
  const targetRing = getRoomRing(target);
  const targetArea = polygonArea(targetRing);

  const pointA = snap ? snapStretchPoint(rawA, sameFloor) : { x: clean4(rawA.x), y: clean4(rawA.y) };
  const pointB = snap ? snapStretchPoint(rawB, sameFloor) : { x: clean4(rawB.x), y: clean4(rawB.y) };
  const direction = stretchDirectionLabel(pointA, pointB);

  const rawPatch = buildStretchPatch(targetRing, pointA, pointB, mode, bandWidthM);
  if (!rawPatch) {
    return {
      ok: false,
      reason: "Pick two points at least 50 mm apart to map the area to stretch.",
      direction,
    };
  }

  // Build candidate addition (patch, plus optional bridge if the patch sits across a small gap).
  let addition: MultiPoly = [[toClosedRing(rawPatch)]];
  const initialUnion = polygonClipping.union(
    [toClosedRing(targetRing)] as unknown as polygonClipping.Polygon,
    addition[0] as unknown as polygonClipping.Polygon,
  ) as unknown as MultiPoly;
  if (initialUnion.length > 1) {
    const bridge = buildBridgeStrip(targetRing, rawPatch);
    if (bridge) {
      addition = polygonClipping.union(
        [toClosedRing(rawPatch)] as unknown as polygonClipping.Polygon,
        [toClosedRing(bridge)] as unknown as polygonClipping.Polygon,
      ) as unknown as MultiPoly;
    }
  }

  const rawAdditionArea = multiPolyArea(addition);

  // Subtract every non-nested sibling room on the same floor so neighbors NEVER
  // move, NEVER overlap, and NEVER get double-priced!
  const siblings = sameFloor.filter((r) => r.id !== target.id);
  let clipped = addition;
  let clippedByNeighbor = false;
  for (const sib of siblings) {
    const sibRing = getRoomRing(sib);
    const sibArea = polygonArea(sibRing);
    // Preserve nesting: if sibling strictly encloses target or sits strictly inside target, skip subtraction.
    const overlapTarget = polygonsOverlapArea(targetRing, sibRing);
    if (overlapTarget > Math.min(targetArea, sibArea) * 0.95) continue;

    try {
      const beforeArea = multiPolyArea(clipped);
      const next = polygonClipping.difference(
        clipped as unknown as polygonClipping.Geom,
        [toClosedRing(sibRing)] as unknown as polygonClipping.Polygon,
      ) as unknown as MultiPoly;
      const afterArea = multiPolyArea(next);
      if (beforeArea - afterArea > 0.002) clippedByNeighbor = true;
      clipped = next;
      if (clipped.length === 0) break;
    } catch {
      // Ignore rare numerical degeneracy on a sibling ring.
    }
  }

  const clippedArea = multiPolyArea(clipped);
  if (clipped.length === 0 || clippedArea < MIN_AREA_M2) {
    return {
      ok: false,
      reason:
        rawAdditionArea > MIN_AREA_M2
          ? "That mapped area is already covered by another room. Neighboring rooms are kept in place so nothing overlaps or double-prices."
          : "The mapped stretch area is too small to add.",
      direction,
    };
  }

  let unionResult: MultiPoly;
  try {
    unionResult = polygonClipping.union(
      [toClosedRing(targetRing)] as unknown as polygonClipping.Polygon,
      clipped as unknown as polygonClipping.Geom,
    ) as unknown as MultiPoly;
  } catch {
    return {
      ok: false,
      reason: "Could not join that stretch cleanly to the room. Try a slightly wider span.",
      direction,
    };
  }

  if (unionResult.length !== 1) {
    return {
      ok: false,
      reason:
        "Point 1 must start on or next to the room wall or corner so the stretched area stays connected.",
      direction,
    };
  }

  const normalized = normalizePolygonRing(fromRing(unionResult[0][0]));
  if (!normalized) {
    return {
      ok: false,
      reason: "Could not form a valid stretched room outline.",
      direction,
    };
  }

  const newArea = polygonArea(normalized);
  const addedAreaM2 = clean2(Math.max(0, newArea - targetArea));
  if (addedAreaM2 < 0.005) {
    return {
      ok: false,
      reason: "The mapped area is already inside this room or blocked by a neighbor.",
      direction,
    };
  }

  const bounds = polygonBounds(normalized);
  const nextDoc: PresetDocument = {
    ...doc,
    rooms: doc.rooms.map((room) =>
      room.id === target.id
        ? {
            ...room,
            x: bounds.x,
            y: bounds.y,
            w: bounds.w,
            h: bounds.h,
            rotationDeg: 0,
            polygon: normalized,
          }
        : room,
    ),
  };

  const name = target.name.trim() || "Room";
  const summary = `Stretched ${name} ${direction.toLowerCase()} by +${addedAreaM2.toFixed(2)} m²${clippedByNeighbor ? " (trimmed flush against neighbor, zero overlap)" : ""}.`;

  return {
    ok: true,
    document: nextDoc,
    direction,
    addedAreaM2,
    clippedByNeighbor,
    summary,
  };
}

/** Restores a stretched room back to its bounding rectangle. */
export function resetRoomShape(
  doc: PresetDocument,
  roomId: string,
): PresetDocument {
  return {
    ...doc,
    rooms: doc.rooms.map((room) => {
      if (room.id !== roomId || !room.polygon) return room;
      const bounds = polygonBounds(room.polygon);
      const rest: PresetRoom = { ...room, ...bounds };
      delete rest.polygon;
      return rest;
    }),
  };
}
