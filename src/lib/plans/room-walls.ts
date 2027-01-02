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
 * A turned room takes part too. Its own frame is its stored box, so the wall is
 * found and edited in that frame and comes back turned exactly as it went in.
 */

import type { OpeningCategory, OpeningWall } from "@/lib/estimation/openings";
import {
  inRoomFrame,
  rotationClass,
  toFramePoint,
  fromFramePoint,
} from "./room-frame";
import {
  addOpening,
  fitOpeningsToRoom,
  floorOf,
  minSideForRoom,
  openingCounts,
  nextRoomId,
  placeCountedOpenings,
  PRESET_GRID_M,
  PLAN_EDIT_MAX_ROOM_M,
  roomNestedPair,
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
  /**
   * The frame the line is stated in, degrees. Zero for a plan whose rooms are
   * square; the room's own angle for a turned one. `axis`, `at`, `from` and
   * `to` are frame coordinates; the ends below are world ones.
   */
  frameDeg: number;
  /** The wall's ends in world space, metres, for drawing and for dragging. */
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

const EPS = 0.001;
const r3 = (value: number) => Math.round(value * 1000) / 1000;
/** Float noise only: a turned room's sides are off the grid in its frame. */
const r6 = (value: number) => Math.round(value * 1e6) / 1e6;
/** A size, to the tenth of a millimetre a turned room is stored to. */
const r4 = (value: number) => Math.round(value * 1e4) / 1e4;
const span = (a1: number, a2: number, b1: number, b2: number) =>
  Math.min(a2, b2) - Math.max(a1, b1);

const square = (room: PresetRoom) => roomRotationDeg(room) === 0;

/** The length of a room wall, metres. */
export function roomWallLength(wall: RoomWall): number {
  return r3(wall.to - wall.from);
}

/**
 * Every wall shared by two rooms on one floor, square or turned. Rooms are
 * grouped by orientation class, because only rooms whose sides run the same way
 * can share a straight wall, and each class is measured in its own frame.
 */
export function roomWallsOnFloor(
  document: PresetDocument,
  floor: number,
): RoomWall[] {
  const classes = new Set<number>();
  for (const room of document.rooms) {
    if (floorOf(room) === floor) classes.add(rotationClass(room));
  }
  const walls: RoomWall[] = [];
  for (const frameDeg of [...classes].sort((a, b) => a - b)) {
    const frame = inRoomFrame(document, floor, frameDeg);
    walls.push(...squareRoomWalls(frame.document, floor, frameDeg));
  }
  return walls;
}

/** The walls of the rooms that are square in this frame. */
function squareRoomWalls(
  document: PresetDocument,
  floor: number,
  frameDeg: number,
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
        const ends =
          axis === "vertical"
            ? [
                toFramePoint({ x: at, y: from }, -frameDeg),
                toFramePoint({ x: at, y: to }, -frameDeg),
              ]
            : [
                toFramePoint({ x: from, y: at }, -frameDeg),
                toFramePoint({ x: to, y: at }, -frameDeg),
              ];
        walls.push({
          // Named by the rooms either side and the frame, not by where it is, so
          // the key holds while the wall is dragged.
          key: `${axis === "vertical" ? "v" : "h"}:${floor}:${[...beforeIds].sort().join(",")}|${[...afterIds].sort().join(",")}`,
          floor,
          axis,
          at: r3(at),
          from: r3(from),
          to: r3(to),
          before: beforeIds,
          after: afterIds,
          frameDeg: r3(frameDeg),
          x1: ends[0].x,
          y1: ends[0].y,
          x2: ends[1].x,
          y2: ends[1].y,
        });
      }
    }
  }
  // When one room sits inside another and shares an edge flush with the outer
  // room (for example an ensuite tucked into a bedroom corner), surface that
  // merged edge as a single shared RoomWall so it can be edited, opened or
  // marked from A to B just like an adjacent partition.
  const seenKeys = new Set(walls.map((w) => w.key));
  for (let i = 0; i < rooms.length; i += 1) {
    for (let j = i + 1; j < rooms.length; j += 1) {
      const nested = roomNestedPair(rooms[i], rooms[j]);
      if (!nested) continue;
      const { outer, inner } = nested;
      const pushNested = (
        axis: RoomWallAxis,
        at: number,
        from: number,
        to: number,
        innerFirst: boolean,
      ) => {
        if (to - from <= EPS) return;
        // Never duplicate a merged wall segment that already exists on this
        // same line (for example when a nested toilet sits flush against a
        // wall shared with an adjacent room).
        const alreadyCovered = walls.some(
          (existing) =>
            existing.axis === axis &&
            Math.abs(existing.at - at) < EPS &&
            existing.from <= from + EPS &&
            existing.to >= to - EPS,
        );
        if (alreadyCovered) return;
        const beforeIds = innerFirst ? [inner.id] : [outer.id];
        const afterIds = innerFirst ? [outer.id] : [inner.id];
        const key = `${axis === "vertical" ? "v" : "h"}:${floor}:n:${outer.id}|${inner.id}:${r3(at)}`;
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        const ends =
          axis === "vertical"
            ? [
                toFramePoint({ x: at, y: from }, -frameDeg),
                toFramePoint({ x: at, y: to }, -frameDeg),
              ]
            : [
                toFramePoint({ x: from, y: at }, -frameDeg),
                toFramePoint({ x: to, y: at }, -frameDeg),
              ];
        walls.push({
          key,
          floor,
          axis,
          at: r3(at),
          from: r3(from),
          to: r3(to),
          before: beforeIds,
          after: afterIds,
          frameDeg: r3(frameDeg),
          x1: ends[0].x,
          y1: ends[0].y,
          x2: ends[1].x,
          y2: ends[1].y,
        });
      };
      // Shared flush outer walls
      if (Math.abs(inner.x - outer.x) < EPS)
        pushNested("vertical", outer.x, inner.y, inner.y + inner.h, false);
      if (Math.abs(inner.x + inner.w - (outer.x + outer.w)) < EPS)
        pushNested(
          "vertical",
          outer.x + outer.w,
          inner.y,
          inner.y + inner.h,
          true,
        );
      if (Math.abs(inner.y - outer.y) < EPS)
        pushNested("horizontal", outer.y, inner.x, inner.x + inner.w, false);
      if (Math.abs(inner.y + inner.h - (outer.y + outer.h)) < EPS)
        pushNested(
          "horizontal",
          outer.y + outer.h,
          inner.x,
          inner.x + inner.w,
          true,
        );
      // Inner room's interior partition walls that stand strictly inside outer
      if (inner.x > outer.x + EPS && inner.x < outer.x + outer.w - EPS)
        pushNested("vertical", inner.x, inner.y, inner.y + inner.h, false);
      if (
        inner.x + inner.w > outer.x + EPS &&
        inner.x + inner.w < outer.x + outer.w - EPS
      )
        pushNested(
          "vertical",
          inner.x + inner.w,
          inner.y,
          inner.y + inner.h,
          true,
        );
      if (inner.y > outer.y + EPS && inner.y < outer.y + outer.h - EPS)
        pushNested("horizontal", inner.y, inner.x, inner.x + inner.w, false);
      if (
        inner.y + inner.h > outer.y + EPS &&
        inner.y + inner.h < outer.y + outer.h - EPS
      )
        pushNested(
          "horizontal",
          inner.y + inner.h,
          inner.x,
          inner.x + inner.w,
          true,
        );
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
  // Sizes change by exactly the step, and every room either side is then set
  // against the same line. Moving each room's side on its own (and rounding
  // each to the millimetre) let the two sides of a turned wall drift apart a
  // fraction of a millimetre per nudge, until the wall was no longer found.
  const line = wall.at + delta;
  const before = new Set(wall.before);
  const after = new Set(wall.after);
  const vertical = wall.axis === "vertical";
  return {
    ...document,
    rooms: document.rooms.map((room) => {
      if (before.has(room.id)) {
        const next = vertical
          ? { ...room, w: r4(room.w + delta), x: r6(line - r4(room.w + delta)) }
          : {
              ...room,
              h: r4(room.h + delta),
              y: r6(line - r4(room.h + delta)),
            };
        return fitOpeningsToRoom(next);
      }
      if (after.has(room.id)) {
        let next = vertical
          ? { ...room, x: r6(line), w: r4(room.w - delta) }
          : { ...room, y: r6(line), h: r4(room.h - delta) };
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
    if (
      room.w > PLAN_EDIT_MAX_ROOM_M + EPS ||
      room.h > PLAN_EDIT_MAX_ROOM_M + EPS
    )
      return false;
    for (const other of onFloor) {
      if (
        other.id !== room.id &&
        roomsOverlap(room, other) &&
        !roomNestedPair(room, other)
      )
        return false;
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
  if (wall.frameDeg !== 0) {
    // A turned room is edited in its own frame, then put back as it was.
    const frame = inRoomFrame(document, wall.floor, wall.frameDeg);
    const framed = findRoomWall(frame.document, key);
    if (!framed) return document;
    return frame.restore(moveRoomWallInFrame(frame.document, framed, toAt));
  }
  return moveRoomWallInFrame(document, wall, toAt);
}

function moveRoomWallInFrame(
  document: PresetDocument,
  wall: RoomWall,
  toAt: number,
): PresetDocument {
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

/**
 * The stretches of a room wall clear of openings, as world segments, whatever
 * the frame the wall is stated in. The board takes hold of the wall here, so a
 * door in the wall stays the door's to drag.
 */
export function roomWallFreeSpansWorld(
  document: PresetDocument,
  wall: RoomWall,
  clearanceM = 0.05,
): Array<{ x1: number; y1: number; x2: number; y2: number }> {
  const frame = inRoomFrame(document, wall.floor, wall.frameDeg);
  const framed = findRoomWall(frame.document, wall.key) ?? wall;
  const along = wall.to - wall.from;
  const point = (at: number) => {
    const t = along > 0 ? (at - wall.from) / along : 0;
    return {
      x: wall.x1 + (wall.x2 - wall.x1) * t,
      y: wall.y1 + (wall.y2 - wall.y1) * t,
    };
  };
  return roomWallFreeSpans(frame.document, framed, clearanceM).map(
    ([from, to]) => {
      const a = point(from);
      const b = point(to);
      return { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    },
  );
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
 * Where a turned wall sits, said the way a person can read it: the depth of
 * the first room before it, from that room's own far side to the wall. A
 * turned wall's line is a coordinate in its tilted frame, which can be
 * negative and means nothing on the plan. Null for a square wall, whose line
 * is read straight off the plan.
 */
export function roomWallDepth(
  document: PresetDocument,
  wall: RoomWall,
): { roomId: string; depthM: number } | null {
  if (wall.frameDeg === 0 || wall.before.length === 0) return null;
  const frame = inRoomFrame(document, wall.floor, wall.frameDeg);
  const room = frame.document.rooms.find(
    (entry) => entry.id === wall.before[0],
  );
  if (!room) return null;
  const start = wall.axis === "vertical" ? room.x : room.y;
  return { roomId: room.id, depthM: r4(wall.at - start) };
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
  if (wall.frameDeg !== 0) {
    const frame = inRoomFrame(document, wall.floor, wall.frameDeg);
    const framed = findRoomWall(frame.document, key);
    if (!framed) return document;
    const next = addOpeningToRoomWallInFrame(
      frame.document,
      framed,
      category,
      marketCode,
    );
    return next === frame.document ? document : frame.restore(next);
  }
  return addOpeningToRoomWallInFrame(document, wall, category, marketCode);
}

function addOpeningToRoomWallInFrame(
  document: PresetDocument,
  wall: RoomWall,
  category: OpeningCategory,
  marketCode?: string | null,
): PresetDocument {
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
): { document: PresetDocument; newRoomId: string | null; reason?: string } {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return { document, newRoomId: null };
  const deg = roomRotationDeg(room);
  if (deg !== 0) {
    // `at` is measured along the room's own box, which is what x, y, w and h
    // describe, so a turned room divides on the same line a square one would;
    // only the line's place in the frame has to be worked out.
    const frame = inRoomFrame(document, floorOf(room), deg);
    const framed = frame.document.rooms.find((entry) => entry.id === roomId);
    if (!framed) return { document, newRoomId: null };
    const relative = at - (axis === "vertical" ? room.x : room.y);
    const framedAt = (axis === "vertical" ? framed.x : framed.y) + relative;
    const result = splitRoomInFrame(frame.document, roomId, axis, framedAt);
    if (!result.newRoomId)
      return { document, newRoomId: null, reason: result.reason };
    return {
      document: frame.restore(result.document),
      newRoomId: result.newRoomId,
    };
  }
  return splitRoomInFrame(document, roomId, axis, at);
}

function splitRoomInFrame(
  document: PresetDocument,
  roomId: string,
  axis: RoomWallAxis,
  at: number,
): { document: PresetDocument; newRoomId: string | null; reason?: string } {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room || !square(room) || !Number.isFinite(at)) {
    return { document, newRoomId: null };
  }
  const vertical = axis === "vertical";
  const start = vertical ? room.x : room.y;
  const size = vertical ? room.w : room.h;
  // Snapped as a length from the room's own side, so a turned room, whose
  // side is off the grid in its frame, divides at the length asked for.
  const cut = r3(snapSigned(at - start));
  const min = minSideForRoom(room) - EPS;
  if (cut < min || size - cut < min) return { document, newRoomId: null };

  // A cut through a door or window used to shift the opening to the new
  // wall's edge without a word (audit 2026-12-15, item 20). The cut is refused
  // instead, so the visitor moves the opening or divides the other way.
  const alongWalls: OpeningWall[] = vertical
    ? ["north", "south"]
    : ["east", "west"];
  const cutLineMm = cut * 1000;
  const blocking = (room.openings ?? []).find(
    (opening) =>
      alongWalls.includes(opening.wall) &&
      opening.offsetMm < cutLineMm - 1 &&
      opening.offsetMm + opening.widthMm > cutLineMm + 1,
  );
  if (blocking) {
    const kind = blocking.category === "window" ? "a window" : "a door";
    return {
      document,
      newRoomId: null,
      reason: `The new wall would run through ${kind} on the ${blocking.wall} wall. Move it along the wall first, or divide the room the other way.`,
    };
  }

  const id = nextRoomId("room");
  const first: PresetRoom = vertical
    ? { ...room, w: cut }
    : { ...room, h: cut };
  const second: PresetRoom = vertical
    ? {
        ...room,
        id,
        name: `${room.name} 2`,
        x: r6(room.x + cut),
        w: r4(size - cut),
      }
    : {
        ...room,
        id,
        name: `${room.name} 2`,
        y: r6(room.y + cut),
        h: r4(size - cut),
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
  if (wall.frameDeg !== 0) {
    const frame = inRoomFrame(document, wall.floor, wall.frameDeg);
    const framed = findRoomWall(frame.document, key);
    if (!framed) return { document, reason: "That wall is no longer there." };
    const result = removeRoomWallInFrame(frame.document, framed);
    return {
      document: result.reason ? document : frame.restore(result.document),
      reason: result.reason,
    };
  }
  return removeRoomWallInFrame(document, wall);
}

function removeRoomWallInFrame(
  document: PresetDocument,
  wall: RoomWall,
): { document: PresetDocument; reason: string | null } {
  if (wall.before.length !== 1 || wall.after.length !== 1) {
    return {
      document,
      reason:
        "This wall runs along more than two rooms. Taking it away would leave an L-shaped room; slide it or divide the rooms first.",
    };
  }
  const rawA = document.rooms.find((room) => room.id === wall.before[0])!;
  const rawB = document.rooms.find((room) => room.id === wall.after[0])!;
  // One room with placed openings and the other with counts alone: the counts
  // were dropped, because the joined room takes its figures from the placed
  // openings. The counted room's doors and windows are placed on its own walls
  // first, so both rooms' openings survive the join (audit 2026-12-15, item 21).
  const placedA = (rawA.openings?.length ?? 0) > 0;
  const placedB = (rawB.openings?.length ?? 0) > 0;
  const seeded =
    placedA !== placedB
      ? placeCountedOpenings(
          document,
          undefined,
          new Set([placedA ? rawB.id : rawA.id]),
        )
      : document;
  const a = seeded.rooms.find((room) => room.id === rawA.id)!;
  const b = seeded.rooms.find((room) => room.id === rawB.id)!;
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
  if (total > PLAN_EDIT_MAX_ROOM_M + EPS) {
    return {
      document,
      reason: `The joined room would be longer than ${PLAN_EDIT_MAX_ROOM_M} m.`,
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

/**
 * Promote a shared/merged room wall to an editable partition wall spanning the
 * exact same endpoints, so the user can mark point A to point B along it and
 * delete a stretch, reshape it (shift/bend/curve), or add openings inside that
 * marked length. Reuses an existing matching partition if one already lies on
 * those exact endpoints. Because `withPartitions` skips stretches shared with a
 * room wall, promoting never double-counts material quantities.
 */
export function promoteRoomWallToPartition(
  document: PresetDocument,
  key: string,
): { document: PresetDocument; wallId: string | null; reason: string | null } {
  const wall = findRoomWall(document, key);
  if (!wall) {
    return { document, wallId: null, reason: "That wall is no longer there." };
  }
  const existing = document.partitions ?? [];
  const samePt = (ax: number, ay: number, bx: number, by: number) =>
    Math.hypot(ax - bx, ay - by) < 0.02;
  const match = existing.find(
    (part) =>
      (part.floor ?? 0) === wall.floor &&
      ((samePt(part.x1, part.y1, wall.x1, wall.y1) &&
        samePt(part.x2, part.y2, wall.x2, wall.y2)) ||
        (samePt(part.x1, part.y1, wall.x2, wall.y2) &&
          samePt(part.x2, part.y2, wall.x1, wall.y1))),
  );
  if (match) {
    return { document, wallId: match.id, reason: null };
  }
  const wallLen = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1);
  if (wallLen < 0.3) {
    return {
      document,
      wallId: null,
      reason: "That wall is too short to mark a stretch on.",
    };
  }
  let seq = 1;
  const used = new Set(existing.map((p) => p.id));
  while (used.has(`w${seq}`)) seq += 1;
  const id = `w${seq}`;
  const thicknessMm = document.walls?.internalThicknessMm ?? 150;
  const heightM = Math.max(
    ...document.rooms
      .filter((r) => wall.before.includes(r.id) || wall.after.includes(r.id))
      .map((r) => r.ceilingM),
    2.7,
  );
  const partition = {
    id,
    x1: r3(wall.x1),
    y1: r3(wall.y1),
    x2: r3(wall.x2),
    y2: r3(wall.y2),
    thicknessMm,
    heightMm: Math.round(heightM * 1000),
    floor: wall.floor,
    openings: [],
  };
  return {
    document: { ...document, partitions: [...existing, partition] },
    wallId: id,
    reason: null,
  };
}

/**
 * Place a new smaller room cleanly inside an existing outer room, flush with
 * its top-left corner so both edges merge into shared walls immediately.
 * Refuses when the outer room is too small to fit a usable room inside it.
 */
export function addRoomInside(
  document: PresetDocument,
  outerRoomId: string,
  options: {
    id?: string;
    name?: string;
    spaceType?: PresetRoom["spaceType"];
  } = {},
): {
  document: PresetDocument;
  newRoomId: string | null;
  reason: string | null;
} {
  const outer = document.rooms.find((r) => r.id === outerRoomId);
  if (!outer) {
    return {
      document,
      newRoomId: null,
      reason: "That room is no longer there.",
    };
  }
  const spaceType = options.spaceType ?? "bathroom";
  const minInner = 1.2;
  const maxW = Math.floor((outer.w - 0.6) / PRESET_GRID_M) * PRESET_GRID_M;
  const maxH = Math.floor((outer.h - 0.6) / PRESET_GRID_M) * PRESET_GRID_M;
  if (maxW < minInner - EPS || maxH < minInner - EPS) {
    return {
      document,
      newRoomId: null,
      reason: `${outer.name} is too small to place another room inside it.`,
    };
  }
  const snapDown = (v: number) => Math.round(v / PRESET_GRID_M) * PRESET_GRID_M;
  const w = r3(
    Math.max(minInner, Math.min(maxW, snapDown(Math.min(2.1, outer.w * 0.45)))),
  );
  const h = r3(
    Math.max(minInner, Math.min(maxH, snapDown(Math.min(2.1, outer.h * 0.45)))),
  );
  const id = options.id ?? nextRoomId();
  const baseName =
    options.name ?? (spaceType === "bathroom" ? "Ensuite" : "Inner Room");
  const inner: PresetRoom = {
    id,
    name: baseName,
    spaceType,
    x: outer.x,
    y: outer.y,
    w,
    h,
    ceilingM: outer.ceilingM,
    floor: floorOf(outer),
    rotationDeg: roomRotationDeg(outer),
    doors: 1,
    windows: 0,
  };
  return {
    document: { ...document, rooms: [...document.rooms, inner] },
    newRoomId: id,
    reason: null,
  };
}
