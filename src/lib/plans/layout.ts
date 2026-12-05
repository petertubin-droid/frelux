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
/**
 * The bungalow, composed the way an architect sets one out.
 *
 * The shell is the union of the rooms, not a rectangle they are forced into, so
 * the plan can step. Three things make it step, and all three are the owner's
 * points: an ensuite projects out of the bedroom it serves (the push-out that
 * exists because the toilet is inside the room), the public front is a
 * different width from the private rear, and where one side runs out of rooms
 * before the other, the difference is a recess rather than a stretched room.
 */
/**
 * The bungalow, composed the way an architect sets one out.
 *
 * The shell is the union of the rooms, not a rectangle they are forced into, so
 * the plan steps. The step is not decoration: an ensuite sits beside the bedroom
 * it serves and stands proud of that bedroom's outer wall, which is the push-out
 * a toilet inside a room creates. Where one side runs out of rooms before the
 * other, the difference is a recess, not a stretched room, so the master takes a
 * band and never the whole side of the house.
 */
export function layOutBungalow(allRooms: PlanRoom[]): PlanGeometry {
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
  // The spine the bedrooms open onto: a lobby, or in a house that climbs to its
  // bedrooms, the stair hall, which does the same job on the ground floor.
  const lobby =
    rooms.find((room) => room.spaceType === "corridor") ??
    rooms.find((room) => room.spaceType === "staircase");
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
  const stairs = rooms.filter(
    (room) => room.spaceType === "staircase" && room !== lobby,
  );

  if (!lobby || beds.length < 1 || !living) {
    return layOut(rooms, recipeFor("linear", "A"));
  }

  /** How far an ensuite stands proud of the wall it serves, in metres. */
  const PUSHOUT = 0.6;

  type Rect = { room: PlanRoom; x: number; y: number; w: number; h: number };
  const placed: Rect[] = [];
  const put = (room: PlanRoom, x: number, y: number, w: number, h: number) => {
    placed.push({ room, x, y, w, h });
  };
  // Wet rooms are drawn with their width across the plan, so a bathroom takes a
  // shallow band rather than a deep one.
  const isWetRoom = (room: PlanRoom) =>
    room.spaceType === "toilet" || room.spaceType === "bathroom";
  const planW = (room: PlanRoom) =>
    isWetRoom(room) ? room.lengthM : room.widthM;
  const planD = (room: PlanRoom) =>
    isWetRoom(room) ? room.widthM : room.lengthM;

  const half = Math.ceil(beds.length / 2);
  const leftBeds = beds.slice(0, half);
  const rightBeds = beds.slice(half);

  // Ensuites follow their bedroom: they are created in bedroom order.
  const ensuites = wet.filter((room) => room.ensuite);
  const general = wet.filter(
    (room) => !room.ensuite && !/v\.?w\.?c/i.test(room.name),
  );
  const visitor = wet.filter((room) => /v\.?w\.?c/i.test(room.name));

  const ensuiteFor = (bedIndex: number) => ensuites[bedIndex];

  // A bedroom band is the bedroom and its ensuite side by side: the ensuite on
  // the outside, standing proud, so the master is never the whole side.
  const bandWidth = (bed: PlanRoom, ensuite?: PlanRoom) =>
    planW(bed) + (ensuite ? planW(ensuite) : 0);
  const bandDepth = (bed: PlanRoom, ensuite?: PlanRoom) =>
    Math.max(planD(bed), ensuite ? planD(ensuite) : 0);

  const leftBands = leftBeds.map((bed, index) => ({
    bed,
    ensuite: ensuiteFor(index),
  }));
  const rightBands = rightBeds.map((bed, index) => ({
    bed,
    ensuite: ensuiteFor(leftBeds.length + index),
  }));

  // Bands after the bedrooms: the wardrobe on the master's side and the general
  // toilet closing the lobby; on the other side the visitor's WC, which opens
  // onto the lobby at its mouth, and the stair. The kitchen and its store are
  // not here: they belong with the dining room, not at the end of the passage.
  const leftTail = [...wardrobes, ...general];
  const rightTail = [...visitor, ...stairs];

  const leftW = Math.max(
    0,
    ...leftBands.map((band) => bandWidth(band.bed, band.ensuite)),
    ...leftTail.map((room) => planW(room)),
  );
  const rightW = Math.max(
    0,
    ...rightBands.map((band) => bandWidth(band.bed, band.ensuite)),
    ...rightTail.map((room) => planW(room)),
  );
  const lobbyW = planW(lobby);

  const tailDepth = (tail: PlanRoom[]) =>
    tail.reduce((deepest, room) => Math.max(deepest, planD(room)), 0);
  const leftDepth =
    leftBands.reduce(
      (total, band) => total + bandDepth(band.bed, band.ensuite),
      0,
    ) + tailDepth(leftTail);
  const rightDepth =
    rightBands.reduce(
      (total, band) => total + bandDepth(band.bed, band.ensuite),
      0,
    ) + tailDepth(rightTail);
  const privateDepth = Math.max(leftDepth, rightDepth);

  // Left side, rear to front. The ensuite sits on the outer edge, pushed out.
  let y = 0;
  for (const band of leftBands) {
    const depth = bandDepth(band.bed, band.ensuite);
    // The bedroom stands against the lobby, so its door opens onto the spine
    // even when a wider band above it set the width of this side.
    const bedX = leftW - planW(band.bed);
    if (band.ensuite) {
      put(
        band.ensuite,
        bedX - planW(band.ensuite) - PUSHOUT,
        y,
        planW(band.ensuite) + PUSHOUT,
        planD(band.ensuite),
      );
    }
    put(band.bed, bedX, y, planW(band.bed), planD(band.bed));
    y += depth;
  }
  // The tail of a side is one band, not one band per room: a wardrobe beside the
  // general toilet, a store beside the kitchen. Stacking them is what made the
  // house run deep.
  if (leftTail.length) {
    // Right-aligned against the lobby, so the general toilet, which is last,
    // opens onto the spine at the end of the passage.
    let tailX =
      leftW - leftTail.reduce((total, room) => total + planW(room), 0);
    let tailDepth = 0;
    for (const room of leftTail) {
      put(room, tailX, y, planW(room), planD(room));
      tailX += planW(room);
      tailDepth = Math.max(tailDepth, planD(room));
    }
    y += tailDepth;
  }

  // Right side, the mirror: bedroom inside, ensuite on the outer edge.
  const rightX = leftW + lobbyW;
  y = 0;
  for (const band of rightBands) {
    const depth = bandDepth(band.bed, band.ensuite);
    put(band.bed, rightX, y, planW(band.bed), planD(band.bed));
    if (band.ensuite) {
      put(
        band.ensuite,
        rightX + planW(band.bed),
        y,
        planW(band.ensuite) + PUSHOUT,
        planD(band.ensuite),
      );
    }
    y += depth;
  }
  if (rightTail.length) {
    let tailX = rightX;
    let tailDepth = 0;
    for (const room of rightTail) {
      put(room, tailX, y, planW(room), planD(room));
      tailX += planW(room);
      tailDepth = Math.max(tailDepth, planD(room));
    }
    y += tailDepth;
  }

  // The lobby runs the depth of the private side and opens onto the living room.
  put(lobby, leftW, 0, lobbyW, privateDepth);

  // Public front: living, dining and kitchen in one run, each sharing a wall
  // with the next, the way a house is actually used: the front door opens into
  // the living room, the dining table sits between it and the kitchen, and food
  // never crosses the bedroom passage. The living room sits across the mouth of
  // the lobby so the private side is reached from it, not through the kitchen.
  const publicY = privateDepth;
  const livingW = planW(living);
  const livingD = planD(living);
  const livingX = leftW + lobbyW - livingW;
  put(living, livingX, publicY, livingW, livingD);
  let publicRight = livingX + livingW;
  if (dining) {
    put(dining, publicRight, publicY, planW(dining), planD(dining));
    publicRight += planW(dining);
  }
  let kitchenRect: Rect | undefined;
  if (kitchen) {
    put(kitchen, publicRight, publicY, planW(kitchen), planD(kitchen));
    kitchenRect = placed[placed.length - 1];
    publicRight += planW(kitchen);
  }

  const publicDepth = Math.max(
    livingD,
    ...(dining ? [planD(dining)] : []),
    ...(kitchen ? [planD(kitchen)] : []),
  );
  // The sitout is the entrance: a porch in front of the front door, off the
  // living room, which is where a visitor actually arrives.
  if (entry)
    put(entry, livingX, publicY + publicDepth, livingW, planD(entry));

  // The store is a pantry off the kitchen: it stands in front of the kitchen,
  // sharing its wall, so its door opens from the kitchen and nowhere else.
  if (store) {
    if (kitchenRect) {
      const storeW = Math.min(planW(store), kitchenRect.w);
      const storeD = (planW(store) * planD(store)) / storeW;
      put(
        store,
        kitchenRect.x + kitchenRect.w - storeW,
        kitchenRect.y + kitchenRect.h,
        storeW,
        storeD,
      );
    } else {
      put(store, publicRight, publicY, planW(store), planD(store));
      publicRight += planW(store);
    }
  }

  // A second veranda is the kitchen's back door: a covered yard on the side of
  // the kitchen, where the cooking and washing spill out. Without a kitchen it
  // sits behind the private side.
  if (rearVeranda) {
    const area = planW(rearVeranda) * planD(rearVeranda);
    if (kitchenRect) {
      put(
        rearVeranda,
        kitchenRect.x + kitchenRect.w,
        kitchenRect.y,
        area / kitchenRect.h,
        kitchenRect.h,
      );
      publicRight = Math.max(publicRight, kitchenRect.x + kitchenRect.w + area / kitchenRect.h);
    } else {
      put(
        rearVeranda,
        leftW + lobbyW,
        -area / Math.max(rightW, planW(rearVeranda)),
        Math.max(rightW, planW(rearVeranda)),
        area / Math.max(rightW, planW(rearVeranda)),
      );
    }
  }

  // Anything left over (a study, a garage) still gets a place rather than
  // being dropped: on the front, to the side of the living room away from the
  // kitchen, which is where a garage or a home office meets the street.
  const used = new Set(placed.map((rect) => rect.room));
  const leftovers = rooms.filter((room) => !used.has(room));
  let leftEdge = livingX;
  for (const room of leftovers) {
    leftEdge -= planW(room);
    put(room, leftEdge, publicY, planW(room), planD(room));
  }

  // Shift so the shell starts at the origin, then measure it.
  const minX = Math.min(...placed.map((rect) => rect.x));
  const minY = Math.min(...placed.map((rect) => rect.y));
  const out: PlacedRoom[] = placed.map((rect) => ({
    room: {
      ...rect.room,
      quantity: 1,
      lengthM: Math.round(rect.h * 20) / 20,
      widthM: Math.round(rect.w * 20) / 20,
      areaM2: Math.round(rect.w * rect.h * 100) / 100,
    },
    x: Math.round((rect.x - minX) * 20) / 20,
    y: Math.round((rect.y - minY) * 20) / 20,
    w: Math.round(rect.w * 20) / 20,
    h: Math.round(rect.h * 20) / 20,
  }));
  const width = Math.max(...out.map((room) => room.x + room.w));
  const depth = Math.max(...out.map((room) => room.y + room.h));
  return {
    placed: out,
    lengthM: Math.round(width * 100) / 100,
    widthM: Math.round(depth * 100) / 100,
    internalWallM: internalWallLength(out, width, depth),
  };
}
