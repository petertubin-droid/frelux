/**
 * A plan preset as a drawing you can edit, not a schedule you can only read.
 *
 * The published plans are generated: a programme of rooms is laid out by the
 * packer. An editor needs the opposite order of authority, so a preset here is a
 * document of rectangular rooms at absolute positions on a 50 mm grid, and every
 * figure the page shows is derived from those rectangles rather than stored
 * beside them. That is what keeps the arithmetic honest: the floor area is the
 * union's area, the external wall run is the union's perimeter, the internal wall
 * run is the length of shared edge between two different rooms, and none of the
 * three can disagree with the drawing because all three are measured from it.
 *
 * Everything here is pure. No React, no storage, no DOM: the page calls these,
 * and the tests call the same functions.
 */

import type { PlanGeometry, PlacedRoom } from "./layout";
import type { PlanRoom, PlanSpecification } from "./plan-presets";
import type { SpaceType } from "@/lib/measurement/types";

/** The drafting grid. 50 mm is the resolution a plan is drawn and priced at. */
export const PRESET_GRID_M = 0.05;
/** Smallest room the engines will measure, in metres. */
export const PRESET_MIN_ROOM_M = 1.5;
/** Largest single dimension, so a typo cannot produce an absurd building. */
export const PRESET_MAX_ROOM_M = 30;
/** Two areas closer than this are the same area (m²). */
export const AREA_EPSILON = 0.005;

export interface PresetRoom {
  id: string;
  name: string;
  spaceType: SpaceType;
  /** Left edge, metres from the plan's own origin. */
  x: number;
  /** Top edge, metres from the plan's own origin. */
  y: number;
  /** Width across the drawing (x direction). */
  w: number;
  /** Depth down the drawing (y direction). */
  h: number;
  ceilingM: number;
  doors: number;
  windows: number;
}

export interface PresetDocument {
  id: string;
  name: string;
  description: string;
  /** Catalogue type the preset started from, when it started from one. */
  typeKey: string | null;
  storeys: number;
  rooms: PresetRoom[];
}

export interface Point {
  x: number;
  y: number;
}

export interface OutlineSegment {
  /** Index into the outer cycle. */
  index: number;
  from: Point;
  to: Point;
  /** "vertical" runs up the drawing, "horizontal" across it. */
  axis: "vertical" | "horizontal";
  /** Constant coordinate of the segment (x for vertical, y for horizontal). */
  at: number;
  /** Span along the other axis. */
  start: number;
  end: number;
  lengthM: number;
}

export interface PresetOutline {
  /** Outer boundary, anticlockwise in a y-down drawing. */
  outer: Point[];
  /** Enclosed courtyards, when the rooms form a ring. */
  holes: Point[][];
  areaM2: number;
  perimeterM: number;
  segments: OutlineSegment[];
}

export interface PresetMeasures {
  floorAreaM2: number;
  /** Net internal area of the rooms themselves. */
  roomAreaM2: number;
  externalWallM: number;
  internalWallM: number;
  rooms: number;
  /** Overall width and depth of the drawing. */
  widthM: number;
  depthM: number;
  /** Circulation area, from the rooms whose type is circulation. */
  circulationAreaM2: number;
  /** Wall height times external run, for a first-pass wall area. */
  externalWallAreaM2: number;
}

export type PresetIssueLevel = "error" | "warning";

export interface PresetIssue {
  level: PresetIssueLevel;
  code:
    | "no-rooms"
    | "overlap"
    | "too-small"
    | "too-large"
    | "duplicate-name"
    | "outside-origin"
    | "no-entrance"
    | "no-circulation"
    | "detached-room";
  message: string;
  roomIds?: string[];
}

/** Round to the drafting grid, and never below zero. */
export function snapToGrid(value: number, grid = PRESET_GRID_M): number {
  if (!Number.isFinite(value)) return 0;
  const snapped = Math.round(value / grid) * grid;
  return Math.max(0, Math.round(snapped * 1000) / 1000);
}

const clean = (value: number) => Math.round(value * 1000) / 1000;

export function roomArea(room: Pick<PresetRoom, "w" | "h">): number {
  return Math.max(0, room.w) * Math.max(0, room.h);
}

const overlaps1D = (a1: number, a2: number, b1: number, b2: number) =>
  Math.min(a2, b2) - Math.max(a1, b1);

/** True when two rooms share floor area, beyond a hairline tolerance. */
export function roomsOverlap(a: PresetRoom, b: PresetRoom): boolean {
  const dx = overlaps1D(a.x, a.x + a.w, b.x, b.x + b.w);
  const dy = overlaps1D(a.y, a.y + a.h, b.y, b.y + b.h);
  return dx > 0.001 && dy > 0.001;
}

/** The union of the rooms, as a rectilinear boundary with exact measures. */
export function outlineOf(rooms: PresetRoom[]): PresetOutline {
  if (rooms.length === 0)
    return { outer: [], holes: [], areaM2: 0, perimeterM: 0, segments: [] };

  const xs = [...new Set(rooms.flatMap((r) => [clean(r.x), clean(r.x + r.w)]))].sort(
    (a, b) => a - b,
  );
  const ys = [...new Set(rooms.flatMap((r) => [clean(r.y), clean(r.y + r.h)]))].sort(
    (a, b) => a - b,
  );

  const nx = xs.length - 1;
  const ny = ys.length - 1;
  /** owner[i][j] = index of the room covering that cell, or -1. */
  const owner: number[][] = Array.from({ length: nx }, () =>
    Array.from({ length: ny }, () => -1),
  );

  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = (ys[j] + ys[j + 1]) / 2;
      owner[i][j] = rooms.findIndex(
        (room) =>
          cx > room.x &&
          cx < room.x + room.w &&
          cy > room.y &&
          cy < room.y + room.h,
      );
    }
  }

  const cellW = (i: number) => xs[i + 1] - xs[i];
  const cellH = (j: number) => ys[j + 1] - ys[j];

  let areaM2 = 0;
  let perimeterM = 0;
  const edges: Array<{ from: Point; to: Point }> = [];

  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      if (owner[i][j] < 0) continue;
      areaM2 += cellW(i) * cellH(j);
      const x0 = xs[i];
      const x1 = xs[i + 1];
      const y0 = ys[j];
      const y1 = ys[j + 1];
      // A side with no covered neighbour is boundary. Each edge is directed so
      // the covered cells stay on one side of travel, which is what lets the
      // boundary be chained into cycles without guessing at corners.
      if (j === 0 || owner[i][j - 1] < 0) {
        perimeterM += cellW(i);
        edges.push({ from: { x: x0, y: y0 }, to: { x: x1, y: y0 } });
      }
      if (i === nx - 1 || owner[i + 1][j] < 0) {
        perimeterM += cellH(j);
        edges.push({ from: { x: x1, y: y0 }, to: { x: x1, y: y1 } });
      }
      if (j === ny - 1 || owner[i][j + 1] < 0) {
        perimeterM += cellW(i);
        edges.push({ from: { x: x1, y: y1 }, to: { x: x0, y: y1 } });
      }
      if (i === 0 || owner[i - 1][j] < 0) {
        perimeterM += cellH(j);
        edges.push({ from: { x: x0, y: y1 }, to: { x: x0, y: y0 } });
      }
    }
  }

  const cycles = chainCycles(edges);
  const withArea = cycles
    .map((cycle) => ({ cycle, area: Math.abs(signedArea(cycle)) }))
    .sort((a, b) => b.area - a.area);
  const outer = withArea[0]?.cycle ?? [];
  const holes = withArea.slice(1).map((entry) => entry.cycle);

  return {
    outer,
    holes,
    areaM2: clean(areaM2),
    perimeterM: clean(perimeterM),
    segments: segmentsOf(outer),
  };
}

/** Length of wall two rooms share. Counted once, on a per-cell basis. */
export function internalWallRun(rooms: PresetRoom[]): number {
  if (rooms.length < 2) return 0;
  const xs = [...new Set(rooms.flatMap((r) => [clean(r.x), clean(r.x + r.w)]))].sort(
    (a, b) => a - b,
  );
  const ys = [...new Set(rooms.flatMap((r) => [clean(r.y), clean(r.y + r.h)]))].sort(
    (a, b) => a - b,
  );
  const ownerAt = (x: number, y: number) =>
    rooms.findIndex(
      (room) =>
        x > room.x && x < room.x + room.w && y > room.y && y < room.y + room.h,
    );

  let run = 0;
  for (let i = 0; i < xs.length - 1; i += 1) {
    for (let j = 0; j < ys.length - 1; j += 1) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      const cy = (ys[j] + ys[j + 1]) / 2;
      const here = ownerAt(cx, cy);
      if (here < 0) continue;
      const right = ownerAt(xs[i + 1] + 0.001, cy);
      if (right >= 0 && right !== here) run += ys[j + 1] - ys[j];
      const below = ownerAt(cx, ys[j + 1] + 0.001);
      if (below >= 0 && below !== here) run += xs[i + 1] - xs[i];
    }
  }
  return clean(run);
}

const CIRCULATION: SpaceType[] = ["corridor", "staircase"];

/** Every figure the page prints, measured from the rooms. */
export function measuresOf(document: PresetDocument): PresetMeasures {
  const outline = outlineOf(document.rooms);
  const roomAreaM2 = clean(
    document.rooms.reduce((total, room) => total + roomArea(room), 0),
  );
  const circulationAreaM2 = clean(
    document.rooms
      .filter((room) => CIRCULATION.includes(room.spaceType))
      .reduce((total, room) => total + roomArea(room), 0),
  );
  const wallHeightM = document.rooms.length
    ? Math.max(...document.rooms.map((room) => room.ceilingM))
    : 0;
  return {
    floorAreaM2: outline.areaM2,
    roomAreaM2,
    externalWallM: outline.perimeterM,
    internalWallM: internalWallRun(document.rooms),
    rooms: document.rooms.length,
    widthM: document.rooms.length
      ? clean(Math.max(...document.rooms.map((room) => room.x + room.w)) -
          Math.min(...document.rooms.map((room) => room.x)))
      : 0,
    depthM: document.rooms.length
      ? clean(Math.max(...document.rooms.map((room) => room.y + room.h)) -
          Math.min(...document.rooms.map((room) => room.y)))
      : 0,
    circulationAreaM2,
    externalWallAreaM2: clean(outline.perimeterM * wallHeightM),
  };
}

/** Everything wrong with the drawing, worst first. */
export function validatePreset(document: PresetDocument): PresetIssue[] {
  const issues: PresetIssue[] = [];
  const { rooms } = document;

  if (rooms.length === 0) {
    issues.push({
      level: "error",
      code: "no-rooms",
      message: "The plan has no rooms yet. Add one to start drawing.",
    });
    return issues;
  }

  for (let i = 0; i < rooms.length; i += 1) {
    const room = rooms[i];
    if (room.w < PRESET_MIN_ROOM_M || room.h < PRESET_MIN_ROOM_M) {
      issues.push({
        level: "error",
        code: "too-small",
        message: `${room.name} is ${room.w.toFixed(2)} × ${room.h.toFixed(2)} m. No side may be under ${PRESET_MIN_ROOM_M} m, because nothing smaller can be built or measured.`,
        roomIds: [room.id],
      });
    }
    if (room.w > PRESET_MAX_ROOM_M || room.h > PRESET_MAX_ROOM_M) {
      issues.push({
        level: "error",
        code: "too-large",
        message: `${room.name} has a side over ${PRESET_MAX_ROOM_M} m. Split it or bring it back inside the limit.`,
        roomIds: [room.id],
      });
    }
    if (room.x < 0 || room.y < 0) {
      issues.push({
        level: "error",
        code: "outside-origin",
        message: `${room.name} starts outside the plan's origin.`,
        roomIds: [room.id],
      });
    }
    for (let j = i + 1; j < rooms.length; j += 1) {
      if (roomsOverlap(room, rooms[j])) {
        issues.push({
          level: "error",
          code: "overlap",
          message: `${room.name} and ${rooms[j].name} overlap. Two rooms cannot share floor area, or the area is counted twice.`,
          roomIds: [room.id, rooms[j].id],
        });
      }
    }
  }

  const names = new Map<string, number>();
  rooms.forEach((room) => {
    const key = room.name.trim().toLowerCase();
    names.set(key, (names.get(key) ?? 0) + 1);
  });
  names.forEach((count, name) => {
    if (count > 1) {
      issues.push({
        level: "warning",
        code: "duplicate-name",
        message: `${count} rooms are called "${name}". Rename all but one, so the schedules read clearly.`,
      });
    }
  });

  if (!rooms.some((room) => CIRCULATION.includes(room.spaceType))) {
    issues.push({
      level: "warning",
      code: "no-circulation",
      message:
        "No corridor or stair. Every other room then has to open off another room, which is how a plan becomes a maze.",
    });
  }

  // Detached rooms: a room whose edges touch no other room and no boundary of
  // the union is a separate building, not part of this plan.
  const outline = outlineOf(rooms);
  rooms.forEach((room) => {
    const touchesAnother = rooms.some((other) => {
      if (other.id === room.id) return false;
      const meetsVertically =
        (Math.abs(other.x + other.w - room.x) < 0.001 ||
          Math.abs(room.x + room.w - other.x) < 0.001) &&
        overlaps1D(room.y, room.y + room.h, other.y, other.y + other.h) > 0.001;
      const meetsHorizontally =
        (Math.abs(other.y + other.h - room.y) < 0.001 ||
          Math.abs(room.y + room.h - other.y) < 0.001) &&
        overlaps1D(room.x, room.x + room.w, other.x, other.x + other.w) > 0.001;
      return meetsVertically || meetsHorizontally;
    });
    if (!touchesAnother && outline.outer.length > 0 && rooms.length > 1) {
      issues.push({
        level: "warning",
        code: "detached-room",
        message: `${room.name} touches no other room. Drag it against the plan, or remove it.`,
        roomIds: [room.id],
      });
    }
  });

  return issues;
}

/** The area a polygon encloses, signed: positive clockwise in a y-down drawing. */
export function signedArea(points: Point[]): number {
  let sum = 0;
  for (let i = 0; i < points.length; i += 1) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

/** Split the boundary edges into closed cycles. */
function chainCycles(edges: Array<{ from: Point; to: Point }>): Point[][] {
  const key = (p: Point) => `${clean(p.x)}:${clean(p.y)}`;
  const outgoing = new Map<string, Array<{ from: Point; to: Point }>>();
  for (const edge of edges) {
    const list = outgoing.get(key(edge.from)) ?? [];
    list.push(edge);
    outgoing.set(key(edge.from), list);
  }
  const used = new Set<{ from: Point; to: Point }>();
  const cycles: Point[][] = [];

  for (const start of edges) {
    if (used.has(start)) continue;
    const cycle: Point[] = [start.from];
    let current = start;
    let guard = 0;
    while (guard < edges.length + 1) {
      guard += 1;
      used.add(current);
      cycle.push(current.to);
      if (key(current.to) === key(start.from)) break;
      const candidates = (outgoing.get(key(current.to)) ?? []).filter(
        (edge) => !used.has(edge),
      );
      if (candidates.length === 0) break;
      current = candidates[0];
    }
    if (cycle.length > 3) cycles.push(cycle);
  }
  return cycles;
}

/** The outer boundary as draggable segments, with the inner side worked out. */
export function segmentsOf(cycle: Point[]): OutlineSegment[] {
  const segments: OutlineSegment[] = [];
  for (let i = 0; i < cycle.length - 1; i += 1) {
    const from = cycle[i];
    const to = cycle[i + 1];
    const vertical = Math.abs(from.x - to.x) < 0.001;
    const horizontal = Math.abs(from.y - to.y) < 0.001;
    if (!vertical && !horizontal) continue;
    segments.push({
      index: segments.length,
      from,
      to,
      axis: vertical ? "vertical" : "horizontal",
      at: vertical ? clean(from.x) : clean(from.y),
      start: vertical ? Math.min(from.y, to.y) : Math.min(from.x, to.x),
      end: vertical ? Math.max(from.y, to.y) : Math.max(from.x, to.x),
      lengthM: clean(Math.abs(to.x - from.x) + Math.abs(to.y - from.y)),
    });
  }
  return segments;
}

/**
 * Move one edge of the plan's outline.
 *
 * The rooms whose own edge lies on that segment move with it, which is what
 * reshaping a preset means: the outer wall moves and the room behind it grows or
 * shrinks. Rooms are never allowed under the minimum, so a drag that would
 * collapse a room stops at the minimum instead of producing a drawing that
 * cannot be built.
 */
export function moveOutlineSegment(
  document: PresetDocument,
  segment: OutlineSegment,
  deltaM: number,
): PresetDocument {
  if (Math.abs(deltaM) < 1e-9) return document;
  const rooms = document.rooms.map((room) => ({ ...room }));

  for (const room of rooms) {
    if (segment.axis === "vertical") {
      const overlapsSpan =
        overlaps1D(room.y, room.y + room.h, segment.start, segment.end) > 0.001;
      if (!overlapsSpan) continue;
      const onRight = Math.abs(room.x + room.w - segment.at) < 0.001;
      const onLeft = Math.abs(room.x - segment.at) < 0.001;
      if (onRight) {
        room.w = snapToGrid(Math.max(PRESET_MIN_ROOM_M, room.w + deltaM));
      } else if (onLeft) {
        const nextX = snapToGrid(Math.max(0, room.x + deltaM));
        const nextW = snapToGrid(room.x + room.w - nextX);
        if (nextW >= PRESET_MIN_ROOM_M) {
          room.x = nextX;
          room.w = nextW;
        }
      }
    } else {
      const overlapsSpan =
        overlaps1D(room.x, room.x + room.w, segment.start, segment.end) > 0.001;
      if (!overlapsSpan) continue;
      const onBottom = Math.abs(room.y + room.h - segment.at) < 0.001;
      const onTop = Math.abs(room.y - segment.at) < 0.001;
      if (onBottom) {
        room.h = snapToGrid(Math.max(PRESET_MIN_ROOM_M, room.h + deltaM));
      } else if (onTop) {
        const nextY = snapToGrid(Math.max(0, room.y + deltaM));
        const nextH = snapToGrid(room.y + room.h - nextY);
        if (nextH >= PRESET_MIN_ROOM_M) {
          room.y = nextY;
          room.h = nextH;
        }
      }
    }
  }

  return { ...document, rooms };
}

/** Move or resize a room, snapped to the grid. */
export function setRoomRect(
  document: PresetDocument,
  roomId: string,
  rect: Partial<Pick<PresetRoom, "x" | "y" | "w" | "h">>,
): PresetDocument {
  return {
    ...document,
    rooms: document.rooms.map((room) => {
      if (room.id !== roomId) return room;
      const next = { ...room };
      if (rect.x !== undefined) next.x = snapToGrid(rect.x);
      if (rect.y !== undefined) next.y = snapToGrid(rect.y);
      if (rect.w !== undefined)
        next.w = snapToGrid(Math.max(PRESET_MIN_ROOM_M, rect.w));
      if (rect.h !== undefined)
        next.h = snapToGrid(Math.max(PRESET_MIN_ROOM_M, rect.h));
      return next;
    }),
  };
}

let roomSequence = 0;
export function nextRoomId(prefix = "room"): string {
  roomSequence += 1;
  return `${prefix}-${Date.now().toString(36)}-${roomSequence}`;
}

export function addRoom(
  document: PresetDocument,
  room: Partial<PresetRoom> = {},
): PresetDocument {
  const outline = outlineOf(document.rooms);
  const width = snapToGrid(room.w ?? 3.6);
  const height = snapToGrid(room.h ?? 3.0);
  // A new room lands to the right of the drawing, at the top, so it never
  // lands on top of an existing room and never hides one.
  const x = snapToGrid(room.x ?? (outline.outer.length ? outline.outer.reduce((max, p) => Math.max(max, p.x), 0) : 0));
  const y = snapToGrid(room.y ?? 0);
  const created: PresetRoom = {
    id: room.id ?? nextRoomId(),
    name: room.name ?? `Room ${document.rooms.length + 1}`,
    spaceType: room.spaceType ?? "other",
    x,
    y,
    w: width,
    h: height,
    ceilingM: room.ceilingM ?? 3,
    doors: room.doors ?? 1,
    windows: room.windows ?? 1,
  };
  return { ...document, rooms: [...document.rooms, created] };
}

export function removeRoom(document: PresetDocument, roomId: string): PresetDocument {
  return { ...document, rooms: document.rooms.filter((room) => room.id !== roomId) };
}

export function updateRoom(
  document: PresetDocument,
  roomId: string,
  patch: Partial<Omit<PresetRoom, "id">>,
): PresetDocument {
  return {
    ...document,
    rooms: document.rooms.map((room) =>
      room.id === roomId ? { ...room, ...patch } : room,
    ),
  };
}

/** A fresh, empty preset. */
export function emptyPreset(name = "Untitled plan"): PresetDocument {
  return {
    id: `preset-${Date.now().toString(36)}`,
    name,
    description: "",
    typeKey: null,
    storeys: 1,
    rooms: [],
  };
}

/**
 * The drawing the page renders. `planSvg` takes placed rooms, so the document's
 * own rectangles are handed over as they are: no layout runs again, which is why
 * the drawing cannot drift from the figures.
 */
export function documentToGeometry(document: PresetDocument): PlanGeometry {
  const measures = measuresOf(document);
  const placed: PlacedRoom[] = document.rooms.map((room) => ({
    room: {
      name: room.name,
      spaceType: room.spaceType,
      lengthM: room.w,
      widthM: room.h,
      ceilingHeightM: room.ceilingM,
      quantity: 1,
      areaM2: clean(roomArea(room)),
      floorFinish: "screed",
      ceilingFinish: "pop",
      wallTileHeightMm: null,
      doors: room.doors,
      windows: room.windows,
      ensuite: false,
      wardrobe: false,
    } as PlanRoom,
    x: room.x,
    y: room.y,
    w: room.w,
    h: room.h,
    floor: 0,
  }));
  return {
    placed,
    lengthM: measures.widthM,
    widthM: measures.depthM,
    internalWallM: measures.internalWallM,
    externalWallM: measures.externalWallM,
    storeys: document.storeys,
  };
}

/** The rooms as the measuring engines take them. */
export function documentToRoomDrafts(document: PresetDocument) {
  return document.rooms.map((room) => ({
    id: room.id,
    spaceType: room.spaceType,
    label: room.name,
    length: room.w,
    width: room.h,
    height: room.ceilingM,
    quantity: 1,
    doors: room.doors,
    windows: room.windows,
    floor: 0,
  }));
}

/**
 * Seed a document from a published plan, so editing starts from a real house.
 *
 * The ground floor's rooms are carried as they are drawn. Splayed bays and upper
 * floors are not: a bay is a projection off a room rather than a room, and a
 * second storey is a second document. The editor therefore states the area of
 * the floor it is drawing, and the plan's own total may be larger by exactly
 * those parts.
 */
export function documentFromPlan(plan: PlanSpecification): PresetDocument {
  return {
    id: `preset-${plan.id}`,
    name: plan.name,
    description: plan.summary,
    typeKey: plan.typeKey,
    storeys: plan.storeys,
    rooms: plan.geometry.placed
      .filter((entry) => (entry.floor ?? 0) === 0)
      .map((entry) => ({
        id: nextRoomId(),
        name: entry.room.name,
        spaceType: entry.room.spaceType,
        x: snapToGrid(entry.x),
        y: snapToGrid(entry.y),
        w: snapToGrid(entry.w),
        h: snapToGrid(entry.h),
        ceilingM: entry.room.ceilingHeightM,
        doors: entry.room.doors,
        windows: entry.room.windows,
      })),
  };
}

/** Serialise for saving and for the export button. */
export function serializePreset(document: PresetDocument): string {
  return JSON.stringify(document, null, 2);
}

/** Parse a saved or imported preset, rejecting anything that is not one. */
export function parsePreset(raw: string): PresetDocument | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;
  const candidate = parsed as Partial<PresetDocument>;
  if (typeof candidate.name !== "string") return null;
  if (!Array.isArray(candidate.rooms)) return null;
  const rooms: PresetRoom[] = [];
  for (const entry of candidate.rooms as Array<Partial<PresetRoom>>) {
    if (!entry || typeof entry.name !== "string") return null;
    if (
      !Number.isFinite(entry.x) ||
      !Number.isFinite(entry.y) ||
      !Number.isFinite(entry.w) ||
      !Number.isFinite(entry.h)
    )
      return null;
    rooms.push({
      id: typeof entry.id === "string" ? entry.id : nextRoomId(),
      name: entry.name,
      spaceType: (entry.spaceType as SpaceType) ?? "other",
      x: snapToGrid(entry.x as number),
      y: snapToGrid(entry.y as number),
      w: snapToGrid(entry.w as number),
      h: snapToGrid(entry.h as number),
      ceilingM: Number.isFinite(entry.ceilingM) ? (entry.ceilingM as number) : 3,
      doors: Number.isFinite(entry.doors) ? (entry.doors as number) : 1,
      windows: Number.isFinite(entry.windows) ? (entry.windows as number) : 1,
    });
  }
  return {
    id: typeof candidate.id === "string" ? candidate.id : `preset-${Date.now().toString(36)}`,
    name: candidate.name,
    description: typeof candidate.description === "string" ? candidate.description : "",
    typeKey: typeof candidate.typeKey === "string" ? candidate.typeKey : null,
    storeys: Number.isFinite(candidate.storeys) ? (candidate.storeys as number) : 1,
    rooms,
  };
}
