/**
 * Room edits for Plan Studio that a person makes with the pointer or the keys.
 *
 * Every function here is a plain document-in, document-out step, so the page,
 * the board and the tests all exercise the same arithmetic. The rule each one
 * keeps is the one a draughtsman expects: the edge you did not touch stays where
 * it was.
 */

import {
  floorOf,
  minSideForRoom,
  nextRoomId,
  PRESET_GRID_M,
  PRESET_MAX_CEILING_M,
  PRESET_MAX_ROOM_M,
  PRESET_MIN_CEILING_M,
  setRoomRect,
  snapToGrid,
  type PresetDocument,
  type PresetIssue,
  type PresetRoom,
} from "./preset-document";

/** The eight grips on a selected room: four corners and four edges. */
export type ResizeHandle = "n" | "s" | "e" | "w" | "ne" | "nw" | "se" | "sw";

export const RESIZE_HANDLES: readonly ResizeHandle[] = [
  "nw",
  "n",
  "ne",
  "e",
  "se",
  "s",
  "sw",
  "w",
];

/** The pointer a grip shows, so its direction is obvious before it is held. */
export const HANDLE_CURSOR: Record<ResizeHandle, string> = {
  n: "ns-resize",
  s: "ns-resize",
  e: "ew-resize",
  w: "ew-resize",
  ne: "nesw-resize",
  sw: "nesw-resize",
  nw: "nwse-resize",
  se: "nwse-resize",
};

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

const round3 = (value: number) => Math.round(value * 1000) / 1000;

/**
 * The rectangle a grip drag produces, from the room as it was picked up.
 *
 * The opposite edge is the anchor and never moves. Dragging the west edge past
 * the room's minimum width used to keep shifting x while the width was held at
 * the minimum, so the whole room slid sideways; here the moving edge stops at
 * the minimum and at the board's origin instead.
 */
export function resizeFromHandle(
  start: Rect,
  handle: ResizeHandle,
  dx: number,
  dy: number,
  minSide: number,
  maxSide: number = PRESET_MAX_ROOM_M,
  grid: number = PRESET_GRID_M,
): Rect {
  let { x, y, w, h } = start;
  const right = start.x + start.w;
  const bottom = start.y + start.h;

  if (handle.includes("e")) {
    w = Math.min(maxSide, Math.max(minSide, start.w + dx));
  }
  if (handle.includes("w")) {
    // The right edge is the anchor. The left edge may travel from the origin
    // to the point that leaves the minimum width.
    const left = Math.min(
      right - minSide,
      Math.max(0, right - maxSide, start.x + dx),
    );
    x = left;
    w = right - left;
  }
  if (handle.includes("s")) {
    h = Math.min(maxSide, Math.max(minSide, start.h + dy));
  }
  if (handle.includes("n")) {
    const top = Math.min(
      bottom - minSide,
      Math.max(0, bottom - maxSide, start.y + dy),
    );
    y = top;
    h = bottom - top;
  }
  return {
    x: round3(snapToGrid(x, grid)),
    y: round3(snapToGrid(y, grid)),
    w: round3(snapToGrid(w, grid)),
    h: round3(snapToGrid(h, grid)),
  };
}

/** Apply a grip drag to a room in the document. */
export function resizeRoomFromHandle(
  document: PresetDocument,
  roomId: string,
  start: Rect,
  handle: ResizeHandle,
  dx: number,
  dy: number,
): PresetDocument {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return document;
  const rect = resizeFromHandle(start, handle, dx, dy, minSideForRoom(room));
  return setRoomRect(document, roomId, rect);
}

/** Move a room by a step, held at the board's origin. */
export function nudgeRoom(
  document: PresetDocument,
  roomId: string,
  dx: number,
  dy: number,
  grid: number = PRESET_GRID_M,
): PresetDocument {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return document;
  const x = Math.max(0, room.x + dx);
  const y = Math.max(0, room.y + dy);
  if (Math.abs(x - room.x) < 1e-9 && Math.abs(y - room.y) < 1e-9) {
    return document;
  }
  return setRoomRect(document, roomId, { x, y }, grid);
}

/** Grow or shrink a room from its top-left corner by a step. */
export function resizeRoomBy(
  document: PresetDocument,
  roomId: string,
  dw: number,
  dh: number,
  grid: number = PRESET_GRID_M,
): PresetDocument {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return document;
  const next = setRoomRect(
    document,
    roomId,
    { w: room.w + dw, h: room.h + dh },
    grid,
  );
  const after = next.rooms.find((entry) => entry.id === roomId);
  if (after && after.w === room.w && after.h === room.h) return document;
  return next;
}

/**
 * Copy a room beside the drawing on its own floor.
 *
 * The copy used to land at the room's right-hand edge, usually on top of the
 * room next door, and it kept its openings' ids, so two windows answered to one
 * name and selecting one selected both. It now lands clear of the floor's
 * outline and every opening gets its own id.
 */
/** Grid the copy's left edge sits on: the board's 50 mm grid. */
const DUPLICATE_GRID_M = 0.05;

export function duplicateRoom(
  document: PresetDocument,
  roomId: string,
): { document: PresetDocument; roomId: string | null } {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return { document, roomId: null };
  const floor = floorOf(room);
  const sameFloor = document.rooms.filter((entry) => floorOf(entry) === floor);
  // The furthest right any room on the floor reaches. The copy starts on the
  // first grid line at or past it: rounding to the nearest line could land it
  // inside the plan when sizes were typed off the metric grid (in feet).
  const rightEdge = sameFloor.reduce(
    (max, entry) => Math.max(max, entry.x + entry.w),
    room.x + room.w,
  );
  const startX =
    Math.round(
      Math.ceil(rightEdge / DUPLICATE_GRID_M - 1e-6) * DUPLICATE_GRID_M * 1000,
    ) / 1000;
  const id = nextRoomId();
  const copy: PresetRoom = {
    ...room,
    id,
    name: `${room.name.trim() || "Room"} copy`,
    x: startX,
    y: room.y,
    openings: room.openings?.map((opening) => ({
      ...opening,
      id: nextRoomId("opening"),
      room: `${room.name.trim() || "Room"} copy`,
    })),
  };
  return {
    document: { ...document, rooms: [...document.rooms, copy] },
    roomId: id,
  };
}

/** One ceiling height for every room on a floor. */
export function setCeilingOnFloor(
  document: PresetDocument,
  floor: number,
  ceilingM: number,
): PresetDocument {
  const value =
    Math.round(
      Math.min(PRESET_MAX_CEILING_M, Math.max(PRESET_MIN_CEILING_M, ceilingM)) *
        1000,
    ) / 1000;
  let changed = false;
  const rooms = document.rooms.map((room) => {
    if (floorOf(room) !== floor || room.ceilingM === value) return room;
    changed = true;
    return { ...room, ceilingM: value };
  });
  return changed ? { ...document, rooms } : document;
}

/** The rooms an error names, so the board can outline them in red. */
export function roomsWithErrors(issues: PresetIssue[]): Set<string> {
  const ids = new Set<string>();
  for (const issue of issues) {
    if (issue.level !== "error") continue;
    for (const id of issue.roomIds ?? []) ids.add(id);
  }
  return ids;
}
