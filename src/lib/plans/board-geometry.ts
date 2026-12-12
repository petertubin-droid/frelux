/**
 * Board geometry: where on a plan a pointer is, in the terms a draughtsman uses.
 *
 * Kept apart from the board component so the rules (which wall a click is on,
 * how a corner drag becomes a rectangle) can be tested on their own.
 */

import type { OpeningWall } from "@/lib/estimation/openings";
import {
  minSideForRoom,
  PRESET_MAX_ROOM_M,
  snapToGrid,
  type PresetRoom,
} from "@/lib/plans/preset-document";

/** How far outside a room a click still counts as on its wall, metres. */
const WALL_REACH_M = 0.6;

export function wallStartAndAxis(room: PresetRoom, wall: OpeningWall) {
  if (wall === "north") return { x: room.x, y: room.y, horizontal: true };
  if (wall === "south")
    return { x: room.x, y: room.y + room.h, horizontal: true };
  if (wall === "west") return { x: room.x, y: room.y, horizontal: false };
  return { x: room.x + room.w, y: room.y, horizontal: false };
}

/**
 * The wall nearest to a point among the rooms on the board, and where along it
 * the point falls. A point inside a room picks that room's nearest wall; a point
 * just outside picks the wall it is beside. On a wall two rooms share, the room
 * the pointer is in wins, then the selected room.
 */
export function nearestWall(
  rooms: readonly PresetRoom[],
  point: { x: number; y: number },
  selectedId: string | null = null,
): { room: PresetRoom; wall: OpeningWall; alongM: number } | null {
  let best: {
    room: PresetRoom;
    wall: OpeningWall;
    alongM: number;
    distance: number;
    rank: number;
  } | null = null;
  for (const room of rooms) {
    const inside =
      point.x >= room.x &&
      point.x <= room.x + room.w &&
      point.y >= room.y &&
      point.y <= room.y + room.h;
    const near =
      point.x >= room.x - WALL_REACH_M &&
      point.x <= room.x + room.w + WALL_REACH_M &&
      point.y >= room.y - WALL_REACH_M &&
      point.y <= room.y + room.h + WALL_REACH_M;
    if (!near) continue;
    const rank = (inside ? 2 : 0) + (room.id === selectedId ? 1 : 0);
    for (const wall of ["north", "east", "south", "west"] as const) {
      const start = wallStartAndAxis(room, wall);
      const length = start.horizontal ? room.w : room.h;
      const along = start.horizontal ? point.x - start.x : point.y - start.y;
      if (along < 0 || along > length) continue;
      const distance = Math.abs(
        start.horizontal ? point.y - start.y : point.x - start.x,
      );
      if (distance > WALL_REACH_M) continue;
      const better =
        !best ||
        distance < best.distance - 0.001 ||
        (Math.abs(distance - best.distance) <= 0.001 && rank > best.rank);
      if (better) best = { room, wall, alongM: along, distance, rank };
    }
  }
  return best
    ? { room: best.room, wall: best.wall, alongM: best.alongM }
    : null;
}

/** A corner drag as a rectangle: each moved edge held to the room's limits. */
export function resizeFromCorner(
  room: Pick<PresetRoom, "spaceType">,
  start: { x: number; y: number; w: number; h: number },
  corner: "nw" | "ne" | "sw" | "se",
  dx: number,
  dy: number,
): { x: number; y: number; w: number; h: number } {
  const min = minSideForRoom(room);
  const max = PRESET_MAX_ROOM_M;
  let left = start.x;
  let right = start.x + start.w;
  let top = start.y;
  let bottom = start.y + start.h;
  const clamp = (value: number, low: number, high: number) =>
    Math.min(Math.max(value, low), high);
  if (corner === "nw" || corner === "sw") {
    left = snapToGrid(
      clamp(start.x + dx, Math.max(0, right - max), right - min),
    );
  } else {
    right = snapToGrid(clamp(right + dx, left + min, left + max));
  }
  if (corner === "nw" || corner === "ne") {
    top = snapToGrid(
      clamp(start.y + dy, Math.max(0, bottom - max), bottom - min),
    );
  } else {
    bottom = snapToGrid(clamp(bottom + dy, top + min, top + max));
  }
  return {
    x: left,
    y: top,
    w: snapToGrid(right - left),
    h: snapToGrid(bottom - top),
  };
}
