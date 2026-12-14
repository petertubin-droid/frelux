/**
 * The walls between rooms, as walls a person can take hold of.
 *
 * A plan's rooms imply their walls: where one room's east side meets the next
 * room's west side there is a partition, and the takeoff already measures it
 * (internalWallRun). This module names those shared walls so the studio can
 * select one, slide it (every room on either side follows, so nothing opens up
 * or overlaps), put a door in it, divide a room with a new one, or take one
 * away and join the two rooms. Every step is document in, document out.
 *
 * Nothing here adds to `partitions`: a room wall stays a room edge, so it is
 * still counted exactly once by the room takeoff and never twice.
 *
 * Only square rooms take part. A turned room's walls are not on the grid, and
 * the studio says so rather than moving it by a guess.
 */

import type { OpeningCategory, OpeningWall } from "@/lib/estimation/openings";
import {
  addOpening,
  fitOpeningsToRoom,
  floorOf,
  minSideForRoom,
  openingCounts,
  nextRoomId,
  PRESET_GRID_M,
  PRESET_MAX_ROOM_M,
  roomRotationDeg,
  roomsOverlap,
  snapSigned,
  type PresetDocument,
  type PresetOpening,
  type PresetRoom,
} from "./preset-document";

export type RoomWallAxis = "vertical" | "horizontal";

/** One straight run of wall shared by rooms on both sides. */
export interface RoomWall {
  /** Stable while the wall stays put: axis, line and span. */
  key: string;
  floor: number;
  axis: RoomWallAxis;
  /** The line: x for a vertical wall, y for a horizontal one, metres. */
  at: number;
  /** The shared span along the line, metres. */
  from: number;
  to: number;
  /** Rooms west of a vertical wall, or north of a horizontal one. */
  before: string[];
  /** Rooms east of a vertical wall, or south of a horizontal one. */
  after: string[];
}

const EPS = 0.001;
const r3 = (value: number) => Math.round(value * 1000) / 1000;
const span = (a1: number, a2: number, b1: number, b2: number) =>
  Math.min(a2, b2) - Math.max(a1, b1);

const square = (room: PresetRoom) => roomRotationDeg(room) === 0;

/** The length of a room wall, metres. */
export function roomWallLength(wall: RoomWall): number {
  return r3(wall.to - wall.from);
}

/** Every wall shared by two square rooms on one floor. */
export function roomWallsOnFloor(
  document: PresetDocument,
  floor: number,
): RoomWall[] {
  const rooms = document.rooms.filter(
    (room) => floorOf(room) === floor && square(room),
  );
  const walls: RoomWall[] = [];
  for (const axis of ["vertical", "horizontal"] as RoomWallAxis[]) {
    const lo = (room: PresetRoom) => (axis === "vertical" ? room.y : room.x);
    const len = (room: PresetRoom) => (axis === "vertical" ? room.h : room.w);
    const near = (room: PresetRoom) => (axis === "vertical" ? room.x : room.y);
    const far = (room: PresetRoom) =>
      axis === "vertical" ? room.x + room.w : room.y + room.h;
    const lines = [...new Set(rooms.map((room) => r3(far(room))))];
    for (const at of lines) {
      const before = rooms.filter((room) => Math.abs(far(room) - at) < EPS);
      const after = rooms.filter((room) => Math.abs(near(room) - at) < EPS);
      // The stretches of the line with a room on both sides.
      const pieces: Array<[number, number]> = [];
      for (const a of before) {
        for (const b of after) {
          const s = Math.max(lo(a), lo(b));
          const e = Math.min(lo(a) + len(a), lo(b) + len(b));
          if (e - s > EPS) pieces.push([s, e]);
        }
      }
      pieces.sort((p, q) => p[0] - q[0]);
      // Pieces that touch are one wall: a corridor wall with three doors off
      // it is one wall, not three.
      const runs: Array<[number, number]> = [];
      for (const piece of pieces) {
        const last = runs[runs.length - 1];
        if (last && piece[0] <= last[1] + EPS)
          last[1] = Math.max(last[1], piece[1]);
        else runs.push([...piece]);
      }
      for (const [from, to] of runs) {
        const touching = (room: PresetRoom) =>
          span(lo(room), lo(room) + len(room), from, to) > EPS;
        const beforeIds = before.filter(touching).map((room) => room.id);
        const afterIds = after.filter(touching).map((room) => room.id);
        walls.push({
          // Named by the rooms either side, not by where it is, so the key
          // holds while the wall is dragged.
          key: `${axis === "vertical" ? "v" : "h"}:${floor}:${[...beforeIds].sort().join(",")}|${[...afterIds].sort().join(",")}`,
          floor,
          axis,
          at: r3(at),
          from: r3(from),
          to: r3(to),
          before: beforeIds,
          after: afterIds,
        });
      }
    }
  }
  return walls;
}

/** Find a room wall by its key, on the floor the key names. */
export function findRoomWall(
  document: PresetDocument,
  key: string,
): RoomWall | null {
  const floor = Number(key.split(":")[1]);
  if (!Number.isFinite(floor)) return null;
  return (
    roomWallsOnFloor(document, floor).find((wall) => wall.key === key) ?? null
  );
}

/** Shift a room's placed openings along one wall pair so they stay put on the plan. */
function shiftOpenings(
  room: PresetRoom,
  walls: OpeningWall[],
  deltaMm: number,
): PresetRoom {
  if (!room.openings?.length || Math.abs(deltaMm) < 0.5) return room;
  return {
    ...room,
    openings: room.openings.map((opening) =>
      walls.includes(opening.wall)
        ? { ...opening, offsetMm: Math.round(opening.offsetMm - deltaMm) }
        : opening,
    ),
  };
}

function applyMove(
  document: PresetDocument,
  wall: RoomWall,
  delta: number,
): PresetDocument {
  const before = new Set(wall.before);
  const after = new Set(wall.after);
  const vertical = wall.axis === "vertical";
  return {
    ...document,
    rooms: document.rooms.map((room) => {
      if (before.has(room.id)) {
        const next = vertical
          ? { ...room, w: r3(room.w + delta) }
          : { ...room, h: r3(room.h + delta) };
        return fitOpeningsToRoom(next);
      }
      if (after.has(room.id)) {
        let next = vertical
          ? { ...room, x: r3(room.x + delta), w: r3(room.w - delta) }
          : { ...room, y: r3(room.y + delta), h: r3(room.h - delta) };
        // Doors on the walls running across the move keep their place on the
        // plan; their offsets are measured from the corner that moved.
        next = shiftOpenings(
          next,
          vertical ? ["north", "south"] : ["east", "west"],
          delta * 1000,
        );
        return fitOpeningsToRoom(next);
      }
      return room;
    }),
  };
}

function moveIsSound(
  document: PresetDocument,
  wall: RoomWall,
  delta: number,
): boolean {
  const moved = new Set([...wall.before, ...wall.after]);
  const next = applyMove(document, wall, delta);
  const onFloor = next.rooms.filter((room) => floorOf(room) === wall.floor);
  for (const room of onFloor) {
    if (!moved.has(room.id)) continue;
    const side = minSideForRoom(room) - EPS;
    if (room.w < side || room.h < side) return false;
    if (room.w > PRESET_MAX_ROOM_M + EPS || room.h > PRESET_MAX_ROOM_M + EPS)
      return false;
    for (const other of onFloor) {
      if (other.id !== room.id && roomsOverlap(room, other)) return false;
    }
  }
  return true;
}

/**
 * Slide a room wall to a new line. Rooms on both sides follow, so the plan
 * never opens a gap or doubles a floor. A move that would squeeze a room under
 * its minimum, or run into another room, stops at the last sound grid step.
 */
export function moveRoomWall(
  document: PresetDocument,
  key: string,
  toAt: number,
): PresetDocument {
  const wall = findRoomWall(document, key);
  if (!wall || !Number.isFinite(toAt)) return document;
  let delta = snapSigned(toAt - wall.at);
  const step = PRESET_GRID_M * Math.sign(delta);
  while (Math.abs(delta) > EPS && !moveIsSound(document, wall, delta)) {
    delta = r3(delta - step);
  }
  if (Math.abs(delta) < EPS) return document;
  return applyMove(document, wall, delta);
}

/**
 * The stretches of a room wall clear of its doors and windows, metres along
 * the line. The board takes hold of the wall only here, so a door in the wall
 * is still the door's to drag.
 */
export function roomWallFreeSpans(
  document: PresetDocument,
  wall: RoomWall,
  clearanceM = 0.05,
): Array<[number, number]> {
  const vertical = wall.axis === "vertical";
  const cuts: Array<[number, number]> = [];
  for (const room of document.rooms) {
    const side: OpeningWall | null = wall.before.includes(room.id)
      ? vertical
        ? "east"
        : "south"
      : wall.after.includes(room.id)
        ? vertical
          ? "west"
          : "north"
        : null;
    if (!side) continue;
    const lo = vertical ? room.y : room.x;
    for (const opening of room.openings ?? []) {
      if (opening.wall !== side) continue;
      const s = lo + opening.offsetMm / 1000 - clearanceM;
      cuts.push([s, s + opening.widthMm / 1000 + clearanceM * 2]);
    }
  }
  cuts.sort((p, q) => p[0] - q[0]);
  const spans: Array<[number, number]> = [];
  let cursor = wall.from;
  for (const [s, e] of cuts) {
    if (e <= cursor) continue;
    if (s > cursor + EPS) spans.push([r3(cursor), r3(Math.min(s, wall.to))]);
    cursor = Math.max(cursor, e);
    if (cursor >= wall.to) break;
  }
  if (cursor < wall.to - EPS) spans.push([r3(cursor), wall.to]);
  return spans.filter(([s, e]) => e - s > 0.1);
}

/** The rooms either side of a room wall, by name, for a label. */
export function roomWallLabel(
  document: PresetDocument,
  wall: RoomWall,
): string {
  const name = (id: string) =>
    document.rooms.find((room) => room.id === id)?.name ?? "room";
  const one = wall.before.map(name).join(" + ");
  const two = wall.after.map(name).join(" + ");
  return `${one} | ${two}`;
}

/**
 * Hang a door, window or opening in a room wall, centred on the shared span.
 * It belongs to the room on the west or north side, which is how a schedule
 * counts a door between two rooms: once.
 */
export function addOpeningToRoomWall(
  document: PresetDocument,
  key: string,
  category: OpeningCategory,
  marketCode?: string | null,
): PresetDocument {
  const wall = findRoomWall(document, key);
  if (!wall) return document;
  const vertical = wall.axis === "vertical";
  // The room with the longest stretch of this wall holds the opening.
  const owners = document.rooms
    .filter((room) => wall.before.includes(room.id))
    .map((room) => {
      const lo = vertical ? room.y : room.x;
      const len = vertical ? room.h : room.w;
      const s = Math.max(lo, wall.from);
      const e = Math.min(lo + len, wall.to);
      return { room, lo, s, e };
    })
    .sort((a, b) => b.e - b.s - (a.e - a.s));
  const owner = owners[0];
  if (!owner) return document;
  const side: OpeningWall = vertical ? "east" : "south";
  const centreMm = (((owner.s + owner.e) / 2 - owner.lo) * 1000) | 0;
  const probe = addOpening(
    document,
    owner.room.id,
    { category, wall: side },
    marketCode,
  );
  const added = probe.rooms
    .find((room) => room.id === owner.room.id)
    ?.openings?.find(
      (opening) =>
        !(owner.room.openings ?? []).some((old) => old.id === opening.id) &&
        opening.wall === side &&
        opening.category === category,
    );
  if (!added) return document;
  const widthMm = added.widthMm;
  const startMm = Math.round((owner.s - owner.lo) * 1000);
  const endMm = Math.round((owner.e - owner.lo) * 1000);
  if (endMm - startMm < widthMm) return document;
  const offsetMm = Math.min(
    Math.max(startMm, Math.round(centreMm - widthMm / 2)),
    endMm - widthMm,
  );
  return addOpening(
    document,
    owner.room.id,
    { category, wall: side, offsetMm },
    marketCode,
  );
}

/**
 * Divide a room with a new wall: a vertical wall at x = `at`, or a horizontal
 * one at y = `at`. The room keeps its name for the first part; the second is a
 * new room of the same kind. Doors and windows go with the part they sit in.
 * A cut that would leave either part under the minimum does nothing.
 */
export function splitRoom(
  document: PresetDocument,
  roomId: string,
  axis: RoomWallAxis,
  at: number,
): { document: PresetDocument; newRoomId: string | null } {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room || !square(room) || !Number.isFinite(at)) {
    return { document, newRoomId: null };
  }
  const vertical = axis === "vertical";
  const start = vertical ? room.x : room.y;
  const size = vertical ? room.w : room.h;
  const cut = r3(snapSigned(at) - start);
  const min = minSideForRoom(room) - EPS;
  if (cut < min || size - cut < min) return { document, newRoomId: null };

  const id = nextRoomId("room");
  const first: PresetRoom = vertical
    ? { ...room, w: cut }
    : { ...room, h: cut };
  const second: PresetRoom = vertical
    ? {
        ...room,
        id,
        name: `${room.name} 2`,
        x: r3(room.x + cut),
        w: r3(size - cut),
      }
    : {
        ...room,
        id,
        name: `${room.name} 2`,
        y: r3(room.y + cut),
        h: r3(size - cut),
      };

  const along: OpeningWall[] = vertical ? ["north", "south"] : ["east", "west"];
  const farSide: OpeningWall = vertical ? "east" : "south";
  const cutMm = cut * 1000;
  const toFirst: PresetOpening[] = [];
  const toSecond: PresetOpening[] = [];
  for (const opening of room.openings ?? []) {
    if (along.includes(opening.wall)) {
      const centre = opening.offsetMm + opening.widthMm / 2;
      if (centre < cutMm) toFirst.push(opening);
      else
        toSecond.push({
          ...opening,
          offsetMm: Math.round(opening.offsetMm - cutMm),
          room: second.name,
        });
    } else if (opening.wall === farSide) {
      toSecond.push({ ...opening, room: second.name });
    } else {
      toFirst.push(opening);
    }
  }
  if ((room.openings ?? []).length > 0) {
    first.openings = toFirst;
    second.openings = toSecond.map((opening) => ({
      ...opening,
      id: nextRoomId("opening"),
    }));
    Object.assign(first, openingCounts(first));
    Object.assign(second, openingCounts(second));
  } else {
    // Counted, not placed: share the windows, and give the new room a door.
    const windows = room.windows ?? 0;
    first.windows = Math.ceil(windows / 2);
    second.windows = windows - first.windows;
    second.doors = 1;
  }
  const index = document.rooms.findIndex((entry) => entry.id === roomId);
  const rooms = [...document.rooms];
  rooms.splice(index, 1, fitOpeningsToRoom(first), fitOpeningsToRoom(second));
  return { document: { ...document, rooms }, newRoomId: id };
}

/**
 * Take a room wall away, joining the two rooms either side into one. Only a
 * wall with exactly one room on each side that meet edge to edge along their
 * whole length can go: anything else would leave an L-shaped room, which the
 * plan cannot hold. Returns null with the reason when it cannot.
 */
export function removeRoomWall(
  document: PresetDocument,
  key: string,
): { document: PresetDocument; reason: string | null } {
  const wall = findRoomWall(document, key);
  if (!wall) return { document, reason: "That wall is no longer there." };
  if (wall.before.length !== 1 || wall.after.length !== 1) {
    return {
      document,
      reason:
        "This wall runs along more than two rooms. Taking it away would leave an L-shaped room; slide it or divide the rooms first.",
    };
  }
  const a = document.rooms.find((room) => room.id === wall.before[0])!;
  const b = document.rooms.find((room) => room.id === wall.after[0])!;
  const vertical = wall.axis === "vertical";
  const same = vertical
    ? Math.abs(a.y - b.y) < EPS && Math.abs(a.h - b.h) < EPS
    : Math.abs(a.x - b.x) < EPS && Math.abs(a.w - b.w) < EPS;
  if (!same) {
    return {
      document,
      reason:
        "The two rooms are not the same depth along this wall, so joining them would make an L-shaped room.",
    };
  }
  const total = r3(vertical ? a.w + b.w : a.h + b.h);
  if (total > PRESET_MAX_ROOM_M + EPS) {
    return {
      document,
      reason: `The joined room would be longer than ${PRESET_MAX_ROOM_M} m.`,
    };
  }
  const sharedSide: OpeningWall = vertical ? "east" : "south";
  const otherShared: OpeningWall = vertical ? "west" : "north";
  const along: OpeningWall[] = vertical ? ["north", "south"] : ["east", "west"];
  const shift = (vertical ? a.w : a.h) * 1000;
  const openings: PresetOpening[] = [
    ...(a.openings ?? []).filter((opening) => opening.wall !== sharedSide),
    ...(b.openings ?? [])
      .filter((opening) => opening.wall !== otherShared)
      .map((opening) => ({
        ...opening,
        room: a.name,
        offsetMm: along.includes(opening.wall)
          ? Math.round(opening.offsetMm + shift)
          : opening.offsetMm,
      })),
  ];
  const placed = (a.openings?.length ?? 0) + (b.openings?.length ?? 0) > 0;
  const merged: PresetRoom = {
    ...a,
    ...(vertical ? { w: total } : { h: total }),
    ...(placed
      ? {
          openings,
          doors: openings.filter((o) => o.category !== "window").length,
          windows: openings.filter((o) => o.category === "window").length,
        }
      : {
          doors: Math.max(1, (a.doors ?? 0) + (b.doors ?? 0) - 1),
          windows: (a.windows ?? 0) + (b.windows ?? 0),
        }),
  };
  return {
    document: {
      ...document,
      rooms: document.rooms
        .filter((room) => room.id !== b.id)
        .map((room) => (room.id === a.id ? fitOpeningsToRoom(merged) : room)),
    },
    reason: null,
  };
}
