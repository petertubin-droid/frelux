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
  PLAN_EDIT_MAX_ROOM_M,
  PRESET_MIN_CEILING_M,
  setRoomRect,
  shiftToOrigin,
  snapSigned,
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
  maxSide: number = PLAN_EDIT_MAX_ROOM_M,
  grid: number = PRESET_GRID_M,
  /**
   * Let the dragged edge go past the board's origin. The board asks for this
   * and moves the whole plan back onto the origin when the drag ends, so a
   * room at the plan's top-left can still be widened left or upward.
   */
  freeOrigin = false,
): Rect {
  const snap = freeOrigin ? snapSigned : snapToGrid;
  const origin = freeOrigin ? -Infinity : 0;
  const left0 = start.x;
  const right0 = start.x + start.w;
  const top0 = start.y;
  const bottom0 = start.y + start.h;

  // Snap the edge being dragged, and only that edge. Snapping x and w (or y and
  // h) independently moved the anchor too: a room typed in feet sits off the
  // 50 mm metric grid, so dragging its west grip shifted the untouched east
  // wall by 30 mm, and its north grip shifted the south wall by 10 mm.
  let left = left0;
  let right = right0;
  let top = top0;
  let bottom = bottom0;

  if (handle.includes("e")) right = snapToGrid(right0 + dx, grid);
  if (handle.includes("w")) left = snap(left0 + dx, grid);
  if (handle.includes("s")) bottom = snapToGrid(bottom0 + dy, grid);
  if (handle.includes("n")) top = snap(top0 + dy, grid);

  // Hold the anchor and the limits by pushing the dragged edge back, never the
  // anchor: the room never slides sideways to satisfy a minimum.
  if (handle.includes("e")) {
    right = Math.max(left0 + minSide, Math.min(left0 + maxSide, right));
  }
  if (handle.includes("w")) {
    left = Math.max(
      origin,
      Math.min(right0 - minSide, Math.max(right0 - maxSide, left)),
    );
  }
  if (handle.includes("s")) {
    bottom = Math.max(top0 + minSide, Math.min(top0 + maxSide, bottom));
  }
  if (handle.includes("n")) {
    top = Math.max(
      origin,
      Math.min(bottom0 - minSide, Math.max(bottom0 - maxSide, top)),
    );
  }

  return {
    x: round3(left),
    y: round3(top),
    w: round3(right - left),
    h: round3(bottom - top),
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

/**
 * Move a room by a step. A step past the board's origin moves the rest of the
 * plan the other way, so a room at the plan's edge can still go further out.
 */
export function nudgeRoom(
  document: PresetDocument,
  roomId: string,
  dx: number,
  dy: number,
  grid: number = PRESET_GRID_M,
): PresetDocument {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return document;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return document;
  // Past the origin, the rest of the plan steps the other way instead.
  return shiftToOrigin(
    setRoomRect(
      document,
      roomId,
      { x: room.x + dx, y: room.y + dy },
      grid,
      true,
    ),
  );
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
