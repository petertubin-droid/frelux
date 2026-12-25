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
