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
import {
  roomOpenings,
  type OutlineSegment,
  type PresetDocument,
  type PresetRoom,
} from "./preset-document";
import { outwardSide } from "./board-handles";
import type { RoomWall } from "./room-walls";
import { wallLengthM, wallsOnFloor } from "./partition-walls";
import { fill } from "@/lib/diaspora/display";

export type BoardSelectionKind = "opening" | "roomWall" | "wall" | "outerWall";

export interface BoardSelection {
  kind: BoardSelectionKind;
  /** What it is: "Door", "Window", "Wall between Kitchen and Dining". */
  title: string;
  /** Where it is and how big, in plan metres for the caller to format. */
  where?: string;
  lengthM: number;
  /**
   * The inspector group whose controls edit it. An outer wall has none: it is
   * the edge of the rooms behind it, so the bar moves it in or out itself.
   */
  group: "rooms" | "walls" | null;
  deletable: boolean;
  /** For an outer wall: which way is out, along its axis (+1 or -1). */
  outward?: 1 | -1;
}

/** The side of the building an outer wall faces; north is up the drawing. */
export function outerWallFacing(
  segment: OutlineSegment,
  rooms: PresetRoom[],
): { side: "north" | "east" | "south" | "west"; outward: 1 | -1 } {
  const outward = outwardSide(segment, rooms);
  const side =
    segment.axis === "vertical"
      ? outward > 0
        ? "east"
        : "west"
      : outward > 0
        ? "south"
        : "north";
  return { side, outward };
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
    /** The outer wall tapped, from the outline of this floor's rooms. */
    segment?: OutlineSegment | null;
    floorRooms?: PresetRoom[];
  },
  /** The page's translator; English when left out. */
  t: (key: string) => string = (key) => key,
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
        title: t(OPENING_TITLES[opening.category] ?? capital(opening.category)),
        where: fill(t("{wall} wall of {room}"), {
          wall: t(opening.wall),
          room: room.name,
        }),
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
        document.rooms.find((room) => room.id === id)?.name ?? t("a room");
      const sideA = wall.before.map(name).join(", ");
      const sideB = wall.after.map(name).join(", ");
      return {
        kind: "roomWall",
        title: fill(t("Wall between {a} and {b}"), { a: sideA, b: sideB }),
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
        title: t("Wall"),
        where: t("drawn by hand"),
        lengthM: wallLengthM(wall),
        group: "walls",
        deletable: true,
      };
    }
  }
  if (ids.segment && ids.floorRooms) {
    const { side, outward } = outerWallFacing(ids.segment, ids.floorRooms);
    return {
      kind: "outerWall",
      title: t("Outer wall"),
      where: fill(t("{side} side"), { side: t(side) }),
      lengthM: ids.segment.lengthM,
      group: null,
      deletable: false,
      outward,
    };
  }
  return null;
}
