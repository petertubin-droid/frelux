/**
 * Wall runs measured from the drawing.
 *
 * A plan with push-outs and recesses has a longer outside wall than the
 * rectangle around it, and a builder pays for every metre of it. So the walls
 * are measured edge by edge: wherever an enclosed room's edge meets another
 * enclosed room on the same floor, that stretch is a partition (counted once,
 * though both rooms share it); wherever it meets nothing, or an open porch or
 * balcony, it is outside wall. Porches, verandas and balconies are open: they
 * have floor and a roof, not walls of their own.
 */

import type { PlacedRoom } from "./layout";

/** Open spaces carry no walls of their own. */
/**
 * Spaces open to the air: a balcony, veranda, sit-out, terrace or porch. They
 * have a floor and, where roofed, posts, but no walls of their own; the side
 * that meets the house is the house's wall.
 */
export const isOpenSpace = (spaceType: string | undefined) =>
  spaceType === "veranda" ||
  spaceType === "balcony" ||
  spaceType === "sitout" ||
  spaceType === "terrace" ||
  spaceType === "porch";

export interface WallSegment {
  axis: "h" | "v";
  /** The fixed coordinate: y for a horizontal edge, x for a vertical one. */
  at: number;
  from: number;
  to: number;
  /** Which way the outside lies, seen from the room. */
  outward: -1 | 1;
}

const EPS = 0.02;

/** The four edges of a room. */
export function roomEdges(room: PlacedRoom): WallSegment[] {
  return [
    { axis: "h", at: room.y, from: room.x, to: room.x + room.w, outward: -1 },
    {
      axis: "h",
      at: room.y + room.h,
      from: room.x,
      to: room.x + room.w,
      outward: 1,
    },
    { axis: "v", at: room.x, from: room.y, to: room.y + room.h, outward: -1 },
    {
      axis: "v",
      at: room.x + room.w,
      from: room.y,
      to: room.y + room.h,
      outward: 1,
    },
  ];
}

/** Subtract intervals from [from, to]; what is left, in order. */
function subtract(
  from: number,
  to: number,
  cuts: Array<[number, number]>,
): Array<[number, number]> {
  let pieces: Array<[number, number]> = [[from, to]];
  for (const [c0, c1] of cuts) {
    const next: Array<[number, number]> = [];
    for (const [p0, p1] of pieces) {
      if (c1 <= p0 + EPS || c0 >= p1 - EPS) {
        next.push([p0, p1]);
        continue;
      }
      if (c0 > p0 + EPS) next.push([p0, c0]);
      if (c1 < p1 - EPS) next.push([c1, p1]);
    }
    pieces = next;
  }
  return pieces.filter(([a, b]) => b - a > EPS);
}

/** The stretch of an edge that another room on the same floor covers. */
function cover(edge: WallSegment, other: PlacedRoom): [number, number] | null {
  const ownEdges = roomEdges(other).filter(
    (candidate) =>
      candidate.axis === edge.axis &&
      candidate.outward === -edge.outward &&
      Math.abs(candidate.at - edge.at) < EPS,
  );
  for (const candidate of ownEdges) {
    const a = Math.max(edge.from, candidate.from);
    const b = Math.min(edge.to, candidate.to);
    if (b - a > EPS) return [a, b];
  }
  return null;
}

/**
 * The outside stretches of one room's walls: the parts of its edges no other
 * enclosed room on its floor stands against. Windows go here.
 */
export function externalSegments(
  room: PlacedRoom,
  placed: PlacedRoom[],
): WallSegment[] {
  if (isOpenSpace(room.room.spaceType)) return [];
  const floor = room.floor ?? 0;
  const neighbours = placed.filter(
    (other) =>
      other !== room &&
      (other.floor ?? 0) === floor &&
      !isOpenSpace(other.room.spaceType),
  );
  const out: WallSegment[] = [];
  for (const edge of roomEdges(room)) {
    const cuts = neighbours
      .map((other) => cover(edge, other))
      .filter((c): c is [number, number] => c !== null);
    for (const [from, to] of subtract(edge.from, edge.to, cuts))
      out.push({ ...edge, from, to });
  }
  return out;
}

/** External and internal wall runs over every floor, in metres. */
export function measureWalls(placed: PlacedRoom[]): {
  externalM: number;
  internalM: number;
} {
  let external = 0;
  let shared = 0;
  for (const room of placed) {
    if (isOpenSpace(room.room.spaceType)) continue;
    const perimeter = 2 * (room.w + room.h);
    const outside = externalSegments(room, placed).reduce(
      (total, seg) => total + (seg.to - seg.from),
      0,
    );
    external += outside;
    shared += perimeter - outside;
  }
  return {
    externalM: Math.round(external * 10) / 10,
    // Each partition was counted from both of its rooms.
    internalM: Math.round((shared / 2) * 10) / 10,
  };
}
