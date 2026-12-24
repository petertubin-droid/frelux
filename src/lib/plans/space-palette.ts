/**
 * One press per space a plan is made of.
 *
 * Drawing a house used to mean pressing "Add room" for every space and then
 * renaming each one and changing its use: a bedroom became a toilet, a
 * wardrobe, a corridor. The palette adds the space already named, already
 * used for what it is, at the size it is normally drawn and with the doors
 * and windows it normally has, so a corridor arrives without a window and a
 * walk-in wardrobe without one either.
 */
import type { SpaceType } from "@/lib/measurement/types";
import type { OpeningCategory, OpeningWall } from "@/lib/estimation/openings";
import {
  floorOf,
  roomRotationDeg,
  type PresetDocument,
  type PresetRoom,
} from "./preset-document";

export interface QuickSpace {
  key: string;
  /** What the button says and what the new space is called. */
  label: string;
  spaceType: SpaceType;
  w: number;
  h: number;
  doors: number;
  windows: number;
}

export const QUICK_SPACES: readonly QuickSpace[] = [
  {
    key: "bedroom",
    label: "Bedroom",
    spaceType: "bedroom",
    w: 3.6,
    h: 3.6,
    doors: 1,
    windows: 1,
  },
  {
    key: "toilet-bath",
    label: "Toilet & bath",
    spaceType: "bathroom",
    w: 1.8,
    h: 2.4,
    doors: 1,
    windows: 1,
  },
  {
    key: "guest-toilet",
    label: "Guest toilet",
    spaceType: "toilet",
    w: 1.2,
    h: 1.8,
    doors: 1,
    windows: 1,
  },
  // Priced as a store: an enclosed, unglazed room with one door.
  {
    key: "walk-in-wardrobe",
    label: "Walk-in wardrobe",
    spaceType: "store",
    w: 1.8,
    h: 2.1,
    doors: 1,
    windows: 0,
  },
  {
    key: "corridor",
    label: "Corridor",
    spaceType: "corridor",
    w: 1.2,
    h: 4.8,
    doors: 0,
    windows: 0,
  },
  // The small lobby between a bedroom (or a master suite) and the corridor,
  // or before a living room off the front door: a door in, a door on to the
  // room it serves, no window. Priced as circulation, which is what it is.
  {
    key: "ante-room",
    label: "Ante room",
    spaceType: "corridor",
    w: 1.8,
    h: 1.5,
    doors: 2,
    windows: 0,
  },
  {
    key: "living-room",
    label: "Living room",
    spaceType: "living_room",
    w: 4.8,
    h: 4.2,
    doors: 1,
    windows: 2,
  },
  {
    key: "dining",
    label: "Dining",
    spaceType: "dining",
    w: 3.6,
    h: 3.0,
    doors: 0,
    windows: 1,
  },
  {
    key: "kitchen",
    label: "Kitchen",
    spaceType: "kitchen",
    w: 3.0,
    h: 3.6,
    doors: 1,
    windows: 1,
  },
  {
    key: "store",
    label: "Store",
    spaceType: "store",
    w: 1.5,
    h: 1.8,
    doors: 1,
    windows: 0,
  },
  {
    key: "office",
    label: "Study / office",
    spaceType: "office",
    w: 3.0,
    h: 3.0,
    doors: 1,
    windows: 1,
  },
];

export function quickSpace(key: string): QuickSpace | undefined {
  return QUICK_SPACES.find((space) => space.key === key);
}

/**
 * The name the next one gets: "Bedroom", then "Bedroom 2", "Bedroom 3", never
 * a name already on the plan, so every room on the schedule can be told apart.
 */
export function nextSpaceName(document: PresetDocument, label: string): string {
  const taken = new Set(
    document.rooms.map((room) => room.name.trim().toLowerCase()),
  );
  if (!taken.has(label.toLowerCase())) return label;
  for (let n = 2; ; n += 1) {
    const name = `${label} ${n}`;
    if (!taken.has(name.toLowerCase())) return name;
  }
}

const WALLS: readonly OpeningWall[] = ["north", "east", "south", "west"];
const EPS = 0.01;

/**
 * The walls of a room that another room on the same floor stands against.
 * Only for rooms drawn square to the grid; a turned room is treated as free
 * standing, which can only make a window prefer a wall that is outside.
 */
export function sharedWalls(
  document: PresetDocument,
  room: PresetRoom,
): Set<OpeningWall> {
  const shared = new Set<OpeningWall>();
  if (roomRotationDeg(room)) return shared;
  const overlaps = (a0: number, a1: number, b0: number, b1: number) =>
    Math.min(a1, b1) - Math.max(a0, b0) > EPS;
  for (const other of document.rooms) {
    if (other.id === room.id || floorOf(other) !== floorOf(room)) continue;
    if (roomRotationDeg(other)) continue;
    const xSpan = overlaps(room.x, room.x + room.w, other.x, other.x + other.w);
    const ySpan = overlaps(room.y, room.y + room.h, other.y, other.y + other.h);
    if (xSpan && Math.abs(other.y + other.h - room.y) < EPS)
      shared.add("north");
    if (xSpan && Math.abs(other.y - (room.y + room.h)) < EPS)
      shared.add("south");
    if (ySpan && Math.abs(other.x + other.w - room.x) < EPS) shared.add("west");
    if (ySpan && Math.abs(other.x - (room.x + room.w)) < EPS)
      shared.add("east");
  }
  return shared;
}

/**
 * Where the door or window tool puts its opening on the chosen room.
 *
 * A window goes on an outside wall (light comes from outside), the north one
 * first. A door goes on a wall shared with the next room, as an internal door;
 * a room standing alone gets its entrance door on the south wall. The placing
 * itself still slides along or moves wall when that wall is full.
 */
export function openingToolTarget(
  document: PresetDocument,
  room: PresetRoom,
  kind: "door" | "window",
): { wall: OpeningWall; category: OpeningCategory } {
  const shared = sharedWalls(document, room);
  if (kind === "window") {
    const outside = WALLS.find((wall) => !shared.has(wall));
    return { wall: outside ?? "north", category: "window" };
  }
  const inside = (["south", "west", "east", "north"] as const).find((wall) =>
    shared.has(wall),
  );
  return inside
    ? { wall: inside, category: "internal_door" }
    : { wall: "south", category: "entrance_door" };
}
