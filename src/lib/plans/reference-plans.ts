/**
 * Drawn reference plans.
 *
 * Most building types are composed by the architect module from their room
 * schedule. A type listed here is drawn instead: every room sits where the
 * supplied architectural plan puts it, at the size that plan gives it, so the
 * plan on the website is that drawing rather than a composition that resembles
 * it.
 *
 * The three bedroom bungalow follows the owner-supplied plan by Arc. Timi: a
 * porch into an ante room, the lounge with its bay window to the right, the
 * dining and the kitchen behind it with a store and a back exit, and a lobby
 * running back from the ante room to the bedrooms. All three bedrooms are
 * ensuite, two of them through a walk-in closet, and a visitor's toilet opens
 * off the ante room. The two bedroom bungalow is the same house with the rear
 * bedroom taken out and the rooms tightened to suit two bedrooms, so the two
 * types read as one family of plans.
 *
 * Coordinates are metres from the rear left corner, y increasing towards the
 * street. Dimensions were scaled from the drawing at about 28 px per metre and
 * set out on a 0.2 m grid so that rooms which share a wall share an edge; they
 * are concept dimensions, to be confirmed by an architect before building.
 *
 * Each tier draws the same plan. Economy is tighter and luxury roomier through
 * the plan scale, and variant B is the mirror image of variant A.
 */

import type { SpaceType } from "@/lib/measurement/types";
import type { PlanRoom } from "./plan-presets";
import type { PlanBay, PlanGeometry } from "./layout";
import { finish } from "./architect";

export interface ReferenceRoom {
  name: string;
  spaceType: SpaceType;
  x: number;
  y: number;
  w: number;
  h: number;
  windows: number;
  ensuite?: boolean;
  wardrobe?: boolean;
}

export interface ReferenceBay {
  room: string;
  side: PlanBay["side"];
  x: number;
  y: number;
  w: number;
  depth: number;
}

export interface ReferencePlan {
  typeKey: string;
  /** What the drawing is, in one line, for the plan page to cite. */
  basis: string;
  source: string;
  rooms: ReferenceRoom[];
  bays: ReferenceBay[];
}

const rm = (
  name: string,
  spaceType: SpaceType,
  x: number,
  y: number,
  w: number,
  h: number,
  windows: number,
  extra: Partial<ReferenceRoom> = {},
): ReferenceRoom => ({ name, spaceType, x, y, w, h, windows, ...extra });

const SOURCE =
  "Owner-supplied architectural plan, Arc. Timi (3 bedroom bungalow with ante room, lounge bay, closets and ensuites)";

export const REFERENCE_PLANS: Record<string, ReferencePlan> = {
  "3br-bungalow": {
    typeKey: "3br-bungalow",
    basis:
      "Drawn from the supplied 3 bedroom bungalow plan: entrance porch into an ante room, lounge with a bay window, dining and bar, kitchen with store and back exit, a lobby to three ensuite bedrooms (two with walk-in closets) and a visitor's toilet.",
    source: SOURCE,
    rooms: [
      rm("Dining", "dining", 7.6, 6.4, 6.0, 2.6, 1),
      rm("Lounge", "living_room", 9.0, 9.0, 5.4, 6.0, 3),
      rm("Master Bedroom", "bedroom", 0, 9.4, 5.4, 4.4, 2, { wardrobe: true }),
      rm("Kitchen", "kitchen", 7.6, 3.8, 6.0, 2.6, 2),
      rm("Store", "store", 11.6, 1.8, 2.0, 2.0, 0),
      rm("Bar", "store", 7.6, 9.0, 1.4, 1.4, 0),
      rm("Back Exit", "veranda", 13.6, 3.6, 1.2, 3.0, 0),
      rm("Lobby", "corridor", 5.4, 3.8, 2.2, 6.6, 0),
      rm("Ante Room", "corridor", 5.4, 10.4, 3.6, 4.6, 1),
      rm("Entrance Porch", "veranda", 5.4, 15.0, 3.6, 2.0, 0),
      rm("Bedroom 2", "bedroom", 5.4, 0, 6.2, 3.8, 2, { wardrobe: true }),
      rm("Bedroom 3", "bedroom", 0.8, 1.6, 4.6, 3.8, 2, { wardrobe: true }),
      rm("Master Toilet & Bath", "bathroom", 0, 7.4, 2.8, 2.0, 1, {
        ensuite: true,
      }),
      rm("Master Closet", "store", 2.8, 7.4, 2.6, 2.0, 0),
      rm("Bedroom 2 Toilet & Bath", "bathroom", 2.6, 0, 2.8, 1.6, 1, {
        ensuite: true,
      }),
      rm("Bedroom 3 Toilet & Bath", "bathroom", 0, 5.4, 2.8, 2.0, 1, {
        ensuite: true,
      }),
      rm("Bedroom 3 Closet", "store", 2.8, 5.4, 2.6, 2.0, 0),
      rm("V.W.C. (Visitors' Toilet)", "toilet", 3.8, 13.8, 1.6, 1.6, 1),
    ],
    bays: [
      { room: "Lounge", side: "front", x: 10.35, y: 15.0, w: 2.7, depth: 0.6 },
    ],
  },
  "2br-bungalow": {
    typeKey: "2br-bungalow",
    basis:
      "The supplied 3 bedroom bungalow plan adapted to two bedrooms: the same porch, ante room, lounge bay, bar, dining, kitchen with store and back exit, and lobby, with two ensuite bedrooms behind walk-in closets and a visitor's toilet.",
    source: `${SOURCE}, adapted to two bedrooms`,
    rooms: [
      rm("Dining", "dining", 6.4, 4.4, 4.4, 2.4, 1),
      rm("Lounge", "living_room", 7.6, 6.8, 4.6, 5.0, 3),
      rm("Master Bedroom", "bedroom", 0, 7.2, 4.6, 4.0, 2, { wardrobe: true }),
      rm("Kitchen", "kitchen", 6.4, 1.8, 4.4, 2.6, 2),
      rm("Store", "store", 8.8, 0, 2.0, 1.8, 0),
      rm("Bar", "store", 6.4, 6.8, 1.2, 2.0, 0),
      rm("Back Exit", "veranda", 10.8, 1.6, 1.2, 2.8, 0),
      rm("Lobby", "corridor", 4.6, 1.8, 1.8, 7.0, 0),
      rm("Ante Room", "corridor", 4.6, 8.8, 3.0, 3.6, 1),
      rm("Entrance Porch", "veranda", 4.6, 12.4, 3.0, 1.8, 0),
      rm("Bedroom 2", "bedroom", 0.6, 0, 4.0, 3.6, 2, { wardrobe: true }),
      rm("Master Toilet & Bath", "bathroom", 0, 5.4, 2.4, 1.8, 1, {
        ensuite: true,
      }),
      rm("Master Closet", "store", 2.4, 5.4, 2.2, 1.8, 0),
      rm("Bedroom 2 Toilet & Bath", "bathroom", 0, 3.6, 2.4, 1.8, 1, {
        ensuite: true,
      }),
      rm("Bedroom 2 Closet", "store", 2.4, 3.6, 2.2, 1.8, 0),
      rm("V.W.C. (Visitors' Toilet)", "toilet", 3.2, 11.2, 1.4, 1.6, 1),
    ],
    bays: [
      { room: "Lounge", side: "front", x: 8.7, y: 11.8, w: 2.4, depth: 0.6 },
    ],
  },
};

export function referencePlanFor(typeKey: string): ReferencePlan | null {
  return REFERENCE_PLANS[typeKey] ?? null;
}

const r05 = (value: number) => Math.round(value * 20) / 20;
const round2 = (value: number) => Math.round(value * 100) / 100;

const WET = new Set<SpaceType>(["bathroom", "toilet", "kitchen"]);

/** The plan's rooms at a scale, with the tier's finishes. */
export function referenceRooms(
  plan: ReferencePlan,
  scale: number,
  finishes: { floor: string; ceiling: string; wallTileMm: number | null },
  ceilingHeightM: number,
): PlanRoom[] {
  return plan.rooms.map((room) => {
    const lengthM = r05(room.h * scale);
    const widthM = r05(room.w * scale);
    return {
      name: room.name,
      spaceType: room.spaceType,
      lengthM,
      widthM,
      ceilingHeightM,
      quantity: 1,
      areaM2: round2(lengthM * widthM),
      floorFinish: finishes.floor,
      ceilingFinish: finishes.ceiling,
      wallTileHeightMm: WET.has(room.spaceType) ? finishes.wallTileMm : null,
      doors: room.spaceType === "veranda" ? 0 : 1,
      windows: room.windows,
      // A bedroom with its own bath is ensuite, as is the bath itself.
      ensuite:
        Boolean(room.ensuite) ||
        (room.spaceType === "bedroom" &&
          plan.rooms.some(
            (other) =>
              other.ensuite &&
              (/^master/i.test(room.name)
                ? /^master/i.test(other.name)
                : other.name.toLowerCase() ===
                  `${room.name.toLowerCase()} toilet & bath`),
          )),
      wardrobe: Boolean(room.wardrobe),
    };
  });
}

/**
 * Place the rooms where the drawing puts them. Returns null when the room list
 * is not the drawing's own (a visitor added, removed or renamed a room), so the
 * caller composes it instead of forcing it into a drawing it no longer is.
 */
export function layOutReference(
  typeKey: string,
  rooms: PlanRoom[],
  scale: number,
  mirror: boolean,
): PlanGeometry | null {
  const plan = referencePlanFor(typeKey);
  if (!plan) return null;
  if (rooms.length !== plan.rooms.length) return null;
  const byName = new Map(plan.rooms.map((room) => [room.name, room]));
  if (!rooms.every((room) => byName.has(room.name) && room.quantity === 1))
    return null;
  const extent = Math.max(
    ...plan.rooms.map((room) => room.x + room.w),
    ...plan.bays.map((bay) => bay.x + bay.w),
  );
  const fx = (x: number, w: number) => (mirror ? extent - x - w : x);
  const placed = rooms.map((room) => {
    const ref = byName.get(room.name) as ReferenceRoom;
    return {
      room,
      x: fx(ref.x, ref.w) * scale,
      y: ref.y * scale,
      w: ref.w * scale,
      h: ref.h * scale,
      floor: 0,
    };
  });
  const flip = (side: PlanBay["side"]): PlanBay["side"] =>
    !mirror
      ? side
      : side === "left"
        ? "right"
        : side === "right"
          ? "left"
          : side;
  const bays: PlanBay[] = plan.bays.map((bay) => {
    const side = flip(bay.side);
    const along = bay.side === "front" || bay.side === "rear";
    return {
      floor: 0,
      room: bay.room,
      side,
      x: (along ? fx(bay.x, bay.w) : mirror ? extent - bay.x : bay.x) * scale,
      y: bay.y * scale,
      w: bay.w * scale,
      depth: bay.depth,
    };
  });
  return finish(placed, bays, [], 1);
}
