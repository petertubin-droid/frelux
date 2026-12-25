/**
 * Moving a door or window by direction: the arrow pad the board shows round a
 * tapped opening, the arrow keys, and a drag that carries an opening round to
 * another wall of its room.
 *
 * Directions are the board's own: left, right, up and down as drawn. Along its
 * wall an arrow slides the opening by a step; across its wall an arrow sends it
 * to the opposite wall of the room (a south window pressed up goes to the north
 * wall), keeping the place it held. Pressing towards the outside of the room
 * does nothing: the opening is already on that wall.
 *
 * Offsets are millimetres from the wall's start corner, as everywhere else:
 * left to right along north and south walls, top to bottom along east and west.
 *
 * Pure: no React, no DOM.
 */
import type { OpeningWall } from "@/lib/estimation/openings";
import {
  wallLengthMm,
  offsetOnAnotherWall,
} from "@/lib/plans/opening-position";
import type { PresetOpening, PresetRoom } from "@/lib/plans/preset-document";
import {
  clampOpeningOffset,
  type PresetWall,
} from "@/lib/plans/partition-walls";

export type NudgeDirection = "left" | "right" | "up" | "down";

export const NUDGE_DIRECTIONS: readonly NudgeDirection[] = [
  "up",
  "left",
  "right",
  "down",
];

/** The wall a direction points at, from inside the room. */
const WALL_TOWARDS: Record<NudgeDirection, OpeningWall> = {
  up: "north",
  down: "south",
  left: "west",
  right: "east",
};

export function isHorizontalWall(wall: OpeningWall): boolean {
  return wall === "north" || wall === "south";
}

/** Whether a direction runs along the opening's wall rather than across it. */
export function slidesAlong(
  wall: OpeningWall,
  direction: NudgeDirection,
): boolean {
  return isHorizontalWall(wall)
    ? direction === "left" || direction === "right"
    : direction === "up" || direction === "down";
}

export interface OpeningPlace {
  wall: OpeningWall;
  offsetMm: number;
}

type Placed = Pick<PresetOpening, "wall" | "widthMm" | "offsetMm">;

/**
 * Where one press of an arrow puts the opening, or null when that arrow can do
 * nothing: hard against a corner already, pointing out of the room, or the
 * opposite wall too short to take it.
 */
export function nudgeOpening(
  room: PresetRoom,
  opening: Placed,
  direction: NudgeDirection,
  stepMm: number,
): OpeningPlace | null {
  const width = Math.round(opening.widthMm);
  if (slidesAlong(opening.wall, direction)) {
    const span = Math.max(0, wallLengthMm(room, opening.wall) - width);
    const sign = direction === "left" || direction === "up" ? -1 : 1;
    const step = Math.max(1, Math.round(Math.abs(stepMm)));
    // Back onto the step grid first, so a window at 1 237 mm pressed right
    // goes to 1 250, not 1 287: positions stay round numbers.
    const current = Math.min(Math.max(0, Math.round(opening.offsetMm)), span);
    const onGrid =
      sign > 0
        ? Math.floor(current / step) * step + step
        : Math.ceil(current / step) * step - step;
    const next = Math.min(Math.max(0, onGrid), span);
    return next === current ? null : { wall: opening.wall, offsetMm: next };
  }
  const target = WALL_TOWARDS[direction];
  if (target === opening.wall) return null;
  if (wallLengthMm(room, target) < width) return null;
  return { wall: target, offsetMm: offsetOnAnotherWall(room, opening, target) };
}

/** Plain words for an arrow, for its accessible name and tooltip. */
export function nudgeLabel(
  wall: OpeningWall,
  direction: NudgeDirection,
  noun: string,
): string {
  if (slidesAlong(wall, direction)) return `Move ${noun} ${direction}`;
  return `Move ${noun} to the ${WALL_TOWARDS[direction]} wall`;
}

/**
 * The wall of a room nearest a point on the board, with the point's distance
 * along it (metres from its start corner) and from it. The room is the
 * unturned rectangle x, y, w, h.
 */
export function nearestRoomWall(
  room: Pick<PresetRoom, "x" | "y" | "w" | "h">,
  point: { x: number; y: number },
): { wall: OpeningWall; alongM: number; distM: number } {
  const clampX = Math.min(Math.max(point.x, room.x), room.x + room.w);
  const clampY = Math.min(Math.max(point.y, room.y), room.y + room.h);
  const candidates: Array<{
    wall: OpeningWall;
    alongM: number;
    distM: number;
  }> = [
    {
      wall: "north",
      alongM: clampX - room.x,
      distM: Math.hypot(point.x - clampX, point.y - room.y),
    },
    {
      wall: "south",
      alongM: clampX - room.x,
      distM: Math.hypot(point.x - clampX, point.y - (room.y + room.h)),
    },
    {
      wall: "west",
      alongM: clampY - room.y,
      distM: Math.hypot(point.x - room.x, point.y - clampY),
    },
    {
      wall: "east",
      alongM: clampY - room.y,
      distM: Math.hypot(point.x - (room.x + room.w), point.y - clampY),
    },
  ];
  return candidates.reduce((best, each) =>
    each.distM < best.distM ? each : best,
  );
}

/**
 * During a drag: the other wall the opening should jump to, centred under the
 * pointer, or null to stay on its own wall. It only jumps once the pointer is
 * clearly nearer another wall (by `marginM`), so it does not flicker between
 * two walls at a corner, and never onto a wall too short to take it.
 */
export function wallSwitchForDrag(
  room: PresetRoom,
  opening: Placed,
  point: { x: number; y: number },
  marginM = 0.15,
): OpeningPlace | null {
  const nearest = nearestRoomWall(room, point);
  if (nearest.wall === opening.wall) return null;
  const own = nearestDistanceTo(room, opening.wall, point);
  if (nearest.distM + marginM > own) return null;
  const wallMm = wallLengthMm(room, nearest.wall);
  const width = Math.round(opening.widthMm);
  if (wallMm < width) return null;
  const centred = Math.round(nearest.alongM * 1000 - width / 2);
  return {
    wall: nearest.wall,
    offsetMm: Math.min(Math.max(0, centred), wallMm - width),
  };
}

function nearestDistanceTo(
  room: Pick<PresetRoom, "x" | "y" | "w" | "h">,
  wall: OpeningWall,
  point: { x: number; y: number },
): number {
  const clampX = Math.min(Math.max(point.x, room.x), room.x + room.w);
  const clampY = Math.min(Math.max(point.y, room.y), room.y + room.h);
  switch (wall) {
    case "north":
      return Math.hypot(point.x - clampX, point.y - room.y);
    case "south":
      return Math.hypot(point.x - clampX, point.y - (room.y + room.h));
    case "west":
      return Math.hypot(point.x - room.x, point.y - clampY);
    default:
      return Math.hypot(point.x - (room.x + room.w), point.y - clampY);
  }
}

/* ── Turned rooms ─────────────────────────────────────────────────────────── */

/**
 * A board point read in a turned room's own frame: turned back round the
 * room's centre, so its walls run square again and the north, south, east and
 * west wall maths above holds. A room at zero returns the point unchanged.
 */
export function pointInRoomFrame(
  room: Pick<PresetRoom, "x" | "y" | "w" | "h" | "rotationDeg">,
  point: { x: number; y: number },
): { x: number; y: number } {
  const angle = roomAngle(room);
  if (!angle) return { x: point.x, y: point.y };
  const cx = room.x + room.w / 2;
  const cy = room.y + room.h / 2;
  const rad = (-angle * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const dx = point.x - cx;
  const dy = point.y - cy;
  return { x: cx + dx * cos - dy * sin, y: cy + dx * sin + dy * cos };
}

/**
 * An arrow key pressed on the board, read in a turned room's frame: the room
 * direction nearest the way the key points on screen. In a room turned 90°
 * clockwise, the screen's "right" points at the room's north wall.
 * A room at zero, or turned a whole quarter, maps exactly.
 */
export function boardDirectionInRoom(
  room: Pick<PresetRoom, "rotationDeg">,
  direction: NudgeDirection,
): NudgeDirection {
  const angle = roomAngle(room);
  if (!angle) return direction;
  const v = BOARD_VECTOR[direction];
  const rad = (-angle * Math.PI) / 180;
  const x = v.x * Math.cos(rad) - v.y * Math.sin(rad);
  const y = v.x * Math.sin(rad) + v.y * Math.cos(rad);
  if (Math.abs(x) >= Math.abs(y)) return x >= 0 ? "right" : "left";
  return y >= 0 ? "down" : "up";
}

const BOARD_VECTOR: Record<NudgeDirection, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};

function roomAngle(room: Pick<PresetRoom, "rotationDeg">): number {
  const raw = room.rotationDeg ?? 0;
  if (!Number.isFinite(raw)) return 0;
  const wrapped = ((raw % 360) + 360) % 360;
  return Math.abs(wrapped - 360) < 1e-9 ? 0 : wrapped;
}

/* ── Freestanding partition walls ─────────────────────────────────────────── */

type LineWall = Pick<PresetWall, "x1" | "y1" | "x2" | "y2" | "openings">;

/**
 * Which way along a partition an on-screen direction runs: +1 towards the
 * wall's end point, -1 towards its start, or null when the direction is
 * across the wall (more than about 68° off it), where it means nothing for an
 * opening that can only slide.
 */
export function wallSignForDirection(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
  direction: NudgeDirection,
): 1 | -1 | null {
  const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
  if (length <= 0) return null;
  const v = BOARD_VECTOR[direction];
  const dot = ((wall.x2 - wall.x1) * v.x + (wall.y2 - wall.y1) * v.y) / length;
  if (Math.abs(dot) < 0.38) return null;
  return dot > 0 ? 1 : -1;
}

/**
 * The two on-screen directions that slide an opening along a partition, the
 * one towards its start first. A wall nearer horizontal slides left and right,
 * one nearer vertical up and down.
 */
export function wallSlideDirections(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
): [NudgeDirection, NudgeDirection] {
  const dx = wall.x2 - wall.x1;
  const dy = wall.y2 - wall.y1;
  if (Math.abs(dx) >= Math.abs(dy)) {
    return dx >= 0 ? ["left", "right"] : ["right", "left"];
  }
  return dy >= 0 ? ["up", "down"] : ["down", "up"];
}

/**
 * One press of an arrow on a door, window or opening in a partition: its new
 * offset in mm from the wall's start, or null when it cannot move that way
 * (against a nib at the wall's end, or against the next opening).
 *
 * It moves onto the step grid like a room opening does, and it never jumps
 * over a neighbouring opening: pressed against one it stops just short.
 */
export function nudgeWallOpening(
  wall: LineWall,
  openingId: string,
  sign: 1 | -1,
  stepMm: number,
): number | null {
  const openings = wall.openings ?? [];
  const opening = openings.find((entry) => entry.id === openingId);
  if (!opening) return null;
  const others = openings.filter((entry) => entry.id !== openingId);
  const full = wall as PresetWall;
  const current = Math.round(opening.offsetMm);
  const step = Math.max(1, Math.round(Math.abs(stepMm)));
  const target =
    sign > 0
      ? Math.floor(current / step) * step + step
      : Math.ceil(current / step) * step - step;
  // Walk back from the target towards where it is now, a millimetre at a
  // time, to the first place that is free and in this direction. The clamp
  // alone would look for the nearest free place anywhere, which could be on
  // the far side of a neighbour.
  for (
    let wanted = target;
    sign > 0 ? wanted > current : wanted < current;
    wanted -= sign
  ) {
    const placed = clampOpeningOffset(
      full,
      { widthMm: opening.widthMm, offsetMm: wanted },
      others,
    );
    if (placed < 0) return null;
    const inDirection = sign > 0 ? placed > current : placed < current;
    const notPast = sign > 0 ? placed <= target : placed >= target;
    if (inDirection && notPast) return placed;
  }
  return null;
}

/**
 * An opening dragged along a partition: its offset when the pointer has moved
 * `delta` (plan metres) from where it was picked up, measured along the wall
 * only, so a pointer drifting off the wall still slides it. The page's
 * moveWallOpening keeps it clear of the nibs and its neighbours.
 */
export function wallOpeningDragOffset(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
  startOffsetMm: number,
  delta: { x: number; y: number },
): number {
  const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
  if (length <= 0) return Math.round(startOffsetMm);
  const along =
    (delta.x * (wall.x2 - wall.x1) + delta.y * (wall.y2 - wall.y1)) / length;
  return Math.round(startOffsetMm + along * 1000);
}
