/**
 * Where on a wall an opening sits, in words.
 *
 * An opening is stored as a distance from its wall's start corner, which is
 * exact but says nothing a draughtsman can act on: "1750 mm" is not "centred".
 * The three places a plan actually uses are the two corners and the middle, and
 * every one of the four walls has all three, so this module names them, computes
 * the offset for each, and recognises one when it is already there.
 *
 * Offsets run with the drawing, as openingLine draws them: left to right along
 * the north and south walls, top to bottom along the east and west walls. So a
 * "start" is the west corner of a horizontal wall and the north corner of a
 * vertical one, which is why the labels say so rather than leaving the reader to
 * guess which end is which.
 */

import type { OpeningWall } from "@/lib/estimation/openings";
import {
  wallLengthM,
  type PresetOpening,
  type PresetRoom,
} from "@/lib/plans/preset-document";

/** The three places on a wall a plan reaches for. */
export type OpeningPosition = "start" | "centre" | "end";

export const OPENING_POSITIONS: readonly OpeningPosition[] = [
  "start",
  "centre",
  "end",
];

export const OPENING_POSITION_LABELS: Record<OpeningPosition, string> = {
  start: "Start",
  centre: "Centre",
  end: "End",
};

/** The corner an offset is measured from, in the drawing's own words. */
export const OPENING_WALL_START_CORNER: Record<OpeningWall, string> = {
  north: "west corner",
  south: "west corner",
  east: "north corner",
  west: "north corner",
};

/** "south centre", "east start": the name of one place on one wall. */
export function openingPlaceLabel(
  wall: OpeningWall,
  position: OpeningPosition,
): string {
  const wallWord = wall.charAt(0).toUpperCase() + wall.slice(1);
  return `${wallWord} ${position}`;
}

/** The wall's length in whole millimetres, the unit offsets are stored in. */
export function wallLengthMm(room: PresetRoom, wall: OpeningWall): number {
  return Math.round(wallLengthM(room, wall) * 1000);
}

/**
 * The offset that puts an opening of this width at a named place on a wall.
 *
 * Clamped to the wall, because a "centre" on a wall shorter than the opening
 * still has to be somewhere legal: the opening ends up hard against the start
 * corner rather than at a negative distance.
 */
export function openingOffsetFor(
  room: PresetRoom,
  wall: OpeningWall,
  widthMm: number,
  position: OpeningPosition,
): number {
  const wallMm = wallLengthMm(room, wall);
  const width = Math.max(0, Math.round(widthMm));
  const span = Math.max(0, wallMm - width);
  const raw =
    position === "start"
      ? 0
      : position === "centre"
        ? Math.round(span / 2)
        : span;
  return Math.min(Math.max(0, raw), span);
}

/**
 * Which named place an opening already sits at, or null when it sits between
 * them.
 *
 * The tolerance is a couple of millimetres rather than a grid step: a window
 * nudged 50 mm off centre is not centred, and saying it is would put the button
 * in a pressed state the drawing does not agree with.
 */
export function openingPositionOf(
  room: PresetRoom,
  opening: Pick<PresetOpening, "wall" | "widthMm" | "offsetMm">,
  toleranceMm = 2,
): OpeningPosition | null {
  for (const position of OPENING_POSITIONS) {
    const target = openingOffsetFor(
      room,
      opening.wall,
      opening.widthMm,
      position,
    );
    if (Math.abs(opening.offsetMm - target) <= toleranceMm) return position;
  }
  return null;
}

/**
 * The same opening on another wall, keeping the place it held.
 *
 * A window centred on the south wall is centred on the east wall too: the place
 * is what the draughtsman chose, and the wall is the thing being changed. An
 * opening that sat between places keeps its distance instead, clamped to the new
 * wall.
 */
export function offsetOnAnotherWall(
  room: PresetRoom,
  opening: Pick<PresetOpening, "wall" | "widthMm" | "offsetMm">,
  wall: OpeningWall,
): number {
  const position = openingPositionOf(room, opening);
  if (position) return openingOffsetFor(room, wall, opening.widthMm, position);
  const span = Math.max(
    0,
    wallLengthMm(room, wall) - Math.round(opening.widthMm),
  );
  return Math.min(Math.max(0, opening.offsetMm), span);
}

/** Every place on every wall, in the order a draughtsman walks the room. */
export function openingPlaces(): Array<{
  wall: OpeningWall;
  position: OpeningPosition;
  label: string;
}> {
  const walls: OpeningWall[] = ["south", "east", "north", "west"];
  return walls.flatMap((wall) =>
    OPENING_POSITIONS.map((position) => ({
      wall,
      position,
      label: `${wall.charAt(0).toUpperCase() + wall.slice(1)} ${position}`,
    })),
  );
}
