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

  const beds = rooms.filter((room) => room.spaceType === "bedroom");
  const wet = rooms.filter(
    (room) => room.spaceType === "bathroom" || room.spaceType === "toilet",
  );
  const wardrobes = rooms.filter((room) => /wardrobe/i.test(room.name));
  const living = rooms.find(
    (room) => room.spaceType === "living_room" || room.spaceType === "parlour",
  );
  const dining = rooms.find((room) => room.spaceType === "dining");
  const kitchen = rooms.find((room) => room.spaceType === "kitchen");
  const lobby = rooms.find((room) => room.spaceType === "corridor");
  const verandas = rooms.filter(
    (room) => room.spaceType === "veranda" || room.spaceType === "balcony",
  );
  const entry = verandas.find((room) =>
    /entrance|sitout|sit-out/i.test(room.name),
  );
  const rearVeranda = verandas.find((room) => room !== entry);
  const store = rooms.find(
    (room) => room.spaceType === "store" && !/wardrobe/i.test(room.name),
  );
  const stairs = rooms.filter((room) => room.spaceType === "staircase");

  // The template needs a lobby spine to hang the private rooms off. A type
  // without one is packed by zone instead.
  if (!lobby || beds.length < 2 || !living) {
    return layOut(rooms, recipeFor("linear", "A"));
  }

  /**
   * The grid, as an architect sets it out. Bedrooms run down both sides of the
   * lobby, not down one: a house whose bedrooms are all on one side has to grow
   * a corridor as long as the house, which is why a four bedroom bungalow came
   * out 36 m deep. The master takes the left, the second bedroom the right
   * beside the kitchen, and the wet rooms and wardrobes stack at the end of each
   * side, with the general toilet on the last band of the lobby.
   */
  type Slot = {
    room: PlanRoom;
    col: number;
    row: number;
    colSpan?: number;
    rowSpan?: number;
    /** Drawn with its width across the plan, which keeps wet bands shallow. */
    rotated?: boolean;
  };
  const slots: Slot[] = [];

  const half = Math.ceil(beds.length / 2);
  const leftBeds = beds.slice(0, half);
  const rightBeds = beds.slice(half);

  // Ensuites are created in bedroom order, so the i-th ensuite belongs to the
  // i-th bedroom and follows it to whichever side that bedroom sits on.
  const ensuites = wet.filter((room) => room.ensuite);
  const general = wet.filter(
    (room) => !room.ensuite && !/v\.?w\.?c/i.test(room.name),
  );
  const visitor = wet.filter((room) => /v\.?w\.?c/i.test(room.name));

  const leftWet: PlanRoom[] = [];
  const rightWet: PlanRoom[] = [];
  beds.forEach((bedroom, index) => {
    const ensuite = ensuites[index];
    if (!ensuite) return;
    if (index < leftBeds.length) leftWet.push(ensuite);
    else rightWet.push(ensuite);
  });
  // The master's walk-in sits with the master; the general toilet closes the
  // lobby, which is the end of the left side.
  leftWet.push(...wardrobes, ...general);

  const bedBands = Math.max(leftBeds.length, rightBeds.length);
  const wetBands = Math.max(leftWet.length, rightWet.length);

  // Rear veranda across the living and service columns.
  if (rearVeranda)
    slots.push({ room: rearVeranda, col: 2, row: 0, colSpan: 2 });

  leftBeds.forEach((room, index) =>
    slots.push({ room, col: 0, row: 1 + index }),
  );
  rightBeds.forEach((room, index) =>
    slots.push({ room, col: 2, row: 1 + index }),
  );

  leftWet.forEach((room, index) =>
    slots.push({ room, col: 0, row: 1 + bedBands + index, rotated: true }),
  );
  rightWet.forEach((room, index) =>
    slots.push({ room, col: 2, row: 1 + bedBands + index, rotated: true }),
  );

  // The spine reaches every private door, the wet bands included, or the
  // bathrooms open onto a bedroom instead of onto the passage that serves them.
  slots.push({
    room: lobby,
    col: 1,
    row: 1,
    rowSpan: bedBands + wetBands,
  });

  // Public side across the front, so the house is wide rather than long.
  const publicRow = 1 + bedBands + wetBands;
  slots.push({ room: living, col: 0, row: publicRow, rowSpan: 2 });
  if (dining) slots.push({ room: dining, col: 2, row: publicRow });
  if (kitchen) slots.push({ room: kitchen, col: 3, row: publicRow });
  if (store) slots.push({ room: store, col: 3, row: publicRow + 1 });
  for (const room of visitor)
    slots.push({ room, col: 2, row: publicRow + 1, rotated: true });
  for (const room of stairs) slots.push({ room, col: 3, row: publicRow + 2 });
  if (entry) slots.push({ room: entry, col: 1, row: publicRow });

  // Anything the brief has that the grid has no slot for still gets a place.
  const used = new Set<PlanRoom>([
    ...beds,
    ...wet,
    ...wardrobes,
    living,
    lobby,
    ...verandas,
    ...(dining ? [dining] : []),
    ...(kitchen ? [kitchen] : []),
    ...(store ? [store] : []),
    ...stairs,
  ]);
  const others = rooms.filter((room) => !used.has(room));
  let extraRow = publicRow + 2;
  for (const room of others) slots.push({ room, col: 3, row: extraRow++ });

  // Column widths and row depths come from the rooms themselves, so the walls
  // line up on the dimensions the schedule states.
  const cols = [0, 0, 0, 0];
  const rows: number[] = [];
  for (const slot of slots) {
    const across = slot.rotated ? slot.room.lengthM : slot.room.widthM;
    const deep = slot.rotated ? slot.room.widthM : slot.room.lengthM;
    if (!slot.colSpan) {
      cols[slot.col] = Math.max(cols[slot.col], Math.round(across * 20) / 20);
    }
    if (!slot.rowSpan) {
      rows[slot.row] = Math.max(
        rows[slot.row] ?? 0,
        Math.round(deep * 20) / 20,
      );
    }
  }
  if (rearVeranda) rows[0] = Math.round(rearVeranda.widthM * 20) / 20;
  if (entry)
    rows[publicRow] = Math.max(
      rows[publicRow] ?? 0,
      Math.round(entry.widthM * 20) / 20,
    );
  for (let index = 0; index <= extraRow; index += 1)
    if (!rows[index]) rows[index] = 1.5;
  if (!cols[0]) cols[0] = 3.6;
  if (!cols[1]) cols[1] = 1.4;
  if (!cols[2]) cols[2] = 3.6;
  if (!cols[3]) cols[3] = 2.8;

  const colX = cols.reduce<number[]>(
    (acc, width) => [...acc, acc[acc.length - 1] + width],
    [0],
  );
  const rowY = rows.reduce<number[]>(
    (acc, depth) => [...acc, acc[acc.length - 1] + depth],
    [0],
  );

  const placed: PlacedRoom[] = slots.map((slot) => {
    const x0 = colX[slot.col];
    const x1 = colX[slot.col + (slot.colSpan ?? 1)];
    const y0 = rowY[slot.row];
    const y1 = rowY[slot.row + (slot.rowSpan ?? 1)];
    const w = Math.round((x1 - x0) * 20) / 20;
    const h = Math.round((y1 - y0) * 20) / 20;
    return {
      room: {
        ...slot.room,
        quantity: 1,
        lengthM: h,
        widthM: w,
        areaM2: Math.round(w * h * 100) / 100,
      },
      x: x0,
      y: y0,
      w,
      h,
    };
  });

  const width = colX[colX.length - 1];
  const depth = rowY[rowY.length - 1];
  return {
    placed,
    lengthM: Math.round(width * 100) / 100,
    widthM: Math.round(depth * 100) / 100,
    internalWallM: internalWallLength(placed, width, depth),
  };
}
