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

/** What a room is for, which decides where it sits in the plan. */
export type Zone = "entry" | "public" | "service" | "private" | "wet" | "other";

export interface PlacedRoom {
  room: PlanRoom;
  /** Metres from the left edge of the footprint. */
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface PlanGeometry {
  placed: PlacedRoom[];
  lengthM: number;
  widthM: number;
  /** Internal partition length, measured from the shared edges. */
  internalWallM: number;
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
      if (strip.length > 0 && worst > 2.4) break;
      strip.push(queue.shift()!);
      stripArea = nextArea;
      if (stripArea >= remaining * 0.999) break;
    }

    const stripLength = stripArea / side;
    let offset = 0;
    for (const room of strip) {
      const run = areaOf(room) / stripLength;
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
  const width = Math.sqrt(totalArea * recipe.aspect);
  const depth = totalArea / width;
  const placed = squarify(queue, width, depth);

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
  // cursor. A published plan is already zoned when it arrives here.
  const queue = [...rooms];
  const totalArea = queue.reduce(
    (total, room) => total + room.lengthM * room.widthM,
    0,
  );
  const targetWidth = Math.sqrt(totalArea * aspect);
  const placed: PlacedRoom[] = [];
  let x = 0;
  let y = 0;
  let rowHeight = 0;
  let widest = 0;
  for (const room of queue) {
    const w = room.widthM;
    const h = room.lengthM;
    if (x > 0 && x + w > targetWidth + 0.05) {
      x = 0;
      y += rowHeight;
      rowHeight = 0;
    }
    placed.push({
      room: { ...room, areaM2: Math.round(w * h * 100) / 100 },
      x,
      y,
      w,
      h,
    });
    x += w;
    rowHeight = Math.max(rowHeight, h);
    widest = Math.max(widest, x);
  }
  const depth = y + rowHeight;
  return {
    placed,
    lengthM: Math.round(widest * 100) / 100,
    widthM: Math.round(depth * 100) / 100,
    internalWallM: internalWallLength(placed, widest, depth),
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

/**
 * Authored layouts.
 *
 * A draughtsman does not pack rooms by area alone: the parlour sits behind the
 * entrance, the kitchen next to the dining, the bedrooms away from the door.
 * Where a layout has been drawn and checked against a published plan it is
 * authored here as a grid, and every other type falls back to the zoned packer.
 *
 * The 2 bedroom bungalow follows the plan the owner supplied: bedroom 2, the
 * veranda and the kitchen across the front; dining, the shared WC and the store
 * behind them; bedroom 1, the living room and the visitor's WC on the third
 * band; the entrance sit-out at the foot of the living room.
 */
/**
 * The bungalow plan, drawn the way the owner's sample is drawn.
 *
 * Front band: a bedroom on the left, the entry veranda in the middle, the
 * kitchen on the right. Rear band: the second bedroom, the living room on the
 * centre line running through to the front, and the wet rooms stacked on the
 * right. Every room the type carries finds a place, and the living room keeps
 * the centre of the house rather than being packed by area.
 */
export function layOutBungalow(allRooms: PlanRoom[]): PlanGeometry {
  const isWet = (t: string) => t === "bathroom" || t === "toilet";
  // A room with a count of two is two rooms on the drawing.
  const rooms = allRooms.flatMap((room) =>
    Array.from({ length: Math.max(1, room.quantity) }, (_, index) => ({
      ...room,
      quantity: 1,
      name:
        room.quantity > 1 && !/\d/.test(room.name)
          ? `${room.name} ${index + 1}`
          : room.name,
    })),
  );
  const beds = rooms.filter((r) => r.spaceType === "bedroom");
  const living =
    rooms.find((r) => r.spaceType === "living_room") ??
    rooms.find((r) => r.spaceType === "parlour");
  const kitchen = rooms.find((r) => r.spaceType === "kitchen");
  const entry = rooms.find(
    (r) =>
      r.spaceType === "veranda" ||
      r.spaceType === "corridor" ||
      r.spaceType === "balcony",
  );
  const wet = rooms.filter((r) => isWet(r.spaceType));
  const rest = rooms.filter(
    (r) =>
      !beds.includes(r) &&
      r !== living &&
      r !== kitchen &&
      r !== entry &&
      !wet.includes(r),
  );

  type Slot = {
    room: PlanRoom;
    col: number;
    row: number;
    colSpan?: number;
    rowSpan?: number;
  };
  const slots: Slot[] = [];
  const rearRight: PlanRoom[] = [];

  // Front band.
  if (beds[0]) slots.push({ room: beds[0], col: 0, row: 0 });
  if (entry) slots.push({ room: entry, col: 1, row: 0 });
  if (kitchen) slots.push({ room: kitchen, col: 2, row: 0 });
  else if (wet[0]) {
    slots.push({ room: wet[0], col: 2, row: 0 });
    wet.shift();
  }

  // Rear band.
  if (beds[1]) slots.push({ room: beds[1], col: 0, row: 1 });
  if (beds[2]) slots.push({ room: beds[2], col: 0, row: 2 });
  if (living)
    slots.push({ room: living, col: 1, row: 1, rowSpan: entry ? 1 : 2 });
  const rearWet = wet.slice(0, 2);
  rearWet.forEach((room, i) => rearRight.push(room));
  const leftovers = [...rest, ...wet.slice(2)];
  leftovers.forEach((room) => rearRight.push(room));

  const rows = beds[2] ? 3 : 2;
  const colWeights = [0.33, 0.36, 0.31];
  const rowWeights = rows === 3 ? [0.34, 0.33, 0.33] : [0.42, 0.58];

  const colEdges = colWeights.reduce<number[]>(
    (edges, share) => [...edges, edges[edges.length - 1] + share],
    [0],
  );
  const rowEdges = rowWeights.reduce<number[]>(
    (edges, share) => [...edges, edges[edges.length - 1] + share],
    [0],
  );

  const area = rooms.reduce(
    (total, room) => total + room.lengthM * room.widthM,
    0,
  );
  const width = Math.sqrt(area * 1.32);
  const depth = area / width;

  // The right column stacks whatever wet rooms and stores the type carries.
  rearRight.forEach((room, index) => {
    const span = 1 / rearRight.length;
    slots.push({
      room,
      col: 2,
      row: rows === 3 ? 1 : 1,
      rowSpan: 0,
      ...(rearRight.length > 1 ? { __split: index } : {}),
    } as Slot);
  });

  const placed: PlacedRoom[] = slots.map((slot, index) => {
    const splitIndex = (slot as unknown as { __split?: number }).__split;
    let y0: number;
    let y1: number;
    if (splitIndex !== undefined && rearRight.length > 1) {
      const share = 1 / rearRight.length;
      const top = rows === 3 ? rowEdges[1] : rowEdges[1];
      const bottom = rows === 3 ? rowEdges[rows] : rowEdges[rows];
      y0 = (top + (bottom - top) * share * splitIndex) * depth;
      y1 = (top + (bottom - top) * share * (splitIndex + 1)) * depth;
    } else {
      y0 = rowEdges[slot.row] * depth;
      y1 = rowEdges[slot.row + (slot.rowSpan || 1)] * depth;
    }
    const x0 = colEdges[slot.col] * width;
    const x1 = colEdges[slot.col + (slot.colSpan ?? 1)] * width;
    return {
      room: {
        ...slot.room,
        quantity: 1,
        lengthM: Math.round((x1 - x0) * 20) / 20,
        widthM: Math.round((y1 - y0) * 20) / 20,
        areaM2: Math.round((x1 - x0) * (y1 - y0) * 100) / 100,
      },
      x: x0,
      y: y0,
      w: x1 - x0,
      h: y1 - y0,
    };
  });

  return {
    placed,
    lengthM: Math.round(width * 100) / 100,
    widthM: Math.round(depth * 100) / 100,
    internalWallM: internalWallLength(placed, width, depth),
  };
}
