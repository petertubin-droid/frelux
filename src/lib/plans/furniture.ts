/**
 * Furniture laid out on a plan.
 *
 * A plan is read by whether a bed fits beside a wardrobe and a door still opens
 * past both, and a set of empty rectangles cannot answer that. Furniture here is
 * layout only: it is drawn, saved, exported and checked against its room and
 * the door swings, and no engine ever reads it, so placing a sofa never changes
 * a quantity or a price.
 *
 * A piece is a rectangle on a floor: `x`/`y` are the top-left of the un-turned
 * box in plan metres, `w` its width and `h` its depth, turned in quarter turns
 * about its own centre. Quarter turns are what furniture is actually placed at
 * against walls, and they keep the footprint a rectangle on the grid.
 *
 * Pure: no React, no DOM.
 */
import type {
  PresetDocument,
  PresetIssue,
  PresetOpening,
  PresetRoom,
} from "./preset-document";
import { openingConventionForMarket } from "@/lib/estimation/openings";
import { openingStyleOf, panesOf } from "./opening-styles";

export type FurnitureGroup =
  "bedroom" | "living" | "dining" | "kitchen" | "bathroom" | "office";

export type FurnitureKind =
  | "bed_single"
  | "bed_double"
  | "bed_queen"
  | "bed_king"
  | "bedside"
  | "wardrobe"
  | "dresser"
  | "sofa_3"
  | "sofa_2"
  | "armchair"
  | "coffee_table"
  | "tv_console"
  | "dining_4"
  | "dining_6"
  | "dining_8"
  | "counter"
  | "sink_unit"
  | "cooker"
  | "fridge"
  | "island"
  | "washing_machine"
  | "wc"
  | "basin"
  | "shower"
  | "bathtub"
  | "desk"
  | "office_chair"
  | "bookshelf";

export type FurnitureRotation = 0 | 90 | 180 | 270;

export interface PresetFurniture {
  id: string;
  kind: FurnitureKind;
  /** Free label; the catalogue name when absent. */
  label?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotationDeg?: FurnitureRotation;
  /** Zero-based floor. Absent means the ground floor. */
  floor?: number;
}

export interface FurnitureSpec {
  kind: FurnitureKind;
  label: string;
  group: FurnitureGroup;
  /** Width and depth in metres, metric sizes. */
  w: number;
  h: number;
  /** A chair tucks under a desk: it may overlap the piece it serves. */
  tucks?: boolean;
}

export const FURNITURE_GROUP_LABELS: Record<FurnitureGroup, string> = {
  bedroom: "Bedroom",
  living: "Living",
  dining: "Dining",
  kitchen: "Kitchen and laundry",
  bathroom: "Bathroom",
  office: "Study",
};

/**
 * Typical metric sizes. Dining sets include the chairs pulled in, because that
 * is the floor they take; a sink unit, cooker and fridge are the standard
 * 600 mm-deep modules so they line up along a counter.
 */
export const FURNITURE_CATALOGUE: readonly FurnitureSpec[] = [
  { kind: "bed_single", label: "Single bed", group: "bedroom", w: 0.9, h: 1.9 },
  {
    kind: "bed_double",
    label: "Double bed",
    group: "bedroom",
    w: 1.35,
    h: 1.9,
  },
  { kind: "bed_queen", label: "Queen bed", group: "bedroom", w: 1.5, h: 2.0 },
  { kind: "bed_king", label: "King bed", group: "bedroom", w: 1.8, h: 2.0 },
  {
    kind: "bedside",
    label: "Bedside table",
    group: "bedroom",
    w: 0.45,
    h: 0.4,
  },
  { kind: "wardrobe", label: "Wardrobe", group: "bedroom", w: 1.2, h: 0.6 },
  { kind: "dresser", label: "Dresser", group: "bedroom", w: 1.2, h: 0.5 },
  { kind: "sofa_3", label: "Three-seat sofa", group: "living", w: 2.1, h: 0.9 },
  { kind: "sofa_2", label: "Two-seat sofa", group: "living", w: 1.6, h: 0.9 },
  { kind: "armchair", label: "Armchair", group: "living", w: 0.85, h: 0.85 },
  {
    kind: "coffee_table",
    label: "Coffee table",
    group: "living",
    w: 1.1,
    h: 0.6,
  },
  { kind: "tv_console", label: "TV console", group: "living", w: 1.8, h: 0.45 },
  {
    kind: "dining_4",
    label: "Dining table, 4 seats",
    group: "dining",
    w: 1.2,
    h: 1.8,
  },
  {
    kind: "dining_6",
    label: "Dining table, 6 seats",
    group: "dining",
    w: 1.8,
    h: 1.9,
  },
  {
    kind: "dining_8",
    label: "Dining table, 8 seats",
    group: "dining",
    w: 2.4,
    h: 2.0,
  },
  {
    kind: "counter",
    label: "Kitchen counter",
    group: "kitchen",
    w: 2.4,
    h: 0.6,
  },
  { kind: "sink_unit", label: "Sink unit", group: "kitchen", w: 1.0, h: 0.6 },
  { kind: "cooker", label: "Cooker", group: "kitchen", w: 0.6, h: 0.6 },
  { kind: "fridge", label: "Fridge", group: "kitchen", w: 0.7, h: 0.7 },
  { kind: "island", label: "Kitchen island", group: "kitchen", w: 1.8, h: 0.9 },
  {
    kind: "washing_machine",
    label: "Washing machine",
    group: "kitchen",
    w: 0.6,
    h: 0.6,
  },
  { kind: "wc", label: "WC", group: "bathroom", w: 0.4, h: 0.7 },
  { kind: "basin", label: "Wash basin", group: "bathroom", w: 0.55, h: 0.45 },
  { kind: "shower", label: "Shower tray", group: "bathroom", w: 0.9, h: 0.9 },
  { kind: "bathtub", label: "Bathtub", group: "bathroom", w: 1.7, h: 0.75 },
  { kind: "desk", label: "Desk", group: "office", w: 1.4, h: 0.7 },
  {
    kind: "office_chair",
    label: "Desk chair",
    group: "office",
    w: 0.6,
    h: 0.6,
    tucks: true,
  },
  { kind: "bookshelf", label: "Bookshelf", group: "office", w: 0.9, h: 0.35 },
];

const BY_KIND = new Map(FURNITURE_CATALOGUE.map((spec) => [spec.kind, spec]));

export function furnitureSpec(kind: FurnitureKind): FurnitureSpec {
  return BY_KIND.get(kind) ?? FURNITURE_CATALOGUE[0];
}

export function isFurnitureKind(value: unknown): value is FurnitureKind {
  return BY_KIND.has(value as FurnitureKind);
}

/**
 * North American beds are sold in inch sizes, and a "queen" there is not a
 * metric queen: twin 39 x 75 in, full 54 x 75 in, queen 60 x 80 in, king
 * 76 x 80 in. Everything else is drawn at its metric size in every market.
 */
const IMPERIAL_SIZES: Partial<Record<FurnitureKind, { w: number; h: number }>> =
  {
    bed_single: { w: 0.99, h: 1.91 },
    bed_double: { w: 1.37, h: 1.91 },
    bed_queen: { w: 1.52, h: 2.03 },
    bed_king: { w: 1.93, h: 2.03 },
  };

const IMPERIAL_LABELS: Partial<Record<FurnitureKind, string>> = {
  bed_single: "Twin bed",
  bed_double: "Full bed",
};

/** The size a piece starts at in a market. */
export function furnitureSizeFor(
  kind: FurnitureKind,
  marketCode?: string | null,
): { w: number; h: number } {
  const spec = furnitureSpec(kind);
  if (openingConventionForMarket(marketCode) === "imperial_na") {
    return IMPERIAL_SIZES[kind] ?? { w: spec.w, h: spec.h };
  }
  return { w: spec.w, h: spec.h };
}

/** The name a piece goes by in a market: a twin bed in Texas, a single in Lagos. */
export function furnitureLabelFor(
  kind: FurnitureKind,
  marketCode?: string | null,
): string {
  if (openingConventionForMarket(marketCode) === "imperial_na") {
    return IMPERIAL_LABELS[kind] ?? furnitureSpec(kind).label;
  }
  return furnitureSpec(kind).label;
}

export function furnitureName(
  item: Pick<PresetFurniture, "kind" | "label">,
  marketCode?: string | null,
): string {
  const label = item.label?.trim();
  return label ? label : furnitureLabelFor(item.kind, marketCode);
}

export const FURNITURE_MIN_M = 0.2;
export const FURNITURE_MAX_M = 6;
const GRID = 0.05;
const r3 = (value: number) => Math.round(value * 1000) / 1000;
const snap = (value: number, grid = GRID) =>
  r3(Math.round(value / grid) * grid) || 0;
const clampSize = (value: number) =>
  r3(Math.min(FURNITURE_MAX_M, Math.max(FURNITURE_MIN_M, value)));

export function furnitureRotation(item: {
  rotationDeg?: number;
}): FurnitureRotation {
  const raw = Number(item.rotationDeg ?? 0);
  if (!Number.isFinite(raw)) return 0;
  const quarter = (((Math.round(raw / 90) * 90) % 360) + 360) % 360;
  return quarter as FurnitureRotation;
}

export function furnitureFloor(item: Pick<PresetFurniture, "floor">): number {
  const floor = Number(item.floor ?? 0);
  return Number.isFinite(floor) && floor > 0 ? Math.trunc(floor) : 0;
}

/** What a piece covers on the drawing, after its quarter turn. */
export function furnitureFootprint(item: PresetFurniture): {
  x: number;
  y: number;
  w: number;
  h: number;
} {
  const turned = furnitureRotation(item) % 180 !== 0;
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  const w = turned ? item.h : item.w;
  const h = turned ? item.w : item.h;
  return { x: r3(cx - w / 2), y: r3(cy - h / 2), w: r3(w), h: r3(h) };
}

export function furnitureOf(document: PresetDocument): PresetFurniture[] {
  return document.furniture ?? [];
}

export function furnitureOnFloor(
  document: PresetDocument,
  floor: number,
): PresetFurniture[] {
  return furnitureOf(document).filter((item) => furnitureFloor(item) === floor);
}

let furnitureSequence = 0;
export function nextFurnitureId(): string {
  furnitureSequence += 1;
  return `furniture-${Date.now().toString(36)}-${furnitureSequence}`;
}

export interface AddFurnitureOptions {
  floor?: number;
  /** Place it in the middle of this room. */
  roomId?: string | null;
  /** Or centre it here, plan metres. */
  at?: { x: number; y: number };
  marketCode?: string | null;
}

/**
 * Put a piece on the plan, centred in the chosen room (or at a point, or in the
 * middle of the floor's drawing), snapped to the 50 mm grid. A piece too long
 * for its room the way it comes is turned a quarter if that makes it fit.
 */
export function addFurniture(
  document: PresetDocument,
  kind: FurnitureKind,
  options: AddFurnitureOptions = {},
): { document: PresetDocument; id: string } {
  const size = furnitureSizeFor(
    kind,
    options.marketCode ?? document.marketCode,
  );
  const room = options.roomId
    ? document.rooms.find((entry) => entry.id === options.roomId)
    : undefined;
  const floor = room
    ? Math.max(0, Math.trunc(room.floor ?? 0))
    : Math.max(0, Math.trunc(options.floor ?? 0));
  let centre = options.at;
  let rotationDeg: FurnitureRotation = 0;
  if (!centre && room) {
    centre = { x: room.x + room.w / 2, y: room.y + room.h / 2 };
    const fitsAsIs = size.w <= room.w && size.h <= room.h;
    const fitsTurned = size.h <= room.w && size.w <= room.h;
    if (!fitsAsIs && fitsTurned) rotationDeg = 90;
  }
  if (!centre) {
    const onFloor = document.rooms.filter(
      (entry) => Math.max(0, Math.trunc(entry.floor ?? 0)) === floor,
    );
    if (onFloor.length) {
      const minX = Math.min(...onFloor.map((entry) => entry.x));
      const minY = Math.min(...onFloor.map((entry) => entry.y));
      const maxX = Math.max(...onFloor.map((entry) => entry.x + entry.w));
      const maxY = Math.max(...onFloor.map((entry) => entry.y + entry.h));
      centre = { x: (minX + maxX) / 2, y: (minY + maxY) / 2 };
    } else {
      centre = { x: size.w / 2, y: size.h / 2 };
    }
  }
  const id = nextFurnitureId();
  const item: PresetFurniture = {
    id,
    kind,
    x: snap(Math.max(0, centre.x - size.w / 2)),
    y: snap(Math.max(0, centre.y - size.h / 2)),
    w: size.w,
    h: size.h,
    ...(rotationDeg ? { rotationDeg } : {}),
    ...(floor ? { floor } : {}),
  };
  return {
    document: { ...document, furniture: [...furnitureOf(document), item] },
    id,
  };
}

function mapItem(
  document: PresetDocument,
  id: string,
  change: (item: PresetFurniture) => PresetFurniture | null,
): PresetDocument {
  const current = furnitureOf(document);
  if (!current.some((item) => item.id === id)) return document;
  const next: PresetFurniture[] = [];
  for (const item of current) {
    if (item.id !== id) {
      next.push(item);
      continue;
    }
    const changed = change(item);
    if (changed) next.push(changed);
  }
  return { ...document, furniture: next };
}

/** Move a piece so its un-turned box's top-left is at x, y. */
export function moveFurniture(
  document: PresetDocument,
  id: string,
  x: number,
  y: number,
  grid = GRID,
): PresetDocument {
  return mapItem(document, id, (item) => ({
    ...item,
    x: snap(x, grid),
    y: snap(y, grid),
  }));
}

export function nudgeFurniture(
  document: PresetDocument,
  id: string,
  dx: number,
  dy: number,
): PresetDocument {
  const item = furnitureOf(document).find((entry) => entry.id === id);
  if (!item) return document;
  return moveFurniture(document, id, item.x + dx, item.y + dy);
}

/** Turn a piece a quarter (or any multiple of one) about its own centre. */
export function rotateFurniture(
  document: PresetDocument,
  id: string,
  byDeg = 90,
): PresetDocument {
  return mapItem(document, id, (item) => {
    const next = furnitureRotation({
      rotationDeg: furnitureRotation(item) + byDeg,
    });
    const copy: PresetFurniture = { ...item };
    if (next) copy.rotationDeg = next;
    else delete copy.rotationDeg;
    return copy;
  });
}

/** Change a piece's size or label. Sizes are held between 0.2 m and 6 m. */
export function updateFurniture(
  document: PresetDocument,
  id: string,
  patch: Partial<Pick<PresetFurniture, "w" | "h" | "label">>,
): PresetDocument {
  return mapItem(document, id, (item) => {
    const next: PresetFurniture = { ...item };
    if (patch.w !== undefined && Number.isFinite(patch.w)) {
      const w = clampSize(patch.w);
      next.x = snap(item.x + item.w / 2 - w / 2, 0.001);
      next.w = w;
    }
    if (patch.h !== undefined && Number.isFinite(patch.h)) {
      const h = clampSize(patch.h);
      next.y = snap(item.y + item.h / 2 - h / 2, 0.001);
      next.h = h;
    }
    if (patch.label !== undefined) {
      const label = patch.label.trim();
      if (label) next.label = label.slice(0, 60);
      else delete next.label;
    }
    return next;
  });
}

export function removeFurniture(
  document: PresetDocument,
  id: string,
): PresetDocument {
  return mapItem(document, id, () => null);
}

/** Copy a piece, offset by 300 mm so the copy is visible beside the original. */
export function duplicateFurniture(
  document: PresetDocument,
  id: string,
): { document: PresetDocument; id: string | null } {
  const item = furnitureOf(document).find((entry) => entry.id === id);
  if (!item) return { document, id: null };
  const copy: PresetFurniture = {
    ...item,
    id: nextFurnitureId(),
    x: snap(item.x + 0.3),
    y: snap(item.y + 0.3),
  };
  return {
    document: { ...document, furniture: [...furnitureOf(document), copy] },
    id: copy.id,
  };
}

/** Whether a piece's centre is in this room. */
function centreIn(room: PresetRoom, item: PresetFurniture): boolean {
  if (Math.max(0, Math.trunc(room.floor ?? 0)) !== furnitureFloor(item))
    return false;
  const cx = item.x + item.w / 2;
  const cy = item.y + item.h / 2;
  return pointInside(room, { x: cx, y: cy });
}

/** Furniture whose centre is in a room: what moves or goes with it. */
export function furnitureInRoom(
  document: PresetDocument,
  roomId: string,
): PresetFurniture[] {
  const room = document.rooms.find((entry) => entry.id === roomId);
  if (!room) return [];
  return furnitureOf(document).filter((item) => centreIn(room, item));
}

/**
 * A room moved: the furniture in it goes with it, so dragging a bedroom across
 * the plan does not leave its bed behind. A resize leaves furniture where it
 * is. `before` is the document as it stood when the move started.
 */
export function carryFurnitureWithRoom(
  before: PresetDocument,
  after: PresetDocument,
  roomId: string,
): PresetDocument {
  const was = before.rooms.find((entry) => entry.id === roomId);
  const now = after.rooms.find((entry) => entry.id === roomId);
  if (!was || !now) return after;
  if (Math.abs(was.w - now.w) > 1e-9 || Math.abs(was.h - now.h) > 1e-9)
    return after;
  const dx = now.x - was.x;
  const dy = now.y - was.y;
  if (Math.abs(dx) < 1e-9 && Math.abs(dy) < 1e-9) return after;
  const carried = new Set(
    furnitureInRoom(before, roomId).map((item) => item.id),
  );
  if (carried.size === 0) return after;
  const original = new Map(furnitureOf(before).map((item) => [item.id, item]));
  return {
    ...after,
    furniture: furnitureOf(after).map((item) => {
      if (!carried.has(item.id)) return item;
      const from = original.get(item.id) ?? item;
      return { ...item, x: r3(from.x + dx), y: r3(from.y + dy) };
    }),
  };
}

/** Remove a room and the furniture standing in it. */
export function withoutRoomFurniture(
  document: PresetDocument,
  roomId: string,
): PresetDocument {
  const gone = new Set(
    furnitureInRoom(document, roomId).map((item) => item.id),
  );
  if (gone.size === 0) return document;
  return {
    ...document,
    furniture: furnitureOf(document).filter((item) => !gone.has(item.id)),
  };
}

function pointInside(
  room: PresetRoom,
  point: { x: number; y: number },
  tolerance = 1e-6,
): boolean {
  const cx = room.x + room.w / 2;
  const cy = room.y + room.h / 2;
  let dx = point.x - cx;
  let dy = point.y - cy;
  const deg = Number(room.rotationDeg ?? 0) || 0;
  if (deg % 360 !== 0) {
    const rad = (-deg * Math.PI) / 180;
    const rx = dx * Math.cos(rad) - dy * Math.sin(rad);
    const ry = dx * Math.sin(rad) + dy * Math.cos(rad);
    dx = rx;
    dy = ry;
  }
  return (
    Math.abs(dx) <= room.w / 2 + tolerance &&
    Math.abs(dy) <= room.h / 2 + tolerance
  );
}

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function overlapArea(a: Box, b: Box): number {
  const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}

/**
 * The floor a door needs kept clear, on the side it opens to: the quarter
 * circle a hinged leaf sweeps (taken as its square, which is what a bed corner
 * actually hits), the shorter sweep of each leaf of a pair or a bifold, and a
 * 600 mm standing strip in front of a slider, pocket door or archway that has
 * no swing but still has to be walked through. Rooms turned off the grid are
 * not checked, because their walls are not axis lines.
 */
export function doorClearance(
  room: PresetRoom,
  opening: PresetOpening,
): Box | null {
  if (opening.category === "window") return null;
  if ((Number(room.rotationDeg ?? 0) || 0) % 360 !== 0) return null;
  const style = openingStyleOf(opening);
  const width = opening.widthMm / 1000;
  let depth: number;
  switch (style) {
    case "single":
      depth = width;
      break;
    case "double":
      depth = width / 2;
      break;
    case "bifold":
      depth = width / panesOf(opening);
      break;
    default:
      depth = 0.6;
  }
  const start = opening.offsetMm / 1000;
  const inward = opening.swing !== "out";
  const swingsSouth =
    (opening.wall === "north" && inward) ||
    (opening.wall === "south" && !inward);
  const swingsEast =
    (opening.wall === "west" && inward) || (opening.wall === "east" && !inward);
  switch (opening.wall) {
    case "north":
    case "south": {
      const y = opening.wall === "north" ? room.y : room.y + room.h;
      return {
        x: room.x + start,
        y: swingsSouth ? y : y - depth,
        w: width,
        h: depth,
      };
    }
    default: {
      const x = opening.wall === "west" ? room.x : room.x + room.w;
      return {
        x: swingsEast ? x : x - depth,
        y: room.y + start,
        w: depth,
        h: width,
      };
    }
  }
}

/**
 * Layout checks, all warnings: a piece standing outside every room (or across a
 * wall), two pieces on top of each other, and a piece in the way of a door.
 * None of them stop a plan being priced, because furniture is never priced.
 */
export function furnitureIssues(
  document: PresetDocument,
  marketCode?: string | null,
): PresetIssue[] {
  const issues: PresetIssue[] = [];
  const items = furnitureOf(document);
  if (items.length === 0) return issues;
  const name = (item: PresetFurniture) =>
    furnitureName(item, marketCode ?? document.marketCode);
  for (const item of items) {
    const floor = furnitureFloor(item);
    const box = furnitureFootprint(item);
    const corners = [
      { x: box.x, y: box.y },
      { x: box.x + box.w, y: box.y },
      { x: box.x + box.w, y: box.y + box.h },
      { x: box.x, y: box.y + box.h },
    ];
    const rooms = document.rooms.filter(
      (room) => Math.max(0, Math.trunc(room.floor ?? 0)) === floor,
    );
    const host = rooms.find((room) => centreIn(room, item));
    if (!host) {
      issues.push({
        level: "warning",
        code: "furniture-outside",
        message: `The ${name(item).toLowerCase()} is outside every room on floor ${floor + 1}. Drag it into a room or remove it.`,
      });
      continue;
    }
    if (!corners.every((corner) => pointInside(host, corner, 0.005))) {
      issues.push({
        level: "warning",
        code: "furniture-outside",
        message: `${host.name}: the ${name(item).toLowerCase()} runs through a wall. Move it, turn it, or make it smaller.`,
        roomIds: [host.id],
      });
    }
    for (const room of rooms) {
      for (const opening of room.openings ?? []) {
        const zone = doorClearance(room, opening);
        if (!zone) continue;
        if (overlapArea(zone, box) > 0.01) {
          issues.push({
            level: "warning",
            code: "furniture-blocks-door",
            message: `${room.name}: the ${name(item).toLowerCase()} is in the way of the door on the ${opening.wall} wall.`,
            roomIds: [room.id],
          });
        }
      }
    }
  }
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) {
      const a = items[i];
      const b = items[j];
      if (furnitureFloor(a) !== furnitureFloor(b)) continue;
      if (furnitureSpec(a.kind).tucks || furnitureSpec(b.kind).tucks) continue;
      if (overlapArea(furnitureFootprint(a), furnitureFootprint(b)) > 0.01) {
        issues.push({
          level: "warning",
          code: "furniture-overlap",
          message: `The ${name(a).toLowerCase()} and the ${name(b).toLowerCase()} overlap on floor ${furnitureFloor(a) + 1}.`,
        });
      }
    }
  }
  return issues;
}

/** Read furniture from a saved document, dropping anything malformed. */
export function parseFurniture(raw: unknown): PresetFurniture[] {
  if (!Array.isArray(raw)) return [];
  const items: PresetFurniture[] = [];
  const seen = new Set<string>();
  for (const entry of raw as Array<Partial<PresetFurniture>>) {
    if (!entry || typeof entry !== "object") continue;
    if (!isFurnitureKind(entry.kind)) continue;
    if (
      !Number.isFinite(entry.x) ||
      !Number.isFinite(entry.y) ||
      !Number.isFinite(entry.w) ||
      !Number.isFinite(entry.h)
    )
      continue;
    let id =
      typeof entry.id === "string" && entry.id ? entry.id : nextFurnitureId();
    if (seen.has(id)) id = nextFurnitureId();
    seen.add(id);
    const rotation = furnitureRotation(entry);
    const floor = furnitureFloor(entry);
    items.push({
      id,
      kind: entry.kind,
      ...(typeof entry.label === "string" && entry.label.trim()
        ? { label: entry.label.trim().slice(0, 60) }
        : {}),
      x: r3(entry.x as number),
      y: r3(entry.y as number),
      w: clampSize(entry.w as number),
      h: clampSize(entry.h as number),
      ...(rotation ? { rotationDeg: rotation } : {}),
      ...(floor ? { floor } : {}),
    });
  }
  return items;
}

/**
 * Detail lines drawn inside a piece so it reads as what it is, in the piece's
 * own un-turned frame (0..w across, 0..h down; the back of a sofa or bed head
 * is at the top). Kept here so the board and the exported sheet draw the same
 * symbol.
 */
export function furnitureSymbol(
  item: Pick<PresetFurniture, "kind" | "w" | "h">,
): Array<
  | { type: "line"; x1: number; y1: number; x2: number; y2: number }
  | { type: "rect"; x: number; y: number; w: number; h: number; rx?: number }
  | { type: "ellipse"; cx: number; cy: number; rx: number; ry: number }
> {
  const { w, h } = item;
  const m = Math.min(w, h);
  switch (item.kind) {
    case "bed_single":
    case "bed_double":
    case "bed_queen":
    case "bed_king": {
      const pillows = item.kind === "bed_single" ? 1 : 2;
      const pw = (w - 0.1 * (pillows + 1)) / pillows;
      const shapes: ReturnType<typeof furnitureSymbol> = [
        { type: "line", x1: 0, y1: h * 0.3, x2: w, y2: h * 0.3 },
      ];
      for (let i = 0; i < pillows; i += 1) {
        shapes.push({
          type: "rect",
          x: 0.1 + i * (pw + 0.1),
          y: 0.08,
          w: pw,
          h: Math.min(0.35, h * 0.18),
          rx: 0.05,
        });
      }
      return shapes;
    }
    case "sofa_2":
    case "sofa_3": {
      const seats = item.kind === "sofa_3" ? 3 : 2;
      const arm = Math.min(0.2, w * 0.1);
      const shapes: ReturnType<typeof furnitureSymbol> = [
        { type: "rect", x: arm, y: h * 0.25, w: w - arm * 2, h: h * 0.75 },
      ];
      for (let i = 1; i < seats; i += 1) {
        const x = arm + ((w - arm * 2) * i) / seats;
        shapes.push({ type: "line", x1: x, y1: h * 0.25, x2: x, y2: h });
      }
      return shapes;
    }
    case "armchair":
      return [
        { type: "rect", x: w * 0.18, y: h * 0.25, w: w * 0.64, h: h * 0.75 },
      ];
    case "dining_4":
    case "dining_6":
    case "dining_8": {
      const seats =
        item.kind === "dining_4" ? 2 : item.kind === "dining_6" ? 3 : 4;
      const chair = 0.4;
      const shapes: ReturnType<typeof furnitureSymbol> = [
        { type: "rect", x: 0, y: h * 0.25, w, h: h * 0.5 },
      ];
      for (let i = 0; i < seats; i += 1) {
        const cx = (w * (i + 0.5)) / seats - chair / 2;
        shapes.push({
          type: "rect",
          x: cx,
          y: 0.02,
          w: chair,
          h: h * 0.2,
          rx: 0.04,
        });
        shapes.push({
          type: "rect",
          x: cx,
          y: h * 0.78,
          w: chair,
          h: h * 0.2,
          rx: 0.04,
        });
      }
      return shapes;
    }
    case "sink_unit":
      return [
        {
          type: "rect",
          x: w * 0.2,
          y: h * 0.15,
          w: w * 0.6,
          h: h * 0.65,
          rx: 0.06,
        },
      ];
    case "cooker":
      return [
        {
          type: "ellipse",
          cx: w * 0.28,
          cy: h * 0.28,
          rx: m * 0.14,
          ry: m * 0.14,
        },
        {
          type: "ellipse",
          cx: w * 0.72,
          cy: h * 0.28,
          rx: m * 0.14,
          ry: m * 0.14,
        },
        {
          type: "ellipse",
          cx: w * 0.28,
          cy: h * 0.72,
          rx: m * 0.14,
          ry: m * 0.14,
        },
        {
          type: "ellipse",
          cx: w * 0.72,
          cy: h * 0.72,
          rx: m * 0.14,
          ry: m * 0.14,
        },
      ];
    case "fridge":
      return [{ type: "line", x1: 0, y1: h * 0.15, x2: w, y2: h * 0.15 }];
    case "washing_machine":
      return [
        { type: "ellipse", cx: w / 2, cy: h / 2, rx: m * 0.32, ry: m * 0.32 },
      ];
    case "wc":
      return [
        { type: "rect", x: w * 0.05, y: 0, w: w * 0.9, h: h * 0.25 },
        {
          type: "ellipse",
          cx: w / 2,
          cy: h * 0.62,
          rx: w * 0.42,
          ry: h * 0.34,
        },
      ];
    case "basin":
      return [
        {
          type: "ellipse",
          cx: w / 2,
          cy: h * 0.55,
          rx: w * 0.35,
          ry: h * 0.32,
        },
      ];
    case "shower":
      return [
        { type: "line", x1: 0, y1: 0, x2: w, y2: h },
        { type: "line", x1: w, y1: 0, x2: 0, y2: h },
        { type: "ellipse", cx: w / 2, cy: h / 2, rx: m * 0.06, ry: m * 0.06 },
      ];
    case "bathtub":
      return [
        {
          type: "rect",
          x: 0.08,
          y: 0.08,
          w: w - 0.16,
          h: h - 0.16,
          rx: Math.min(0.25, h * 0.3),
        },
      ];
    case "wardrobe":
    case "bookshelf":
    case "dresser":
    case "counter":
      return [{ type: "line", x1: 0, y1: h * 0.85, x2: w, y2: h * 0.85 }];
    case "tv_console":
      return [
        {
          type: "rect",
          x: w * 0.2,
          y: h * 0.25,
          w: w * 0.6,
          h: Math.min(0.08, h * 0.2),
        },
      ];
    case "office_chair":
      return [
        { type: "ellipse", cx: w / 2, cy: h / 2, rx: w * 0.38, ry: h * 0.38 },
      ];
    default:
      return [];
  }
}
