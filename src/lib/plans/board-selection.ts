/**
 * What the board has chosen, in words: the bar over the board that a tap on a
 * door, a window or a wall brings up (Plan Studio, 2026-12-24).
 *
 * A tap already chose the opening or wall and coloured it, but on a phone the
 * controls that edit it sat in the inspector far below the board, so a tap
 * looked as though it had done nothing. The bar names what was tapped, gives
 * its size, and offers Edit (which brings its controls into view) and, for
 * things that can be deleted on their own, Delete.
 */
import { roomOpenings, type PresetDocument } from "./preset-document";
import type { RoomWall } from "./room-walls";
import { wallLengthM, wallsOnFloor } from "./partition-walls";

export type BoardSelectionKind = "opening" | "roomWall" | "wall";

export interface BoardSelection {
  kind: BoardSelectionKind;
  /** What it is: "Door", "Window", "Wall between Kitchen and Dining". */
  title: string;
  /** Where it is and how big, in plan metres for the caller to format. */
  where?: string;
  lengthM: number;
  /** The inspector group whose controls edit it. */
  group: "rooms" | "walls";
  deletable: boolean;
}

const OPENING_TITLES: Record<string, string> = {
  window: "Window",
  internal_door: "Door",
  entrance_door: "Entrance door",
};

const capital = (text: string) =>
  text ? text.charAt(0).toUpperCase() + text.slice(1) : text;

export function describeBoardSelection(
  document: PresetDocument,
  floor: number,
  ids: {
    roomId: string | null;
    openingId: string | null;
    roomWallKey: string | null;
    wallId: string | null;
    roomWalls: readonly RoomWall[];
  },
): BoardSelection | null {
  if (ids.openingId && ids.roomId) {
    const room = document.rooms.find((entry) => entry.id === ids.roomId);
    const opening = room
      ? roomOpenings(room).find((entry) => entry.id === ids.openingId)
      : undefined;
    if (room && opening) {
      return {
        kind: "opening",
        // By what it is: the stored label is the schedule's group name,
        // often plural ("Windows"), which misreads for the one tapped.
        title: OPENING_TITLES[opening.category] ?? capital(opening.category),
        where: `${opening.wall} wall of ${room.name}`,
        lengthM: opening.widthMm / 1000,
        group: "rooms",
        deletable: true,
      };
    }
  }
  if (ids.roomWallKey) {
    const wall = ids.roomWalls.find((entry) => entry.key === ids.roomWallKey);
    if (wall) {
      const name = (id: string) =>
        document.rooms.find((room) => room.id === id)?.name ?? "a room";
      const sideA = wall.before.map(name).join(", ");
      const sideB = wall.after.map(name).join(", ");
      return {
        kind: "roomWall",
        title: `Wall between ${sideA} and ${sideB}`,
        lengthM: Math.abs(wall.to - wall.from),
        group: "walls",
        // It is the edge of two rooms: it moves, it does not go on its own.
        deletable: false,
      };
    }
  }
  if (ids.wallId) {
    const wall = wallsOnFloor(document, floor).find(
      (entry) => entry.id === ids.wallId,
    );
    if (wall) {
      return {
        kind: "wall",
        title: "Wall",
        where: "drawn by hand",
        lengthM: wallLengthM(wall),
        group: "walls",
        deletable: true,
      };
    }
  }
  return null;
}
