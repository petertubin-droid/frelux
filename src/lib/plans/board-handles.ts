/**
 * Where the board draws an outer wall's grab handle and its length label.
 *
 * Every outer wall has a handle at its middle. A selected room has an edge grip
 * at the middle of each of its sides too, so on any outer room the two landed
 * on the same spot: the wall handle, drawn on top, hid the grip and took the
 * press meant for it. On a phone, where both are a finger wide, the room's own
 * grips were all but unreachable. The handle now steps along its wall, clear of
 * the grips, and the length label sits outside the wall, clear of the handle.
 */
import type { OutlineSegment, PresetRoom } from "./preset-document";

export interface BoardPoint {
  x: number;
  y: number;
}

const EPS = 1e-6;

function inside(point: BoardPoint, rooms: PresetRoom[]): boolean {
  return rooms.some(
    (room) =>
      point.x > room.x + EPS &&
      point.x < room.x + room.w - EPS &&
      point.y > room.y + EPS &&
      point.y < room.y + room.h - EPS,
  );
}

/**
 * Which way is outside, across a wall of the outline: +1 is towards larger x
 * (a vertical wall) or larger y (a horizontal one), -1 the other way. Tested
 * against the rooms themselves, so it holds for an L, a U or a courtyard, not
 * only for a rectangle drawn from the origin.
 */
export function outwardSide(
  segment: OutlineSegment,
  rooms: PresetRoom[],
): 1 | -1 {
  const mid = (segment.start + segment.end) / 2;
  const probe = Math.min(0.05, Math.max(0.001, segment.lengthM / 4));
  const at = (side: number): BoardPoint =>
    segment.axis === "vertical"
      ? { x: segment.at + side * probe, y: mid }
      : { x: mid, y: segment.at + side * probe };
  const plusInside = inside(at(1), rooms);
  const minusInside = inside(at(-1), rooms);
  if (plusInside && !minusInside) return -1;
  if (minusInside && !plusInside) return 1;
  // Not decidable from the rooms (a wall with no room behind it): the old
  // rule, outside is up and to the left at the origin, down and right elsewhere.
  return segment.at <= EPS ? -1 : 1;
}

/** A point `t` of the way along a wall, 0 at its start and 1 at its end. */
export function pointAlong(segment: OutlineSegment, t: number): BoardPoint {
  const along = segment.start + (segment.end - segment.start) * t;
  return segment.axis === "vertical"
    ? { x: segment.at, y: along }
    : { x: along, y: segment.at };
}

/** The middle first, then further out, symmetrically. */
const STEPS = [0.5, 0.25, 0.75, 0.35, 0.65, 0.15, 0.85];

/**
 * Where to draw a wall's handle: its middle, unless that is within `clearance`
 * of a point to keep clear (a selected room's grips), then the nearest place
 * along the wall that is clear. Null when nowhere on the wall is clear; the
 * wall is then short enough that the room's own edge grip does the same job.
 */
export function placeSegmentHandle(
  segment: OutlineSegment,
  keepClear: BoardPoint[],
  clearance: number,
): BoardPoint | null {
  for (const t of STEPS) {
    const point = pointAlong(segment, t);
    const clear = keepClear.every(
      (other) => Math.hypot(other.x - point.x, other.y - point.y) >= clearance,
    );
    if (clear) return point;
  }
  return null;
}

/** The eight grip centres of a room, corners and mid-sides. */
export function gripCentres(room: {
  x: number;
  y: number;
  w: number;
  h: number;
}): BoardPoint[] {
  const xs = [room.x, room.x + room.w / 2, room.x + room.w];
  const ys = [room.y, room.y + room.h / 2, room.y + room.h];
  const points: BoardPoint[] = [];
  for (const x of xs) {
    for (const y of ys) {
      if (x === xs[1] && y === ys[1]) continue;
      points.push({ x, y });
    }
  }
  return points;
}
