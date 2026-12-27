/**
 * Where the rooms go.
 *
 * A price list with six identical rectangles is not a plan. Each design plan is
 * laid out by zoning the footprint the way a draughtsman does: the entry and the
 * living space face the street, the kitchen and dining sit behind them, and the
 * bedrooms with their wet rooms take the quiet end. The bands change size and
 * order per variant, so the six plans for one building type read as six houses
 * rather than one house at six sizes.
 *
 * The rooms are measured from the rectangles this module produces, so the
 * drawing and the takeoff cannot disagree: whatever is drawn is what is costed.
 */

import type { PlanRoom } from "./plan-presets";
import { measureWalls } from "./plan-walls";
import { PRESET_MAX_ROOM_M, minSideForRoom } from "./preset-document";

/** What a room is for, which decides where it sits in the plan. */
export type Zone = "entry" | "public" | "service" | "private" | "wet" | "other";

export interface PlacedRoom {
  room: PlanRoom;
  /** Metres from the left edge of the footprint. */
  x: number;
  y: number;
  w: number;
  h: number;
  /** 0 for the ground floor, 1 for the first floor. Omitted means ground. */
  floor?: number;
  /**
   * Degrees clockwise about the room's centre. Omitted means square to the
   * drawing. `x`, `y`, `w` and `h` stay the un-rotated box, so area and every
   * quantity derived from it are unchanged by turning the room.
   */
  rotationDeg?: number;
}

/**
 * A splayed bay window: a three-sided projection with 45 degree cheeks,
 * standing out from one wall of a room. `x`/`y` is where it leaves the wall,
 * `w` its width along the wall and `depth` how far it stands out.
 */
export interface PlanBay {
  floor: number;
  /** The room the bay belongs to, by name. */
  room: string;
  side: "front" | "rear" | "left" | "right";
  x: number;
  y: number;
  w: number;
  depth: number;
  /** Splayed (45° cheeks, the default) or a bow's shallow arc. */
  shape?: "splayed" | "bow";
}

/** Open floor on an upper level, such as the stair well. */
export interface PlanVoid {
  floor: number;
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
}

export interface PlanGeometry {
  placed: PlacedRoom[];
  /** Overall width of the drawing, bays included. */
  lengthM: number;
  /** Overall depth of the drawing, bays included. */
  widthM: number;
  /** Internal partition length, measured from the shared edges. */
  internalWallM: number;
  /**
   * External wall run, measured along the outline of every floor: each step
   * and recess is counted. Absent on plans laid out by the general packer,
   * whose outline is the rectangle.
   */
  externalWallM?: number;
  bays?: PlanBay[];
  voids?: PlanVoid[];
  /** Floors the plan is drawn over. Omitted means one. */
  storeys?: number;
}

/**
 * Floor a splayed bay adds: a trapezium as wide as the bay at the wall and
 * narrower by twice its depth at the front, since the cheeks are at 45°.
 */
export function bayAreaM2(bay: Pick<PlanBay, "w" | "depth">): number {
  return Math.max(0, (bay.w - bay.depth) * bay.depth);
}

/** A band across the footprint: rooms side by side, front to back. */
interface Band {
  /** Share of the footprint depth. */
  depth: number;
  /** Rooms in this band, in the order they are placed left to right. */
  zones: Zone[];
  /** Share of the width each room takes; omitted means proportional to area. */
  shares?: number[];
}

interface LayoutRecipe {
  name: string;
  /** Footprint proportion, length / width. */
  aspect: number;
  bands: Band[];
}

const ZONE_OF = (spaceType: string): Zone => {
  switch (spaceType) {
    case "parlour":
    case "living_room":
      return "public";
    case "dining":
    case "kitchen":
    case "office":
      return "service";
    case "bedroom":
      return "private";
    case "bathroom":
    case "toilet":
      return "wet";
    case "veranda":
    case "balcony":
      return "entry";
    default:
      return "other";
  }
};

/**
 * Six arrangements per family. The economy pair is compact and street-facing,
 * the standard pair adds a circulation spine, and the luxury pair opens the
 * plan into a courtyard or an L. Nothing here is decorative: each recipe is a
 * different way of walking through the same brief.
 */
const RECIPES: Record<"compact" | "spine" | "courtyard" | "l", LayoutRecipe[]> =
  {
    compact: [
      {
        name: "Compact, entry on the long side",
        aspect: 1.35,
        bands: [
          { depth: 0.42, zones: ["entry", "public"] },
          { depth: 0.3, zones: ["service", "service"] },
          { depth: 0.28, zones: ["private", "wet", "private"] },
        ],
      },
      {
        name: "Compact, entry in the middle",
        aspect: 1.2,
        bands: [
          { depth: 0.36, zones: ["entry", "public", "service"] },
          { depth: 0.34, zones: ["service", "wet"] },
          { depth: 0.3, zones: ["private", "private", "wet"] },
        ],
      },
    ],
    spine: [
      {
        name: "Central spine with rooms either side",
        aspect: 1.45,
        bands: [
          { depth: 0.44, zones: ["entry", "public", "service"] },
          { depth: 0.28, zones: ["service", "private"] },
          { depth: 0.28, zones: ["wet", "private", "private"] },
        ],
      },
      {
        name: "Front-loaded living, rear bedrooms",
        aspect: 1.3,
        bands: [
          { depth: 0.46, zones: ["entry", "public"] },
          { depth: 0.26, zones: ["service", "service", "wet"] },
          { depth: 0.28, zones: ["private", "private"] },
        ],
      },
    ],
    courtyard: [
      {
        name: "Courtyard plan, rooms around a light well",
        aspect: 1.15,
        bands: [
          { depth: 0.38, zones: ["entry", "public", "service"] },
          { depth: 0.3, zones: ["service", "other", "wet"] },
          { depth: 0.32, zones: ["private", "private", "private"] },
        ],
      },
      {
        name: "Courtyard plan, deep frontage",
        aspect: 1.55,
        bands: [
          { depth: 0.4, zones: ["entry", "public"] },
          { depth: 0.3, zones: ["service", "wet", "service"] },
          { depth: 0.3, zones: ["private", "private"] },
        ],
      },
    ],
    l: [
      {
        name: "L-shaped, wing to the rear",
        aspect: 1.4,
        bands: [
          { depth: 0.4, zones: ["entry", "public", "service"] },
          { depth: 0.3, zones: ["service", "wet"] },
          { depth: 0.3, zones: ["private", "private", "private"] },
        ],
      },
      {
        name: "L-shaped, wing to the side",
        aspect: 1.25,
        bands: [
          { depth: 0.36, zones: ["entry", "public"] },
          { depth: 0.32, zones: ["service", "private", "wet"] },
          { depth: 0.32, zones: ["private", "private", "service"] },
        ],
      },
    ],
  };

export function recipeFor(
  layout: "linear" | "central-corridor" | "courtyard" | "l-shaped",
  variant: "A" | "B",
): LayoutRecipe {
  const family =
    layout === "linear"
      ? "compact"
      : layout === "central-corridor"
        ? "spine"
        : layout === "courtyard"
          ? "courtyard"
          : "l";
  return RECIPES[family][variant === "A" ? 0 : 1];
}

/**
 * Fill the bands with the plan's rooms.
 *
 * Rooms are taken in the order the bands ask for: an entry slot takes the
 * veranda, a public slot the living room, a service slot the dining room then
 * the kitchen, a private slot a bedroom, a wet slot a bath. When a band has more
 * slots than the brief has rooms of that kind, the leftover slot takes whatever
 * is left rather than leaving a hole, and when the brief has more rooms than
 * slots the largest cell is split.
 */
/**
 * Squarified placement: rooms are cut into the footprint so each one is as
 * close to square as its area allows. This is the difference between a diagram
 * of a house and a floor plan: the rooms differ in both dimensions, they meet at
 * real corners, and no two plans come out the same shape.
 */
function squarify(
  rooms: PlanRoom[],
  width: number,
  depth: number,
): PlacedRoom[] {
  const placed: PlacedRoom[] = [];
  let free = { x: 0, y: 0, w: width, h: depth };
  const queue = [...rooms];
  const areaOf = (room: PlanRoom) => room.lengthM * room.widthM;

  while (queue.length > 0) {
    const remaining = queue.reduce((total, room) => total + areaOf(room), 0);
    const horizontal = free.w >= free.h;
    // Take the shortest run of rooms that keeps the strip roughly square.
    const strip: PlanRoom[] = [];
    let stripArea = 0;
    const side = horizontal ? free.h : free.w;
    while (queue.length > 0) {
      const next = queue[0];
      const nextArea = stripArea + areaOf(next);
      const stripLength = nextArea / side;
      const worst = Math.max(
        ...strip.map((room) => {
          const roomSide = areaOf(room) / stripLength;
          return Math.max(stripLength / roomSide, roomSide / stripLength);
        }),
        Math.max(
          stripLength / (areaOf(next) / stripLength),
          areaOf(next) / stripLength / stripLength,
        ),
      );
      // A strip is only as good as its narrowest room. A room's short side is
      // its area divided by the strip length, so a long strip turns a small
      // office into a 0.85 m sliver: this is where the warehouse office came
      // from. Stop the strip before any room in it drops under the floor the
      // plan document enforces, and let the next strip take the remainder.
      const prospectiveLength = nextArea / side;
      const tooThin = [...strip, next].some(
        (room) =>
          areaOf(room) / prospectiveLength < minSideForRoom(room) - 0.001,
      );
      if (strip.length > 0 && (worst > 2.4 || tooThin)) break;
      strip.push(queue.shift()!);
      stripArea = nextArea;
      if (stripArea >= remaining * 0.999) break;
    }

    // The strip's own thickness is one side of every room in it, so it may not
    // be thinner than the narrowest room the strip holds. Without this a small
    // office in a deep plan came out 0.86 m thick: the thickness is area over
    // side, and a deep side makes it thin no matter what the room needs.
    const stripFloor = Math.min(...strip.map((room) => minSideForRoom(room)));
    const stripLength = Math.min(side, Math.max(stripFloor, stripArea / side));
    let offset = 0;
    for (const room of strip) {
      // Alone in a strip there is nothing to split, so the room keeps its floor
      // and grows slightly in area rather than becoming unbuildable.
      const run = Math.max(minSideForRoom(room), areaOf(room) / stripLength);
      const w = horizontal ? stripLength : run;
      const h = horizontal ? run : stripLength;
      placed.push({
        room: {
          ...room,
          lengthM: Math.round(w * 20) / 20,
          widthM: Math.round(h * 20) / 20,
          areaM2: Math.round(w * h * 100) / 100,
        },
        x: free.x + (horizontal ? 0 : offset),
        y: free.y + (horizontal ? offset : 0),
        w,
        h,
      });
      offset += run;
    }
    if (horizontal) {
      free = {
        x: free.x + stripLength,
        y: free.y,
        w: free.w - stripLength,
        h: free.h,
      };
    } else {
      free = {
        x: free.x,
        y: free.y + stripLength,
        w: free.w,
        h: free.h - stripLength,
      };
    }
  }
  return placed;
}

/** The order a draughtsman fills the plan in: public, service, private, wet. */
const ZONE_ORDER: Zone[] = [
  "entry",
  "public",
  "service",
  "other",
  "private",
  "wet",
];

export function layOut(rooms: PlanRoom[], recipe: LayoutRecipe): PlanGeometry {
  const queue = rooms
    .flatMap((room) =>
      Array.from({ length: Math.max(1, room.quantity) }, (_, index) => ({
        ...room,
        quantity: 1,
        name: room.quantity > 1 ? `${room.name} ${index + 1}` : room.name,
      })),
    )
    .sort(
      (a, b) =>
        ZONE_ORDER.indexOf(ZONE_OF(a.spaceType)) -
          ZONE_ORDER.indexOf(ZONE_OF(b.spaceType)) ||
        b.lengthM * b.widthM - a.lengthM * a.widthM,
    );

  const totalArea = queue.reduce(
    (total, room) => total + room.lengthM * room.widthM,
    0,
  );
  // A footprint derived from the sum of room areas can still be too tight to
  // give every room a buildable side: the packer then leaves a sliver for the
  // last strip, and the room in it comes out 0.84 m wide. When that happens the
  // drawing grows a little, which is what a real building does, rather than
  // shrinking a room below the floor the plan document enforces.
  const belowFloor = (entries: PlacedRoom[]) =>
    entries.some(
      (entry) =>
        Math.min(entry.w, entry.h) < minSideForRoom(entry.room) - 0.001,
    );
  let width = Math.sqrt(totalArea * recipe.aspect);
  let depth = totalArea / width;
  let placed = squarify(queue, width, depth);
  for (let attempt = 0; attempt < 8 && belowFloor(placed); attempt += 1) {
    width *= 1.05;
    depth *= 1.05;
    placed = squarify(queue, width, depth);
  }
  // A room longer than the drawing limit is a room nobody drew: split it into
  // equal segments and number them, which is what the plan document asks for
  // when it says "split it or bring it back inside the limit". A hotel corridor
  // serving twenty rooms is genuinely longer than 30 m, so it becomes two.
  placed = placed.flatMap((entry) => {
    const longest = Math.max(entry.w, entry.h);
    if (longest <= PRESET_MAX_ROOM_M + 0.001) return [entry];
    const parts = Math.ceil(longest / PRESET_MAX_ROOM_M);
    const along = entry.w >= entry.h;
    const size = longest / parts;
    return Array.from({ length: parts }, (_, index) => ({
      ...entry,
      room: {
        ...entry.room,
        name: `${entry.room.name} ${index + 1}`,
        lengthM: Math.round((along ? size : entry.w) * 20) / 20,
        widthM: Math.round((along ? entry.h : size) * 20) / 20,
        areaM2: Math.round(entry.w * entry.h * 100) / 100 / parts,
      },
      x: along ? entry.x + index * size : entry.x,
      y: along ? entry.y : entry.y + index * size,
      w: along ? size : entry.w,
      h: along ? entry.h : size,
    }));
  });

  return {
    placed,
    lengthM: Math.round(width * 100) / 100,
    widthM: Math.round(depth * 100) / 100,
    internalWallM: internalWallLength(placed, width, depth),
  };
}

/**
 * A layout that honours the dimensions it is given.
 *
 * The zoned packer derives each room's shape from its area, which is right for
 * a plan generated from a schedule and wrong for a plan a visitor is editing:
 * a bedroom typed at 4.5 m wide must be drawn 4.5 m wide. So an edited plan is
 * laid out by shelving the rooms at their stated size, front to back, and
 * letting the footprint grow to fit. The outer edge can step, which is what a
 * house does anyway; no room is stretched to make the rectangle tidy.
 */
export function layOutExact(rooms: PlanRoom[], aspect = 1.3): PlanGeometry {
  // The order is the plan's own order, kept deliberately: the editor addresses
  // rooms by position, so a rebuild must not reshuffle them under the visitor's
  // cursor. A published plan is already zoned when it arrives here. Each floor
  // is shelved on its own, so an upper floor stays an upper floor.
  const floors = [...new Set(rooms.map((room) => room.floor ?? 0))].sort();
  const placedByIndex = new Map<number, PlacedRoom>();
  let widest = 0;
  let deepest = 0;
  for (const floor of floors) {
    const queue = rooms
      .map((room, index) => ({ room, index }))
      .filter(({ room }) => (room.floor ?? 0) === floor);
    const totalArea = queue.reduce(
      (total, { room }) => total + room.lengthM * room.widthM,
      0,
    );
    const targetWidth = Math.sqrt(totalArea * aspect);
    let x = 0;
    let y = 0;
    let rowHeight = 0;
    for (const { room, index } of queue) {
      const w = room.widthM;
      const h = room.lengthM;
      if (x > 0 && x + w > targetWidth + 0.05) {
        x = 0;
        y += rowHeight;
        rowHeight = 0;
      }
      placedByIndex.set(index, {
        room: {
          ...room,
          areaM2: Math.round((w * h + (room.bayAreaM2 ?? 0)) * 100) / 100,
        },
        x,
        y,
        w,
        h,
        floor,
      });
      x += w;
      rowHeight = Math.max(rowHeight, h);
      widest = Math.max(widest, x);
    }
    deepest = Math.max(deepest, y + rowHeight);
  }
  const placed = rooms.map((_, index) => placedByIndex.get(index)!);
  const walls = measureWalls(placed);
  return {
    placed,
    lengthM: Math.round(widest * 100) / 100,
    widthM: Math.round(deepest * 100) / 100,
    internalWallM: walls.internalM,
    externalWallM: walls.externalM,
    storeys: floors.length,
  };
}

/**
 * Partition length, measured as the shared edges inside the footprint: every
 * vertical and horizontal boundary between two rooms is a wall.
 */
function internalWallLength(
  placed: PlacedRoom[],
  width: number,
  depth: number,
): number {
  let total = 0;
  for (let i = 0; i < placed.length; i += 1) {
    const a = placed[i];
    // Right edge, if it is not the outer wall.
    if (Math.abs(a.x + a.w - width) > 0.01) total += a.h;
    // Bottom edge, if it is not the outer wall.
    if (Math.abs(a.y + a.h - depth) > 0.01) total += a.w;
  }
  return Math.round(total * 10) / 10;
}
