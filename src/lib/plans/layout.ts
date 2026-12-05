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
  const areaOf = (room: PlanRoom) => planW(room) * planD(room);
  /** Depth a room needs to keep its floor area at a given width. */
  const depthAt = (room: PlanRoom, width: number, min = 1.2) =>
    Math.max(min, areaOf(room) / Math.max(width, 0.1));

  // Ensuites follow their bedroom: they are created in bedroom order.
  const ensuites = wet.filter((room) => room.ensuite);
  const visitor = wet.filter((room) => /v\.?w\.?c/i.test(room.name));
  const general = wet.filter(
    (room) => !room.ensuite && !/v\.?w\.?c/i.test(room.name),
  );
  const lobbyW = Math.max(1.2, planW(lobby));

  /**
   * A bedroom band: the bedroom against the lobby, its ensuite on the outer
   * wall, both the full depth of the band. A long, narrow ensuite beside the
   * bed is how a toilet inside a room is actually drawn, and it leaves no
   * dead corner behind it.
   */
  type BedBand = { bed: PlanRoom; ensuite?: PlanRoom; depth: number; ensW: number };
  const bedBand = (bed: PlanRoom, ensuite?: PlanRoom): BedBand => {
    const depth = planD(bed);
    const ensW = ensuite ? Math.max(1.5, areaOf(ensuite) / depth) : 0;
    return { bed, ensuite, depth, ensW };
  };
  const bandW = (band: BedBand) => planW(band.bed) + band.ensW;

  /**
   * The service block, the heart of the reference plan: dining and kitchen
   * side by side so the table is one step from the cooker, the store behind
   * the kitchen, the back veranda over the dining when the block reaches the
   * rear wall. It sits directly on the living room, so the three rooms read as
   * one cluster rather than a run down the house.
   */
  const serviceBlock = (
    x0: number,
    y0: number,
    width: number,
    verandaInside: boolean,
    minDepth = 0,
  ): number => {
    // Too narrow for the table and the worktop side by side: the dining sits
    // on the living room and the kitchen behind it, store at the back.
    if (width < 5.0 && dining && kitchen) {
      const list = [dining, kitchen, ...(store ? [store] : [])];
      const d = list.map((room) =>
        depthAt(room, width, room === store ? 1.2 : 2.6),
      );
      const total = d.reduce((t, v) => t + v, 0);
      if (total < minDepth) d[0] += minDepth - total;
      let y = y0;
      list.forEach((room, i) => {
        put(room, x0, y, width, d[i]);
        y += d[i];
      });
      if (rearVeranda) {
        const k = placed.find((rect) => rect.room === kitchen)!;
        put(rearVeranda, x0 + width, k.y, Math.max(1.2, areaOf(rearVeranda) / k.h), k.h);
      }
      return Math.max(total, minDepth);
    }
    const left: PlanRoom[] = [];
    if (verandaInside && rearVeranda) left.push(rearVeranda);
    if (dining) left.push(dining);
    const right: PlanRoom[] = [];
    if (kitchen) right.push(kitchen);
    if (store) right.push(store);
    if (!left.length && !right.length) return 0;
    let kitchenW = kitchen ? planW(kitchen) : store ? planW(store) : 0;
    if (!left.length) kitchenW = width;
    else if (!right.length) kitchenW = 0;
    else kitchenW = Math.min(Math.max(kitchenW, 2.4), width - 2.4);
    const leftW = width - kitchenW;
    const leftD = left.map((room) => depthAt(room, leftW, room === dining ? 2.6 : 1.5));
    const rightD = right.map((room) =>
      depthAt(room, kitchenW, room === kitchen ? 2.6 : 1.2),
    );
    const sum = (list: number[]) => list.reduce((total, d) => total + d, 0);
    const depth = Math.max(sum(leftD), sum(rightD), minDepth);
    // The shorter side grows to meet the other: the dining on the left, the
    // kitchen (not the store) on the right.
    if (left.length) leftD[leftD.length - 1] += depth - sum(leftD);
    if (right.length) rightD[0] += depth - sum(rightD);
    let y = y0;
    left.forEach((room, index) => {
      put(room, x0, y, leftW, leftD[index]);
      y += leftD[index];
    });
    y = y0;
    right.forEach((room, index) => {
      put(room, x0 + leftW, y, kitchenW, rightD[index]);
      y += rightD[index];
    });
    // Outside the block, the back veranda is the kitchen's back door: it stands
    // on the outer wall beside the kitchen.
    if (!verandaInside && rearVeranda && kitchen) {
      const k = placed.find((rect) => rect.room === kitchen)!;
      put(rearVeranda, x0 + width, k.y, Math.max(1.2, areaOf(rearVeranda) / k.h), k.h);
    }
    return depth;
  };

  /** The front row: the entrance sitout with the visitor's WC beside it. */
  const frontRow = (x0: number, y0: number, width: number) => {
    const vwc = visitor[0];
    const vwcW = vwc ? Math.min(planW(vwc), width / 3) : 0;
    const entryW = width - vwcW;
    const depth = Math.max(
      entry ? depthAt(entry, entryW, 1.8) : 0,
      vwc ? Math.max(planD(vwc), 1.5) : 0,
    );
    if (entry) put(entry, x0, y0, entryW, depth);
    if (vwc) put(vwc, x0 + entryW, y0, vwcW, depth);
    // Any further visitor's WC opens off the living room beside the first.
    let x = x0 + width;
    for (const extra of visitor.slice(1)) {
      put(extra, x, y0, planW(extra), depth);
      x += planW(extra);
    }
    return depth;
  };

  if (beds.length <= 2) {
    /*
     * One private wing beside the public column: the owner's reference plan.
     * The master band at the rear, the second bedroom band at the front, and
     * between them a short lobby with the wardrobe and the shared wet rooms
     * stacked beside it, so every door opens onto a few square metres of
     * passage rather than a corridor. The lobby stands against the living
     * room, which is how the private side is reached.
     */
    // A one-bedroom home has the bedroom at the rear and the lobby, with
    // its wardrobe and shared toilet, in front of it beside the living room.
    const topBand: BedBand = bedBand(beds[0], ensuites[0]);
    const bottomBand: BedBand | undefined =
      beds.length === 2 ? bedBand(beds[1], ensuites[1]) : undefined;
    const core = [...wardrobes, ...general];
    const coreStackW = core.length
      ? Math.max(...core.map((room) => planW(room)))
      : 0;
    const stairsW = stairs.reduce((total, room) => total + planW(room), 0);
    const wingW = Math.max(
      bandW(topBand),
      bottomBand ? bandW(bottomBand) : 0,
      coreStackW + stairsW + lobbyW,
    );
    // Without a wet stack the lobby is the hall across the wing.
    const stackW = core.length ? wingW - stairsW - lobbyW : 0;
    const hallW = wingW - stairsW - stackW;
    const coreD = core.map((room) => depthAt(room, stackW, 1.2));
    let coreDepth = Math.max(
      coreD.reduce((total, d) => total + d, 0),
      lobby.spaceType === "staircase" ? planD(lobby) : 1.8,
      ...stairs.map((room) => planD(room)),
    );

    // The public column: service block, living room, entrance row.
    const publicW = Math.max(
      planW(living),
      (dining ? planW(dining) : 0) + (kitchen ? planW(kitchen) : 0),
      5.4,
    );
    const publicX = wingW;
    const serviceD = serviceBlock(publicX, 0, publicW, true);
    let livingD = depthAt(living, publicW, 3.3);

    // The lobby must meet the living room along a door's width.
    // The master grows rather than the passage: a bigger bedroom is worth
    // having, a longer lobby is not.
    if (topBand.depth + coreDepth < serviceD + 1.0)
      topBand.depth = serviceD + 1.0 - coreDepth;
    const topD = topBand.depth;
    if (topD > serviceD + livingD - 1.0) livingD = topD - serviceD + 1.0;

    const frontY = () => serviceD + livingD;
    const privateD = topD + coreDepth + (bottomBand ? bottomBand.depth : 0);
    const vwcProbe = visitor[0];
    const frontD =
      entry || vwcProbe
        ? Math.max(
            entry ? depthAt(entry, publicW - (vwcProbe ? Math.min(planW(vwcProbe), publicW / 3) : 0), 1.8) : 0,
            vwcProbe ? Math.max(planD(vwcProbe), 1.5) : 0,
          )
        : 0;
    // The house is one rectangle: the shorter side grows, the second bedroom
    // on the private side, the living room on the public side.
    const depth = Math.max(privateD, serviceD + livingD + frontD);
    if (privateD < depth) {
      const extra = depth - privateD;
      if (bottomBand) bottomBand.depth += extra;
      else {
        // The bedroom takes what it can while the lobby still meets the
        // living room; only the remainder lengthens the lobby.
        const room = Math.max(0, Math.min(extra, serviceD + livingD - 1.0 - topBand.depth));
        topBand.depth += room;
        coreDepth += extra - room;
      }
    } else livingD += depth - (serviceD + livingD + frontD);

    put(living, publicX, serviceD, publicW, livingD);
    frontRow(publicX, frontY(), publicW);

    let y = 0;
    const placeBand = (band: BedBand) => {
      if (band.ensuite) put(band.ensuite, 0, y, band.ensW, band.depth);
      put(band.bed, band.ensW, y, wingW - band.ensW, band.depth);
      y += band.depth;
    };
    placeBand(topBand);
    const extra = coreDepth - coreD.reduce((total, d) => total + d, 0);
    if (core.length) coreD[coreD.length - 1] += extra;
    let cy = y;
    core.forEach((room, index) => {
      put(room, 0, cy, stackW, coreD[index]);
      cy += coreD[index];
    });
    let sx = stackW;
    for (const stair of stairs) {
      put(stair, sx, y, planW(stair), coreDepth);
      sx += planW(stair);
    }
    put(lobby, sx, y, hallW, coreDepth);
    y += coreDepth;
    if (bottomBand) placeBand(bottomBand);

    // A study or garage stands on the outer side of the public column, its
    // front on the street line.
    const used = new Set(placed.map((rect) => rect.room));
    let ly = depth;
    for (const room of rooms.filter((r) => !used.has(r))) {
      ly -= planD(room);
      put(room, publicX + publicW, ly, planW(room), planD(room));
    }
  } else {
    /*
     * A larger house folds its bedrooms either side of the lobby, and the
     * public band sits across the front: the living room under the mouth of
     * the lobby, the dining and kitchen block beside it on the same band, so
     * the kitchen is never more than the dining table away from the sitting
     * room. Every band is stretched to its side's width, so there are no
     * notches between bedrooms of different sizes.
     */
    const half = Math.ceil(beds.length / 2);
    const leftBands = beds.slice(0, half).map((bed, i) => bedBand(bed, ensuites[i]));
    const rightBands = beds
      .slice(half)
      .map((bed, i) => bedBand(bed, ensuites[half + i]));

    type Tail = PlanRoom[];
    const leftTail: Tail = [];
    const rightTail: Tail = [];
    // A tail is one row across its side; on a side that runs short of the
    // other it stacks instead, one room per row, so the side fills with
    // rooms rather than with a stretched bedroom.
    const stacked = new Set<Tail>();
    const rowD = (room: PlanRoom) => Math.max(planD(room), 1.5);
    const tailDepth = (tail: Tail) =>
      !tail.length
        ? 0
        : stacked.has(tail)
          ? tail.reduce((total, room) => total + rowD(room), 0)
          : Math.max(...tail.map(rowD));
    const sideDepth = (bands: BedBand[], tail: Tail) =>
      bands.reduce((total, band) => total + band.depth, 0) + tailDepth(tail);
    // The shared toilet and the stair go to the shorter side.
    for (const room of [...wardrobes, ...general, ...stairs]) {
      if (sideDepth(leftBands, leftTail) <= sideDepth(rightBands, rightTail))
        leftTail.push(room);
      else rightTail.push(room);
    }
    for (const [tail, bands, other, otherTail] of [
      [leftTail, leftBands, rightBands, rightTail],
      [rightTail, rightBands, leftBands, leftTail],
    ] as const) {
      if (tail.length > 1 && sideDepth(bands, tail) < sideDepth(other, otherTail) - 1.0) {
        stacked.add(tail);
        // Never overshoot the other side by stacking.
        if (sideDepth(bands, tail) > sideDepth(other, otherTail) + 0.5)
          stacked.delete(tail);
      }
    }
    const tailW = (tail: Tail) =>
      stacked.has(tail)
        ? Math.max(...tail.map((room) => planW(room)))
        : tail.reduce((total, room) => total + planW(room), 0);
    const leftW = Math.max(...leftBands.map(bandW), tailW(leftTail));
    const rightW = Math.max(...rightBands.map(bandW), tailW(rightTail), 3.6);
    const privateD = Math.max(
      sideDepth(leftBands, leftTail),
      sideDepth(rightBands, rightTail),
    );
    // The shorter side's last bedroom takes up the difference.
    for (const [bands, tail] of [
      [leftBands, leftTail],
      [rightBands, rightTail],
    ] as const) {
      const gap = privateD - sideDepth(bands, tail);
      if (gap > 0 && bands.length) bands[bands.length - 1].depth += gap;
    }

    const rightX = leftW + lobbyW;
    const placeSide = (
      bands: BedBand[],
      tail: Tail,
      x0: number,
      width: number,
      lobbySide: "left" | "right",
    ) => {
      let y = 0;
      for (const band of bands) {
        const bedW = width - band.ensW;
        if (lobbySide === "right") {
          if (band.ensuite) put(band.ensuite, x0, y, band.ensW, band.depth);
          put(band.bed, x0 + band.ensW, y, bedW, band.depth);
        } else {
          put(band.bed, x0, y, bedW, band.depth);
          if (band.ensuite) put(band.ensuite, x0 + bedW, y, band.ensW, band.depth);
        }
        y += band.depth;
      }
      if (!tail.length) return;
      const depth = privateD - y;
      // The shared toilet stands against the lobby; the others take the rest.
      const ordered = [...tail].sort((a, b) => {
        const rank = (room: PlanRoom) => (general.includes(room) ? 1 : 0);
        return lobbySide === "right" ? rank(a) - rank(b) : rank(b) - rank(a);
      });
      if (stacked.has(tail)) {
        // One room per row, the shared toilet last, at the lobby's mouth.
        const rows = [...tail].sort(
          (a, b) => (general.includes(a) ? 1 : 0) - (general.includes(b) ? 1 : 0),
        );
        const natural = rows.reduce((t, room) => t + rowD(room), 0);
        let ry = y;
        rows.forEach((room) => {
          const h = (rowD(room) / natural) * depth;
          put(room, x0, ry, width, h);
          ry += h;
        });
        return;
      }
      const natural = tailW(ordered);
      let x = x0;
      ordered.forEach((room) => {
        const w = (planW(room) / natural) * width;
        put(room, x, y, w, depth);
        x += w;
      });
    };
    placeSide(leftBands, leftTail, 0, leftW, "right");
    placeSide(rightBands, rightTail, rightX, rightW, "left");
    put(lobby, leftW, 0, lobbyW, privateD);

    // The public band: the living room under the mouth of the lobby, the
    // dining and kitchen beside it, sharing the band and its depth.
    const houseW = leftW + lobbyW + rightW;
    const livingW = Math.min(
      Math.max(planW(living), leftW + 1.0),
      houseW - 4.2,
    );
    const serviceW = houseW - livingW;
    const livingD = Math.max(depthAt(living, livingW, 3.6), 3.6);
    const mark = placed.length;
    const probeD = serviceBlock(livingW, privateD, serviceW, false);
    if (probeD < livingD) {
      placed.splice(mark);
      serviceBlock(livingW, privateD, serviceW, false, livingD);
    }
    const bandD = Math.max(livingD, probeD);
    put(living, 0, privateD, livingW, bandD);
    frontRow(0, privateD + bandD, livingW);

    // A study or garage meets the street beside the living room.
    const used = new Set(placed.map((rect) => rect.room));
    let lx = 0;
    for (const room of rooms.filter((r) => !used.has(r))) {
      lx -= planW(room);
      put(room, lx, privateD, planW(room), Math.max(planD(room), bandD));
    }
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
