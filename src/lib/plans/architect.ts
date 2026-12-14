/**
 * The house, set out the way an architect sets one out.
 *
 * This module follows the reference plan the owner supplied. That plan is not
 * a rectangle with rooms packed into it. It has three strips side by side. The
 * private wing holds the bedrooms and their bathrooms. A lobby runs down the
 * middle and ends at an ante room behind the porch. The public wing holds the
 * lounge at the front, the dining room behind it and the kitchen at the back.
 * The kitchen has two doors, one to the dining room and one to the lobby, plus
 * a back door to its store and back veranda.
 *
 * The outline steps because the rooms make it step, not as decoration:
 *
 *   - an ensuite stands proud of the bedroom it serves, on the outside wall;
 *   - the visitor's WC sits forward of the master bedroom, beside the ante
 *     room, so a guest never walks into the private side;
 *   - the porch projects in front of the ante room;
 *   - the lounge has a splayed bay window, and a luxury plan adds a second bay
 *     on the dining room;
 *   - the store and back veranda form a lower wing behind or beside the
 *     kitchen;
 *   - in a house of two storeys the stair stands as a tower behind the lobby,
 *     and the bedrooms are upstairs around a landing directly above the lobby.
 *
 * Every rectangle placed here is a room the schedule prices: the takeoff reads
 * the same dimensions the drawing shows. A bay's floor is recorded with the
 * room it opens from, so it is costed too.
 *
 * These are concept plans: an architect and engineer confirm them before
 * anything is built.
 */

import type { PlanRoom } from "./plan-presets";
import type { PlacedRoom, PlanBay, PlanGeometry, PlanVoid } from "./layout";
import { measureWalls } from "./plan-walls";
import {
  PRESET_MAX_ROOM_M,
  PRESET_MIN_SERVICE_ROOM_M,
  minSideForRoom,
} from "./preset-document";

export interface HouseOptions {
  tier: "economy" | "standard" | "luxury";
  variant: "A" | "B";
  storeys: number;
  /**
   * Sides that are party walls shared with the next house: a terrace on both
   * sides, a semi-detached house on one. Nothing projects through a party
   * wall, so ensuites and wings stay inside on that side.
   */
  partyWalls: { left: boolean; right: boolean };
}

type Rect = {
  room: PlanRoom;
  x: number;
  y: number;
  w: number;
  h: number;
  floor: number;
};

const r05 = (value: number) => Math.round(value * 20) / 20;
const areaOf = (room: PlanRoom) => room.lengthM * room.widthM;
const isWet = (room: PlanRoom) =>
  room.spaceType === "toilet" || room.spaceType === "bathroom";
const isAnte = (room: PlanRoom) =>
  room.spaceType === "corridor" && /ante/i.test(room.name);
const isLobby = (room: PlanRoom) =>
  room.spaceType === "corridor" && !isAnte(room);
const isVisitor = (room: PlanRoom) => /v\.?w\.?c/i.test(room.name);
const isWardrobe = (room: PlanRoom) =>
  room.spaceType === "store" && /wardrobe/i.test(room.name);
const isEntry = (room: PlanRoom) =>
  (room.spaceType === "veranda" || room.spaceType === "balcony") &&
  /entrance|porch|sitout|sit-out/i.test(room.name);
const longSide = (room: PlanRoom) => Math.max(room.lengthM, room.widthM);
const shortSide = (room: PlanRoom) => Math.min(room.lengthM, room.widthM);
/** Depth a room needs to keep its floor area at a given width. */
const depthAt = (room: PlanRoom, width: number, min: number) =>
  Math.max(min, areaOf(room) / Math.max(width, 0.1));

/**
 * Widths for a band of small rooms (toilets, a walk-in) set side by side. Each
 * keeps its own long side along the band. When they fall well short of the
 * wing's width the rest is left as a recess in the outside wall, not given to
 * a toilet: an 8 m² WC is not a better WC. Close to the width, they stretch.
 */
function stripWidths(rooms: PlanRoom[], width: number): number[] {
  const natural = rooms.map((room) => Math.max(1.4, longSide(room)));
  const floors = rooms.map((room) => minSideForRoom(room));
  const total = natural.reduce((t, w) => t + w, 0);
  const scale = total >= width - 1.2 || total > width ? width / total : 1;
  // Scaling is how a band is made to fit, but a scale with no floor is how a
  // warehouse ended up with a 0.85 m office: every room shrank, including the
  // ones that had no room to give. Each room now stops at the same minimum the
  // plan document enforces, and a room with slack pays for one that cannot
  // shrink further.
  const scaled = natural.map((w, i) => Math.max(floors[i], w * scale));
  const over = scaled.reduce((t, w) => t + w, 0) - width;
  if (over <= 0.001) return scaled;
  const headroom = scaled.map((w, i) => Math.max(0, w - floors[i]));
  const pool = headroom.reduce((t, h) => t + h, 0);
  if (pool <= 0.001) return scaled;
  const take = Math.min(over, pool);
  return scaled.map((w, i) => w - headroom[i] * (take / pool));
}

/**
 * Split a room that is longer than the drawing limit.
 *
 * A hotel corridor serving twenty rooms is genuinely longer than 30 m, which is
 * the longest single room the plan document accepts. Two numbered segments is
 * how a draughtsman draws it, and how the document says to fix it: split it or
 * bring it back inside the limit.
 */
function splitOversize(entries: Rect[]): Rect[] {
  return entries.flatMap((entry) => {
    const longest = Math.max(entry.w, entry.h);
    if (longest <= PRESET_MAX_ROOM_M + 0.001) return [entry];
    const parts = Math.ceil(longest / PRESET_MAX_ROOM_M);
    const size = longest / parts;
    const along = entry.w >= entry.h;
    return Array.from({ length: parts }, (_, index) => ({
      ...entry,
      room: {
        ...entry.room,
        name: `${entry.room.name} ${index + 1}`,
        quantity: 1,
        lengthM: Math.round((along ? size : entry.w) * 20) / 20,
        widthM: Math.round((along ? entry.h : size) * 20) / 20,
        areaM2: Math.round(entry.w * entry.h * 100) / 100 / parts,
      },
      ...(along
        ? { x: entry.x + index * size, w: size }
        : { y: entry.y + index * size, h: size }),
    }));
  });
}

/** The ensuite that belongs to a bedroom, matched on the bedroom's own name. */
function ensuiteFor(bed: PlanRoom, wet: PlanRoom[]): PlanRoom | undefined {
  const master = /master/i.test(bed.name);
  return wet.find(
    (room) =>
      room.ensuite &&
      (master
        ? /^master/i.test(room.name)
        : room.name.toLowerCase() ===
          `${bed.name.toLowerCase()} toilet & bath`),
  );
}

/** A bedroom with its ensuite and how the pair is drawn. */
interface BedBand {
  bed: PlanRoom;
  ensuite?: PlanRoom;
  depth: number;
  /** The ensuite stands outside the column, on the outer wall. */
  ensuiteOut: boolean;
}

/**
 * Lay out a house. Returns null when the brief has no living room, which is a
 * building this composition does not describe; the caller then uses the
 * general packer.
 */
export function layOutHouse(
  input: PlanRoom[],
  options: HouseOptions,
): PlanGeometry | null {
  const rooms = input.flatMap((room) =>
    Array.from({ length: Math.max(1, room.quantity) }, (_, index) => ({
      ...room,
      quantity: 1,
      name:
        room.quantity > 1 && !/\d/.test(room.name)
          ? `${room.name} ${index + 1}`
          : room.name,
    })),
  );
  const living = rooms.find(
    (room) => room.spaceType === "living_room" || room.spaceType === "parlour",
  );
  if (!living) return null;

  const storeys = Math.max(1, options.storeys);
  const placed: Rect[] = [];
  const bays: PlanBay[] = [];
  const voids: PlanVoid[] = [];
  const put = (
    room: PlanRoom,
    x: number,
    y: number,
    w: number,
    h: number,
    floor: number,
  ) => {
    const rect = { room, x, y, w, h, floor };
    placed.push(rect);
    return rect;
  };
  const floorOf = (room: PlanRoom) => (storeys > 1 ? (room.floor ?? 0) : 0);
  const on = (floor: number) => rooms.filter((room) => floorOf(room) === floor);

  // ── What the ground floor holds ───────────────────────────────────────
  const ground = on(0);
  const dining = ground.find((room) => room.spaceType === "dining");
  const kitchen = ground.find((room) => room.spaceType === "kitchen");
  const store = ground.find(
    (room) => room.spaceType === "store" && !isWardrobe(room),
  );
  const ante = ground.find(isAnte);
  const entry = ground.find(isEntry);
  const outdoor = ground.filter(
    (room) =>
      (room.spaceType === "veranda" || room.spaceType === "balcony") &&
      room !== entry,
  );
  // The back veranda is the kitchen's back door; a balcony on a single-level
  // home opens off the lounge.
  const backVeranda = outdoor.find((room) => room.spaceType === "veranda");
  const loungeBalcony = outdoor.find((room) => room !== backVeranda);
  const stair = rooms.find((room) => room.spaceType === "staircase");
  const lobby = ground.find(isLobby);
  const groundBeds = ground.filter((room) => room.spaceType === "bedroom");
  const wetAll = rooms.filter(isWet);
  const groundWet = ground.filter(isWet);
  const visitors = groundWet.filter(isVisitor);
  const groundGeneral = groundWet.filter(
    (room) => !room.ensuite && !isVisitor(room),
  );
  const groundWardrobe = ground.find(isWardrobe);
  const groundExtras = ground.filter(
    (room) =>
      room.spaceType === "office" ||
      room.spaceType === "garage" ||
      room.spaceType === "other",
  );
  const study = groundExtras.find((room) => room.spaceType === "office");
  const garage = groundExtras.find((room) => room.spaceType === "garage");
  const otherExtras = groundExtras.filter(
    (room) => room !== study && room !== garage,
  );

  // ── Upper floor ───────────────────────────────────────────────────────
  const upper = storeys > 1 ? on(1) : [];
  const upperBeds = upper.filter((room) => room.spaceType === "bedroom");
  const landing = upper.find((room) => room.spaceType === "corridor");
  const upperGeneral = upper.filter(
    (room) => isWet(room) && !room.ensuite && !isVisitor(room),
  );
  const upperWardrobe = upper.find(isWardrobe);
  const upperBalcony = upper.find(
    (room) => room.spaceType === "balcony" || room.spaceType === "veranda",
  );

  // ── The three strips ──────────────────────────────────────────────────
  const stairW = stair ? Math.max(2.2, shortSide(stair)) : 0;
  const stairD = stair ? Math.max(3.0, areaOf(stair) / stairW) : 0;
  const lobbyW = Math.max(1.4, lobby ? shortSide(lobby) : 1.4, stairW);

  const groundPrivateNeeds =
    groundBeds.length > 0 || groundGeneral.length > 0 || study;
  const bedWidth = (bed: PlanRoom) => Math.max(2.7, shortSide(bed));
  const roomsInWing = groundBeds.length > 0 || Boolean(study);
  // Behind a party wall an ensuite cannot stand proud, so it takes its width
  // from inside the wing; the wing widens to keep the bedroom a bedroom.
  const ensuiteInside =
    options.partyWalls.left &&
    groundBeds.some((bed) => ensuiteFor(bed, wetAll));
  // A ground wing holding only a toilet stays as narrow as the toilet, a small
  // block beside the lobby, rather than a strip of empty wall.
  let privateW = roomsInWing
    ? Math.max(
        2.7,
        ...groundBeds.map(bedWidth),
        ...(study ? [shortSide(study)] : []),
      ) + (ensuiteInside ? 1.5 : 0)
    : groundPrivateNeeds
      ? Math.max(1.5, ...groundGeneral.map((room) => shortSide(room)))
      : 0;
  // Upstairs, an ensuite sits inside the bedroom's width (nothing projects over
  // the ground floor wall), so the wing is wide enough for both.
  const upperEnsW = 1.5;

  const anteW = ante ? Math.max(2.4, Math.min(3.6, longSide(ante))) : 0;
  const anteD = ante ? Math.max(2.4, areaOf(ante) / anteW) : 0;
  let publicW = Math.max(
    3.6,
    kitchen ? longSide(kitchen) : 0,
    dining ? longSide(dining) : 0,
    longSide(living) - lobbyW + (ante ? anteW : 0),
  );

  if (storeys > 1 && upperBeds.length > 0) {
    // Only a wing that exists downstairs is widened: an upper wing over an
    // empty ground strip would be a cantilever, not a house.
    const upperBedW = Math.max(...upperBeds.map(bedWidth)) + upperEnsW;
    if (upperBeds.length >= 2 && roomsInWing)
      privateW = Math.max(privateW, upperBedW);
    publicW = Math.max(publicW, upperBedW);
  }

  const left = { x0: 0, w: privateW };
  const spine = { x0: privateW, w: lobbyW };
  const pub = { x0: privateW + lobbyW, w: publicW };
  const rightEdge = pub.x0 + pub.w;

  // ── Front row (y = 0 is the back of the front row; the street is +y) ──
  let loungeX = spine.x0;
  let loungeW = spine.w + pub.w;
  if (ante) {
    put(ante, spine.x0, 0, anteW, anteD, 0);
    loungeX = spine.x0 + anteW;
    loungeW = rightEdge - loungeX;
  }
  const loungeD = Math.max(
    ante ? anteD + 0.6 : 3.3,
    areaOf(living) / loungeW,
    3.3,
  );
  put(living, loungeX, 0, loungeW, loungeD, 0);

  if (entry) {
    if (ante) {
      // Deep enough to fill the step to the lounge front, up to a porch's
      // sensible depth; beyond that the entrance is a recessed porch.
      put(
        entry,
        spine.x0,
        anteD,
        anteW,
        Math.max(depthAt(entry, anteW, 1.5), Math.min(2.7, loungeD - anteD)),
        0,
      );
    } else {
      // Economy: the porch stands in front of the lounge, on the lobby side.
      const w = Math.min(Math.max(2.4, areaOf(entry) / 1.8), loungeW - 1.8);
      put(entry, loungeX, loungeD, w, depthAt(entry, w, 1.5), 0);
    }
  }

  // The lounge bay: splayed at 45 degrees, centred on the free part of the
  // front wall.
  {
    const porch = placed.find((rect) => rect.room === entry);
    const freeFrom =
      porch && Math.abs(porch.y - loungeD) < 0.05 ? porch.x + porch.w : loungeX;
    const free = loungeX + loungeW - freeFrom;
    const bayW = Math.min(2.7, free - 0.6);
    if (bayW >= 1.5) {
      const depth = options.tier === "economy" ? 0.45 : 0.6;
      bays.push({
        floor: 0,
        room: living.name,
        side: "front",
        x: freeFrom + (free - bayW) / 2,
        y: loungeD,
        w: bayW,
        depth,
      });
    }
  }

  // A balcony on a single-level home projects from the lounge's outer wall.
  if (loungeBalcony) {
    const h = Math.min(loungeD, Math.max(2.4, longSide(loungeBalcony)));
    put(
      loungeBalcony,
      rightEdge,
      loungeD - h,
      depthAt(loungeBalcony, h, 1.2),
      h,
      0,
    );
  }

  // ── Public wing, from the front row backwards ─────────────────────────
  let pubTop = 0;
  if (dining) {
    const d = depthAt(dining, pub.w, 2.7);
    put(dining, pub.x0, pubTop - d, pub.w, d, 0);
    pubTop -= d;
    // No bay where the garage wing will stand against that wall.
    if (options.tier === "luxury" && !options.partyWalls.right && !garage) {
      bays.push({
        floor: 0,
        room: dining.name,
        side: "right",
        x: rightEdge,
        y: pubTop + Math.max(0, (d - 2.1) / 2),
        w: Math.min(2.1, d - 0.6),
        depth: 0.5,
      });
    }
  }
  let kitchenRect: Rect | undefined;
  if (kitchen) {
    const d = depthAt(kitchen, pub.w, 2.7);
    kitchenRect = put(kitchen, pub.x0, pubTop - d, pub.w, d, 0);
    pubTop -= d;
  }

  const masterFirst = [...groundBeds].sort(
    (a, b) => Number(/master/i.test(b.name)) - Number(/master/i.test(a.name)),
  );
  const master =
    masterFirst.find((bed) => /master/i.test(bed.name)) ?? masterFirst[0];
  const others = masterFirst.filter((bed) => bed !== master);
  // From three bedrooms a bungalow puts the rest behind the kitchen, with the
  // store and back veranda as a wing on the kitchen's outer wall. A flat has
  // party walls both sides and no room for that wing, so it keeps every
  // bedroom on the private side.
  const publicBeds =
    storeys === 1 && groundBeds.length >= 3 && !options.partyWalls.right
      ? others.slice(Math.ceil(others.length / 2))
      : [];
  const privateBeds = others.filter((bed) => !publicBeds.includes(bed));

  const band = (bed: PlanRoom, width: number, outAllowed: boolean): BedBand => {
    const ensuite = ensuiteFor(bed, wetAll);
    // An ensuite standing inside the wing takes its width out of the bedroom,
    // so the bedroom's depth must be measured on the width it keeps. Measuring
    // on the whole wing counted the ensuite twice and turned a 12.2 m2 double
    // into an 8.6 m2 room.
    const ensW = ensuite ? Math.max(1.5, shortSide(ensuite)) : 0;
    const bedW = outAllowed ? width : Math.max(1.5, width - ensW);
    // Round the depth up to the next 50 mm so a room never loses area to
    // rounding: a 3.4 by 3.4 m bedroom came back as 11.48 m2.
    const depth = Math.ceil(depthAt(bed, bedW, 2.7) * 20 - 1e-9) / 20;
    return {
      bed,
      ensuite,
      depth,
      ensuiteOut: outAllowed,
    };
  };
  /** Draw one band. `outer` is the side the ensuite stands on. */
  const placeBand = (
    b: BedBand,
    col: { x0: number; w: number },
    y: number,
    outer: "left" | "right",
    floor: number,
  ) => {
    const ens = b.ensuite;
    if (!ens) {
      put(b.bed, col.x0, y, col.w, b.depth, floor);
      return;
    }
    const ensW = Math.max(1.5, shortSide(ens));
    const ensD = Math.min(b.depth, Math.max(1.8, areaOf(ens) / ensW));
    if (b.ensuiteOut) {
      put(b.bed, col.x0, y, col.w, b.depth, floor);
      const ex = outer === "left" ? col.x0 - ensW : col.x0 + col.w;
      put(ens, ex, y, ensW, ensD, floor);
    } else {
      // Inside the wing: the ensuite takes the outer side, full band depth.
      const bedW = col.w - ensW;
      const bx = outer === "left" ? col.x0 + ensW : col.x0;
      const ex = outer === "left" ? col.x0 : col.x0 + bedW;
      put(b.bed, bx, y, bedW, b.depth, floor);
      put(ens, ex, y, ensW, b.depth, floor);
    }
  };

  // Behind the kitchen: the rest of the bedrooms, or the store and back veranda.
  const rightOut = !options.partyWalls.right;
  const leftOut = !options.partyWalls.left;
  for (const bed of publicBeds) {
    const b = band(bed, pub.w, rightOut);
    placeBand(b, pub, pubTop - b.depth, "right", 0);
    pubTop -= b.depth;
  }
  if (kitchenRect) {
    const k = kitchenRect;
    if (publicBeds.length > 0 && rightOut) {
      // A service wing on the kitchen's outer wall: the store at the back,
      // the back veranda in front of it, both entered from the kitchen.
      let wy = k.y;
      const wingW = Math.max(1.5, store ? shortSide(store) : 1.5);
      if (store) {
        const h = Math.min(k.h - 1.2, depthAt(store, wingW, 1.2));
        put(store, rightEdge, wy, wingW, h, 0);
        wy += h;
      }
      if (backVeranda) {
        const h = Math.max(1.2, k.y + k.h - wy);
        put(
          backVeranda,
          rightEdge,
          wy,
          Math.max(1.5, areaOf(backVeranda) / h),
          h,
          0,
        );
      }
    } else {
      // A lower wing behind the kitchen: the store on the lobby side, the back
      // veranda on the outer side, at different depths so the back steps.
      const storeW = store
        ? Math.min(pub.w - 1.5, Math.max(1.5, longSide(store)))
        : 0;
      if (store) {
        const h = depthAt(store, storeW, 1.2);
        put(store, pub.x0, k.y - h, storeW, h, 0);
      }
      if (backVeranda) {
        const w = pub.w - storeW;
        const h = depthAt(backVeranda, w, 1.5);
        put(backVeranda, pub.x0 + storeW, k.y - h, w, h, 0);
      }
    }
  } else if (store) {
    const h = depthAt(store, pub.w, 1.2);
    put(store, pub.x0, pubTop - h, pub.w, h, 0);
  }

  // ── Private wing (ground) ─────────────────────────────────────────────
  // The master closes the wing at the front, beside the ante room. Behind it
  // its walk-in wardrobe and the shared toilets, then the other bedrooms.
  let privTop = 0;
  if (privateW > 0) {
    if (master) {
      const b = band(master, privateW, leftOut);
      const front = ante
        ? Math.min(anteD - 0.9, b.depth - 1.0)
        : Math.min(loungeD - 0.9, b.depth - 1.0);
      const y = Math.max(0.3, front) - b.depth;
      placeBand(b, left, y, "left", 0);
      privTop = y;
      // The visitor's WC stands forward of the master, beside the ante room.
      const vwc = visitors[0];
      if (vwc && ante) {
        const w = Math.min(privateW, Math.max(1.4, shortSide(vwc)));
        const h = Math.max(1.5, areaOf(vwc) / w);
        put(vwc, left.x0 + left.w - w, y + b.depth, w, h, 0);
      }
    } else if (study) {
      // A storey house: the study is the room off the ante room.
      const d = depthAt(study, privateW, 2.7);
      const front = ante ? anteD - 0.3 : loungeD - 0.9;
      put(study, left.x0, front - d, privateW, d, 0);
      privTop = front - d;
      const vwc = visitors[0];
      if (vwc && ante) {
        const w = Math.min(privateW, Math.max(1.4, shortSide(vwc)));
        put(
          vwc,
          left.x0 + left.w - w,
          front,
          w,
          Math.max(1.5, areaOf(vwc) / w),
          0,
        );
      }
    }
    // Wardrobe and shared toilets share one band behind the master: the
    // toilets on the lobby side, the walk-in beyond them on the master's side.
    // Without an ante room to stand beside, the visitor's WC joins them.
    const vwcInCore = visitors[0] && !(ante && (master || study));
    const core = [
      ...(vwcInCore ? [visitors[0]] : []),
      ...groundGeneral,
      ...(groundWardrobe ? [groundWardrobe] : []),
    ];
    if (core.length) {
      const widths = stripWidths(core, privateW);
      const depth = Math.max(
        ...core.map((room, i) => depthAt(room, widths[i], 1.5)),
      );
      let x = left.x0 + left.w;
      core.forEach((room, i) => {
        x -= widths[i];
        put(room, x, privTop - depth, widths[i], depth, 0);
      });
      privTop -= depth;
    }
    for (const bed of privateBeds) {
      const b = band(bed, privateW, leftOut);
      placeBand(b, left, privTop - b.depth, "left", 0);
      privTop -= b.depth;
    }
    if (master && study) {
      const d = depthAt(study, privateW, 2.7);
      put(study, left.x0, privTop - d, privateW, d, 0);
      privTop -= d;
    }
  } else {
    // No private wing: the visitor's WC stands beside the ante room.
    const vwc = visitors[0];
    if (vwc) {
      const w = Math.max(1.4, shortSide(vwc));
      const h = Math.max(1.5, areaOf(vwc) / w);
      // Behind a party wall nothing may stand proud of the side wall, so the
      // WC goes behind the kitchen beside the lobby, which runs back to it;
      // the store and back veranda there step along to make room.
      const k = kitchenRect;
      const behind = k
        ? placed.filter(
            (rect) =>
              rect.floor === 0 &&
              rect.y < k.y - 0.01 &&
              rect.x >= pub.x0 - 0.02 &&
              rect.x < pub.x0 + pub.w - 0.02,
          )
        : [];
      const service = behind.every(
        (rect) =>
          rect.room.spaceType === "store" || rect.room.spaceType === "veranda",
      );
      const roomBehind =
        k &&
        service &&
        // Everything but the outermost keeps its width; that one must keep
        // at least 1.5 m once it gives up the WC's width.
        behind
          .sort((a, b) => a.x - b.x)
          .reduce(
            (t, rect, i, all) => t + (i === all.length - 1 ? 1.5 : rect.w),
            0,
          ) +
          w <=
          pub.w;
      if (ante) put(vwc, spine.x0 - w, Math.max(0, anteD - h), w, h, 0);
      else if (options.partyWalls.left && k && roomBehind) {
        const end = pub.x0 + pub.w;
        const sorted = [...behind].sort((a, b) => a.x - b.x);
        sorted.forEach((rect, i) => {
          rect.x += w;
          if (i === sorted.length - 1 && rect.x + rect.w > end + 0.01) {
            const keep = rect.w * rect.h;
            rect.w = end - rect.x;
            if (rect.room.spaceType === "store") {
              rect.h = keep / rect.w;
              rect.y = k.y - rect.h;
            }
          }
        });
        put(vwc, pub.x0, k.y - h, w, h, 0);
      } else put(vwc, spine.x0 - w, -h, w, h, 0);
    }
  }
  for (const extra of visitors.slice(1)) {
    const w = Math.max(1.4, shortSide(extra));
    const h = Math.max(1.5, areaOf(extra) / w);
    put(extra, spine.x0 - w, -h, w, h, 0);
  }

  // ── The lobby, and in a storey house the stair tower behind it ───────
  // The lobby runs back as far as the rooms that open onto it.
  const needsLobby = placed.filter(
    (rect) =>
      rect.floor === 0 &&
      rect.y < -0.01 &&
      (rect.room.spaceType === "bedroom" ||
        rect.room === kitchen ||
        rect.room.spaceType === "office" ||
        (isWet(rect.room) && !rect.room.ensuite)) &&
      (Math.abs(rect.x + rect.w - spine.x0) < 0.02 ||
        Math.abs(rect.x - (spine.x0 + spine.w)) < 0.02),
  );
  let lobbyTop = needsLobby.length
    ? Math.min(...needsLobby.map((rect) => rect.y))
    : -2.4;
  // A storey house needs room in the lobby for the foot of the stair.
  if (stair) lobbyTop = Math.min(lobbyTop, -2.4);
  if (lobby) put(lobby, spine.x0, lobbyTop, spine.w, -lobbyTop, 0);
  let stairRect: Rect | undefined;
  if (stair) {
    stairRect = put(stair, spine.x0, lobbyTop - stairD, spine.w, stairD, 0);
  }

  // Garage: a wing on the outer side of the public strip, entered from the
  // house on its service side.
  if (garage) {
    const side = rightOut ? "right" : leftOut ? "left" : "right";
    const w = Math.max(3.0, shortSide(garage));
    const h = Math.max(5.0, areaOf(garage) / w);
    const y = kitchenRect ? kitchenRect.y : -h;
    if (side === "right") {
      const blocked = placed.some(
        (rect) =>
          rect.x >= rightEdge - 0.01 && rect.y < y + h && rect.y + rect.h > y,
      );
      put(garage, rightEdge + (blocked ? 1.5 : 0), y, w, h, 0);
    } else {
      put(garage, Math.min(...placed.map((rect) => rect.x)) - w, y, w, h, 0);
    }
  }
  for (const extra of otherExtras) {
    const w = Math.max(2.4, shortSide(extra));
    const h = depthAt(extra, w, 2.4);
    put(extra, Math.min(...placed.map((rect) => rect.x)) - w, -h, w, h, 0);
  }

  // ── Upper floor ───────────────────────────────────────────────────────
  if (storeys > 1 && stairRect) {
    voids.push({
      floor: 1,
      x: stairRect.x,
      y: stairRect.y,
      w: stairRect.w,
      h: stairRect.h,
      label: "Stair",
    });
    const ups = [...upperBeds].sort(
      (a, b) => Number(/master/i.test(b.name)) - Number(/master/i.test(a.name)),
    );
    const upperMaster = ups[0];
    const rest = ups.slice(1);
    // The master takes the public side, over the lounge, where the house is
    // widest; the others alternate so the two wings come out close in depth.
    const rightList: PlanRoom[] = upperMaster ? [upperMaster] : [];
    const leftList: PlanRoom[] = [];
    const useLeft = privateW >= 3.0 + upperEnsW;
    const depthOf = (list: PlanRoom[], col: { w: number }) =>
      list.reduce((t, bed) => t + depthAt(bed, col.w - upperEnsW, 2.7), 0);
    // An upper wing stands on the walls below it: the left wing takes no more
    // bedrooms than the ground wing beneath can carry.
    const groundSpan = (x0: number, x1: number) => {
      const under = placed.filter(
        (rect) =>
          rect.floor === 0 &&
          rect.room.spaceType !== "veranda" &&
          rect.room.spaceType !== "balcony" &&
          rect.x >= x0 - 0.02 &&
          rect.x + rect.w <= x1 + 0.02,
      );
      return under.length
        ? Math.max(...under.map((rect) => rect.y + rect.h)) -
            Math.min(...under.map((rect) => rect.y))
        : 0;
    };
    // Only rooms wide enough to carry the wing count: a WC beside the lobby
    // does not hold up a bedroom four times its width. The ground wing may be
    // brought forward a little to carry one more room (see below), so its own
    // depth plus that much.
    const leftGround = placed.filter(
      (rect) =>
        rect.floor === 0 &&
        rect.room.spaceType !== "veranda" &&
        rect.room.spaceType !== "balcony" &&
        rect.x >= left.x0 - 0.02 &&
        rect.x + rect.w <= left.x0 + left.w + 0.02 &&
        rect.w >= 0.75 * left.w,
    );
    const leftTop = leftGround.length
      ? Math.min(...leftGround.map((rect) => rect.y))
      : 0;
    const leftCapacity = leftGround.length
      ? Math.max(...leftGround.map((rect) => rect.y + rect.h)) - leftTop + 1.2
      : 0;
    void groundSpan;
    for (const bed of rest) {
      const next = depthOf([...leftList, bed], left);
      if (
        useLeft &&
        next <= leftCapacity &&
        depthOf(leftList, left) <= depthOf(rightList, pub)
      )
        leftList.push(bed);
      else rightList.push(bed);
    }
    // The upper floor is set out from the head of the stair forwards, over
    // the kitchen, dining and lounge on one side and the ground wing on the
    // other, so every upper wall stands on the house below and the landing is
    // only as long as the doors along it need.
    const start = lobbyTop;
    const groundFront = (x0: number, x1: number) => {
      const under = placed.filter(
        (rect) =>
          rect.floor === 0 &&
          rect.room.spaceType !== "veranda" &&
          rect.room.spaceType !== "balcony" &&
          Math.min(rect.x + rect.w, x1) - Math.max(rect.x, x0) >= 1.0,
      );
      return under.length
        ? Math.max(...under.map((rect) => rect.y + rect.h))
        : 0;
    };
    let rightFront = groundFront(pub.x0, rightEdge);

    // The walk-in and the shared toilets: on the left wing when it can carry
    // them, otherwise on the master's side, just behind the master so the
    // walk-in opens off it. Toilets on the landing side so they open off it.
    // The walk-in always stays with the master, on the master's side; only the
    // shared toilets may cross to the other wing.
    const core = [...upperGeneral];
    const coreDepthAt = (col: { w: number }) => {
      if (!core.length) return 0;
      const widths = stripWidths(core, col.w);
      return Math.max(...core.map((room, i) => depthAt(room, widths[i], 1.5)));
    };
    const coreLeft =
      core.length > 0 &&
      useLeft &&
      leftList.length > 0 &&
      depthOf(leftList, left) + coreDepthAt(left) <= leftCapacity;
    const placeCore = (
      col: { x0: number; w: number },
      y: number,
      rooms: PlanRoom[] = core,
    ) => {
      if (!rooms.length) return 0;
      const widths = stripWidths(rooms, col.w);
      const depth = Math.max(
        ...rooms.map((room, i) => depthAt(room, widths[i], 1.5)),
      );
      // Laid out from the landing outwards, whichever side the wing is on.
      const fromLanding = col === left;
      let x = fromLanding ? col.x0 + col.w : col.x0;
      rooms.forEach((room, i) => {
        if (fromLanding) x -= widths[i];
        put(room, x, y, widths[i], depth, 1);
        if (!fromLanding) x += widths[i];
      });
      return depth;
    };

    // Right wing, from the back: the other bedrooms, the core, then the
    // master at the front over the lounge.
    let ry = start;
    for (const bed of rightList.slice(1)) {
      const b = band(bed, pub.w, false);
      placeBand(b, pub, ry, "right", 1);
      ry += b.depth;
    }
    ry += placeCore(pub, ry, [
      ...(coreLeft ? [] : core),
      ...(upperWardrobe && upperMaster ? [upperWardrobe] : []),
    ]);
    if (upperMaster) {
      const b = band(upperMaster, pub.w, false);
      // Closing the front where the lounge below allows it, so the master
      // sits over the lounge and takes the lounge's bay.
      const y = Math.max(ry, Math.min(rightFront - b.depth, ry + 1.2));
      if (y > ry + 0.01) {
        // Any gap left is given to the master, not left as a void.
        b.depth += y - ry;
      }
      placeBand(b, pub, ry, "right", 1);
      ry += b.depth;
    }
    // The left wing starts over the back of the ground wing below it.
    let ly = leftGround.length ? Math.max(start, leftTop) : start;
    for (const bed of leftList) {
      const b = band(bed, left.w, false);
      placeBand(b, left, ly, "left", 1);
      ly += b.depth;
    }
    if (coreLeft) ly += placeCore(left, ly);

    // Every upper room stands on the floor below. Where an upper room
    // reaches further forward than the rooms beneath it, those rooms are
    // brought forward to carry it, by no more than a room can sensibly
    // grow, and whatever stood in front of them (the porch, the bay) steps
    // forward with them. Any deeper overhang is carried on columns over a
    // covered veranda, as a first-floor room over a terrace is built. Nothing
    // upstairs is left hanging over open ground.
    const frontUnder = (x0: number, x1: number, roomsOnly: boolean) => {
      const under = placed.filter(
        (rect) =>
          rect.floor === 0 &&
          rect.room.spaceType !== "balcony" &&
          (!roomsOnly || rect.room.spaceType !== "veranda") &&
          Math.min(rect.x + rect.w, x1) - Math.max(rect.x, x0) >= 1.0,
      );
      return under.length
        ? Math.max(...under.map((rect) => rect.y + rect.h))
        : 0;
    };
    /** How much of an upper room stands over floor below it. */
    const supportUnder = (up: Rect) => {
      const below = placed.filter(
        (rect) => rect.floor === 0 && rect.room.spaceType !== "balcony",
      );
      let supported = 0;
      for (const rect of below) {
        const ox =
          Math.min(up.x + up.w, rect.x + rect.w) - Math.max(up.x, rect.x);
        const oy =
          Math.min(up.y + up.h, rect.y + rect.h) - Math.max(up.y, rect.y);
        if (ox > 0 && oy > 0) supported += ox * oy;
      }
      return supported / Math.max(up.w * up.h, 0.01);
    };
    /** True when the room can move back by `shift` without landing on another. */
    const freeFor = (up: Rect, shift: number) => {
      if (up.y - shift < -0.001) return false;
      return !placed.some(
        (other) =>
          other !== up &&
          other.floor === 1 &&
          Math.min(other.x + other.w, up.x + up.w) - Math.max(other.x, up.x) >
            0.05 &&
          Math.min(other.y + other.h, up.y + up.h - shift) -
            Math.max(other.y, up.y - shift) >
            0.05,
      );
    };

    const uppers = () =>
      placed.filter(
        (rect) => rect.floor === 1 && rect.room.spaceType !== "balcony",
      );
    for (const up of uppers().sort((a, b) => b.y + b.h - (a.y + a.h))) {
      const oldFront = frontUnder(up.x, up.x + up.w, true);
      const delta = Math.min(1.2, up.y + up.h - oldFront);
      if (delta <= 0.15) continue;
      const carry = placed.filter(
        (rect) =>
          rect.floor === 0 &&
          rect.room.spaceType !== "veranda" &&
          rect.room.spaceType !== "balcony" &&
          Math.abs(rect.y + rect.h - oldFront) < 0.05 &&
          Math.min(rect.x + rect.w, up.x + up.w) - Math.max(rect.x, up.x) >=
            1.0,
      );
      if (!carry.length) continue;
      const x0 = Math.min(...carry.map((rect) => rect.x));
      const x1 = Math.max(...carry.map((rect) => rect.x + rect.w));
      for (const rect of placed) {
        if (rect.floor !== 0 || carry.includes(rect)) continue;
        const overlap =
          Math.min(rect.x + rect.w, x1) - Math.max(rect.x, x0) > 0.05;
        if (overlap && rect.y >= oldFront - 0.01) rect.y += delta;
      }
      for (const bay of bays) {
        if (
          bay.floor === 0 &&
          bay.side === "front" &&
          Math.abs(bay.y - oldFront) < 0.05 &&
          bay.x >= x0 - 0.02 &&
          bay.x + bay.w <= x1 + 0.02
        )
          bay.y += delta;
      }
      for (const rect of carry) rect.h += delta;
    }
    // A porch beside the lounge still reaches the lounge's front.
    {
      const porch = placed.find((rect) => rect.room === entry);
      const lounge = placed.find((rect) => rect.room === living);
      if (porch && lounge && ante) {
        porch.h = Math.max(
          porch.h,
          Math.min(2.7, lounge.y + lounge.h - porch.y),
        );
      }
    }
    {
      const hanging = uppers().filter(
        (up) => up.y + up.h - frontUnder(up.x, up.x + up.w, false) > 0.15,
      );
      if (hanging.length && living) {
        let x0 = Math.min(...hanging.map((rect) => rect.x));
        let x1 = Math.max(...hanging.map((rect) => rect.x + rect.w));
        const y0 = frontUnder(x0, x1, false);
        const y1 = Math.max(...hanging.map((rect) => rect.y + rect.h));
        // The porch keeps its place: the veranda stops at its side.
        for (const rect of placed) {
          if (rect.floor !== 0) continue;
          if (Math.min(rect.y + rect.h, y1) - Math.max(rect.y, y0) <= 0.05)
            continue;
          if (Math.min(rect.x + rect.w, x1) - Math.max(rect.x, x0) <= 0.05)
            continue;
          if (rect.x + rect.w / 2 > (x0 + x1) / 2) x1 = Math.min(x1, rect.x);
          else x0 = Math.max(x0, rect.x + rect.w);
        }
        // A covered veranda is a room, so it obeys the same floor the plan
        // document enforces. The guard here used to be 0.15 m of overhang,
        // which is how the 5 bedroom duplex and detached house ended up with a
        // 0.20 m and a 0.35 m veranda in every market: a sliver that cannot be
        // built, measured or stood in. Under the floor, the composer leaves the
        // strip empty rather than inventing a room in it.
        const verandaW = x1 - x0;
        const verandaH = y1 - y0;
        const roomSized =
          verandaW >= PRESET_MIN_SERVICE_ROOM_M &&
          verandaH >= PRESET_MIN_SERVICE_ROOM_M;
        const clear =
          roomSized &&
          !placed.some(
            (rect) =>
              rect.floor === 0 &&
              Math.min(rect.x + rect.w, x1) - Math.max(rect.x, x0) > 0.05 &&
              Math.min(rect.y + rect.h, y1) - Math.max(rect.y, y0) > 0.05,
          );
        if (clear) {
          // A bay does not open into a covered veranda.
          const keep = bays.filter(
            (bay) =>
              !(
                bay.floor === 0 &&
                bay.side === "front" &&
                bay.x < x1 &&
                bay.x + bay.w > x0 &&
                Math.abs(bay.y - y0) < 0.05
              ),
          );
          bays.length = 0;
          bays.push(...keep);
          const w = x1 - x0;
          const h = y1 - y0;
          const terrace: PlanRoom = {
            ...living,
            name: "Covered Veranda",
            spaceType: "veranda",
            lengthM: Math.max(w, h),
            widthM: Math.min(w, h),
            quantity: 1,
            areaM2: w * h,
            wallTileHeightMm: null,
            doors: 0,
            windows: 0,
            ensuite: false,
            wardrobe: false,
          };
          put(terrace, x0, y0, w, h, 0);
        }
      }
    }
    // An upper room that still reaches past the ground floor is drawn back
    // until it stands on it, so no bedroom is carried on thin air.
    for (const up of uppers()) {
      const under = frontUnder(up.x, up.x + up.w, false);
      const over = up.y + up.h - under;
      if (over <= 0.05 || up.y <= 0.05) continue;
      const shift = Math.min(over, up.y);
      if (shift <= 0.05) continue;
      if (freeFor(up, shift)) up.y -= shift;
    }

    // A notch in the ground floor, such as the strip beside a WC, leaves an
    // upper room standing partly on air. The room is drawn back over the floor
    // that does exist, as far as the support rule requires and the floor
    // allows, so nothing upstairs hangs over open ground.
    for (const up of uppers()) {
      let guard = 0;
      while (supportUnder(up) < 0.6 && guard < 20) {
        if (!freeFor(up, 0.1)) break;
        up.y -= 0.1;
        guard += 1;
      }
    }

    rightFront = groundFront(pub.x0, rightEdge);

    // The landing runs from the head of the stair as far as the last door
    // along it.
    const upperRooms = placed.filter((rect) => rect.floor === 1);
    const opensOff = upperRooms.filter(
      (rect) =>
        rect.room.spaceType === "bedroom" ||
        (isWet(rect.room) && !rect.room.ensuite) ||
        (rect.room.spaceType === "store" &&
          !upperRooms.some(
            (other) =>
              other.room.spaceType === "bedroom" &&
              /master/i.test(other.room.name),
          )),
    );
    const front = Math.min(
      Math.max(...upperRooms.map((rect) => rect.y + rect.h)),
      Math.max(start + 2.4, ...opensOff.map((rect) => rect.y + 1.2)),
    );
    if (landing) put(landing, spine.x0, start, spine.w, front - start, 1);
    // The balcony stands at the front of the landing, over the roof of the
    // lobby below, and is as wide as the landing so it never runs into a
    // bedroom.
    if (upperBalcony) {
      const w = spine.w;
      put(
        upperBalcony,
        spine.x0,
        front,
        w,
        Math.min(2.4, depthAt(upperBalcony, w, 1.2)),
        1,
      );
    }
    // The master's bay window, over the lounge bay, where the master reaches
    // the front of the house.
    const m = placed.find((rect) => rect.room === upperMaster);
    if (m && m.w >= 3.0 && Math.abs(m.y + m.h - rightFront) < 0.1) {
      const bw = Math.min(2.4, m.w - 1.2);
      bays.push({
        floor: 1,
        room: m.room.name,
        side: "front",
        x: m.x + (m.w - bw) / 2,
        y: m.y + m.h,
        w: bw,
        depth: 0.45,
      });
    }
  }

  // ── Storeys above the first stand on the floor below, room over room ──
  for (let floor = 2; floor < storeys; floor += 1) {
    const top = rooms.filter((room) => floorOf(room) === floor);
    if (top.length && !stackStorey(placed, voids, top, floor)) return null;
  }

  // ── Variant B is the mirror image, so the two plans in a tier differ ──
  if (options.variant === "B") {
    const maxX = Math.max(
      ...placed.map((rect) => rect.x + rect.w),
      ...bays.map((bay) =>
        bay.side === "right" ? bay.x + bay.depth : bay.x + bay.w,
      ),
    );
    for (const rect of placed) rect.x = maxX - rect.x - rect.w;
    for (const v of voids) v.x = maxX - v.x - v.w;
    for (const bay of bays) {
      if (bay.side === "left" || bay.side === "right") {
        bay.x = maxX - bay.x;
        bay.side = bay.side === "left" ? "right" : "left";
      } else bay.x = maxX - bay.x - bay.w;
    }
  }

  // The schedule lists rooms in the brief's order, master first, whatever
  // order they were set out in: the editor addresses rooms by position.
  const order = new Map(rooms.map((room, index) => [room, index]));
  placed.sort((a, b) => (order.get(a.room) ?? 0) - (order.get(b.room) ?? 0));
  return finish(placed, bays, voids, storeys);
}

/** Length of wall two rectangles on one floor share, in metres. */
function sharedWallM(
  a: { x: number; y: number; w: number; h: number },
  b: { x: number; y: number; w: number; h: number },
): number {
  const eps = 0.05;
  const overlap = (a0: number, a1: number, b0: number, b1: number) =>
    Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  if (Math.abs(a.x + a.w - b.x) < eps || Math.abs(b.x + b.w - a.x) < eps)
    return overlap(a.y, a.y + a.h, b.y, b.y + b.h);
  if (Math.abs(a.y + a.h - b.y) < eps || Math.abs(b.y + b.h - a.y) < eps)
    return overlap(a.x, a.x + a.w, b.x, b.x + b.w);
  return 0;
}

/**
 * Set out one storey above the first over the floor below it.
 *
 * Every room upstairs takes the place of a room below, so each wall stands on
 * a wall and nothing hangs over the garden: the landing over the landing, the
 * stair well over the stair well, each bedroom in a bedroom's place on the
 * landing, its ensuite in a place beside it, and anything else on the landing.
 * A place left over is roof, a setback, not a room. Returns false when the
 * floor below has no place for a room, so the caller can say so rather than
 * draw a room in mid-air.
 */
function stackStorey(
  placed: Rect[],
  voids: PlanVoid[],
  top: PlanRoom[],
  floor: number,
): boolean {
  const below = placed.filter((rect) => rect.floor === floor - 1);
  const landingBelow = below.find((rect) => rect.room.spaceType === "corridor");
  if (!landingBelow) return false;
  const slots = below.filter(
    (rect) =>
      rect !== landingBelow &&
      rect.room.spaceType !== "balcony" &&
      rect.room.spaceType !== "veranda",
  );
  const used = new Set<Rect>();
  const put = (room: PlanRoom, slot: Rect) => {
    used.add(slot);
    const rect = { room, x: slot.x, y: slot.y, w: slot.w, h: slot.h, floor };
    placed.push(rect);
    return rect;
  };
  const free = (test: (slot: Rect) => boolean) =>
    slots
      .filter((slot) => !used.has(slot) && test(slot))
      .sort((a, b) => b.w * b.h - a.w * a.h);
  const onLanding = (slot: Rect) => sharedWallM(slot, landingBelow) >= 0.75;

  for (const v of voids.filter((v) => v.floor === floor - 1))
    voids.push({ ...v, floor });

  const landing = top.find((room) => room.spaceType === "corridor");
  if (landing)
    placed.push({
      room: landing,
      x: landingBelow.x,
      y: landingBelow.y,
      w: landingBelow.w,
      h: landingBelow.h,
      floor,
    });

  const wet = top.filter(isWet);
  const done = new Set<PlanRoom>(landing ? [landing] : []);
  const beds = top
    .filter((room) => room.spaceType === "bedroom")
    .sort((a, b) => areaOf(b) - areaOf(a));
  const bedRects = new Map<PlanRoom, Rect>();
  for (const bed of beds) {
    const slot =
      free((s) => onLanding(s) && s.room.spaceType === "bedroom")[0] ??
      free((s) => onLanding(s) && s.w * s.h >= 7)[0];
    if (!slot) return false;
    bedRects.set(bed, put(bed, slot));
    done.add(bed);
  }
  for (const bed of beds) {
    const ensuite = ensuiteFor(bed, wet);
    if (!ensuite || done.has(ensuite)) continue;
    const host = bedRects.get(bed) as Rect;
    const beside = (s: Rect) => sharedWallM(s, host) >= 0.75;
    const slot = free((s) => beside(s) && isWet(s.room))[0] ?? free(beside)[0];
    if (!slot) return false;
    put(ensuite, slot);
    done.add(ensuite);
  }
  for (const room of top) {
    if (done.has(room)) continue;
    const slot =
      free((s) => onLanding(s) && isWet(s.room) === isWet(room)).sort(
        (a, b) => a.w * a.h - b.w * b.h,
      )[0] ?? free(onLanding)[0];
    if (!slot) return false;
    put(room, slot);
    done.add(room);
  }
  return true;
}

/**
 * Shift the house to the origin, round to the 50 mm a drawing is set out in,
 * and measure it.
 */
export function finish(
  placed: Rect[],
  bays: PlanBay[],
  voids: PlanVoid[],
  storeys: number,
): PlanGeometry {
  const bayExtent = (bay: PlanBay) => {
    switch (bay.side) {
      case "front":
        return {
          x0: bay.x,
          x1: bay.x + bay.w,
          y0: bay.y,
          y1: bay.y + bay.depth,
        };
      case "rear":
        return {
          x0: bay.x,
          x1: bay.x + bay.w,
          y0: bay.y - bay.depth,
          y1: bay.y,
        };
      case "right":
        return {
          x0: bay.x,
          x1: bay.x + bay.depth,
          y0: bay.y,
          y1: bay.y + bay.w,
        };
      default:
        return {
          x0: bay.x - bay.depth,
          x1: bay.x,
          y0: bay.y,
          y1: bay.y + bay.w,
        };
    }
  };
  const minX = Math.min(
    ...placed.map((rect) => rect.x),
    ...bays.map((bay) => bayExtent(bay).x0),
  );
  const minY = Math.min(
    ...placed.map((rect) => rect.y),
    ...bays.map((bay) => bayExtent(bay).y0),
  );
  const out: PlacedRoom[] = placed.map((rect) => {
    const x = r05(rect.x - minX);
    const y = r05(rect.y - minY);
    const w = r05(rect.x + rect.w - minX) - x;
    const h = r05(rect.y + rect.h - minY) - y;
    return {
      room: {
        ...rect.room,
        quantity: 1,
        floor: rect.floor,
        lengthM: r05(h),
        widthM: r05(w),
        areaM2: Math.round(w * h * 100) / 100,
      },
      x,
      y,
      w: r05(w),
      h: r05(h),
      floor: rect.floor,
    };
  });
  const outBays = bays.map((bay) => ({
    ...bay,
    x: r05(bay.x - minX),
    y: r05(bay.y - minY),
    w: r05(bay.w),
  }));
  const outVoids = voids.map((v) => ({
    ...v,
    x: r05(v.x - minX),
    y: r05(v.y - minY),
    w: r05(v.w),
    h: r05(v.h),
  }));
  const width = Math.max(
    ...out.map((room) => room.x + room.w),
    ...outBays.map((bay) => bayExtent(bay).x1),
  );
  const depth = Math.max(
    ...out.map((room) => room.y + room.h),
    ...outBays.map((bay) => bayExtent(bay).y1),
  );
  const walls = measureWalls(out);
  return {
    placed: out,
    lengthM: Math.round(width * 100) / 100,
    widthM: Math.round(depth * 100) / 100,
    internalWallM: walls.internalM,
    externalWallM: walls.externalM,
    bays: outBays,
    voids: outVoids,
    storeys,
  };
}

/**
 * A building of shops or offices below and a home above, the mixed-use block
 * of every high street. Three bays run front to back: the commercial rooms in
 * the two outer bays downstairs with the street in front of them, and between
 * them the flat's own street door, a lobby and the stair, so nobody climbs to
 * the flat through a shop. Upstairs the landing stands over that lobby and
 * every room of the flat opens off it: the bedrooms in one bay, the living
 * room, kitchen and bathroom in the other, each wall over a wall below.
 *
 * Returns null when the brief has no living room or no rooms for one floor.
 */
export function layOutStacked(
  brief: PlanRoom[],
  variant: "A" | "B",
): PlanGeometry | null {
  const rooms = brief.flatMap((room) =>
    Array.from({ length: Math.max(1, room.quantity) }, (_, index) => ({
      ...room,
      quantity: 1,
      name:
        room.quantity > 1 && !/\d/.test(room.name)
          ? `${room.name} ${index + 1}`
          : room.name,
    })),
  );
  const HOME = new Set([
    "living_room",
    "parlour",
    "bedroom",
    "kitchen",
    "dining",
    "balcony",
  ]);
  const ofHome = (room: PlanRoom) =>
    /\b(flat|apartment|home)\b/i.test(room.name);
  const isHall = (room: PlanRoom) =>
    room.spaceType === "corridor" || /lobby|entrance|hall/i.test(room.name);
  const stair = rooms.find((room) => room.spaceType === "staircase");
  // The flat's hall is the landing upstairs; the street door's hall is the
  // lobby below.
  const flatHall = rooms.find((room) => isHall(room) && ofHome(room));
  const streetHall = rooms.find(
    (room) => isHall(room) && !ofHome(room) && room !== stair,
  );
  const wet = rooms.filter(isWet);
  const flatWet = wet.filter(ofHome);
  // Without a bathroom named for the flat, the wet rooms are shared out, the
  // flat taking the first.
  const upperWet = flatWet.length
    ? flatWet
    : wet.slice(0, Math.max(1, Math.ceil(wet.length / 2)));
  const upper = rooms.filter(
    (room) =>
      room !== flatHall &&
      (upperWet.includes(room) ||
        (!isWet(room) &&
          !isHall(room) &&
          (HOME.has(room.spaceType) || ofHome(room)))),
  );
  const ground = rooms.filter(
    (room) =>
      room !== stair &&
      room !== flatHall &&
      room !== streetHall &&
      !upper.includes(room),
  );
  if (
    !upper.some(
      (room) =>
        room.spaceType === "living_room" || room.spaceType === "parlour",
    )
  )
    return null;
  if (!ground.length || !upper.length) return null;

  const template = rooms[0];
  const corridor = (name: string): PlanRoom => ({
    ...template,
    name,
    spaceType: "corridor",
    lengthM: 3.0,
    widthM: 1.6,
    areaM2: 4.8,
    quantity: 1,
    doors: 1,
    windows: 0,
    wallTileHeightMm: null,
    ensuite: false,
    wardrobe: false,
  });
  const stairRoom: PlanRoom = stair ?? {
    ...corridor("Staircase"),
    spaceType: "staircase",
    doors: 0,
  };
  // The street door's hall is circulation whatever the brief filed it under,
  // so the stair rises from it and the shops' back doors open onto it.
  const lobby = streetHall
    ? { ...streetHall, spaceType: "corridor" as const }
    : corridor("Entrance Lobby");
  const landing = flatHall ?? { ...corridor("Landing"), doors: 0 };

  // Bays: bedrooms on one side upstairs, the day rooms on the other; below,
  // the shops split between the two, the other rooms behind them.
  const upLeft = upper.filter((room) => room.spaceType === "bedroom");
  // The bathroom stands at the head of the landing, over the lobby, where
  // a full-width strip of the bay would make it a corridor.
  const headBath = upper.find(isWet);
  const upRight = upper.filter(
    (room) => !upLeft.includes(room) && room !== headBath,
  );
  const shops = ground.filter(
    (room) => room.spaceType === "other" || /shop|retail/i.test(room.name),
  );
  const back = ground.filter((room) => !shops.includes(room));
  const gLeft: PlanRoom[] = [];
  const gRight: PlanRoom[] = [];
  const area = (list: PlanRoom[]) =>
    list.reduce((t, room) => t + areaOf(room), 0);
  shops.forEach((shop, index) => (index % 2 ? gRight : gLeft).push(shop));
  for (const room of [...back].sort((a, b) => areaOf(b) - areaOf(a)))
    (area(gLeft) <= area(gRight) ? gLeft : gRight).push(room);
  // A bay with nothing in it upstairs takes a day room, so both bays carry
  // the floor and the landing serves both sides.
  if (!upLeft.length && upRight.length > 1) upLeft.push(upRight.pop()!);

  const stairW = Math.max(1.6, shortSide(stairRoom));
  const stairD = Math.max(3.0, longSide(stairRoom));
  const midW = stairW;
  const areaL = Math.max(area(upLeft), area(gLeft));
  const areaR = Math.max(area(upRight), area(gRight));
  const D = Math.max(stairD + 3.0, Math.sqrt((areaL + areaR) / 1.4));
  const leftW = Math.max(3.0, areaL / D);
  const rightW = Math.max(3.0, areaR / D);

  const placed: Rect[] = [];
  // A bay of rooms front to back, each the full width of the bay. The rear
  // room reaches past the stair so it opens onto the lobby or the landing.
  const column = (
    list: PlanRoom[],
    x: number,
    w: number,
    floor: number,
    rearFirst: PlanRoom[],
  ) => {
    // The largest room takes the back, so it reaches past the stair well
    // without being stretched to do so.
    const rear =
      list.filter((room) => rearFirst.includes(room))[0] ??
      [...list].sort((a, b) => areaOf(b) - areaOf(a))[0];
    const ordered = rear ? [rear, ...list.filter((room) => room !== rear)] : [];
    if (!ordered.length) return;
    const total = area(ordered);
    const heights = ordered.map((room) => (D * areaOf(room)) / total);
    if (heights.length > 1 && heights[0] < stairD + 1.0) {
      const rest = D - (stairD + 1.0);
      const restTotal = heights.slice(1).reduce((t, h) => t + h, 0);
      heights[0] = stairD + 1.0;
      for (let i = 1; i < heights.length; i += 1)
        heights[i] = (heights[i] * rest) / restTotal;
    }
    // No room is drawn shallower than a room can be used.
    for (let i = 1; i < heights.length; i += 1) {
      const short = Math.max(0, 1.8 - heights[i]);
      heights[i] += short;
      heights[0] -= short;
    }
    let y = 0;
    ordered.forEach((room, index) => {
      placed.push({ room, x, y, w, h: heights[index], floor });
      y += heights[index];
    });
  };
  const mid = leftW;
  const right = leftW + midW;
  // Ground floor: the back rooms behind the shops.
  column(gLeft, 0, leftW, 0, back);
  column(gRight, right, rightW, 0, back);
  placed.push({ room: stairRoom, x: mid, y: 0, w: midW, h: stairD, floor: 0 });
  placed.push({
    room: lobby,
    x: mid,
    y: stairD,
    w: midW,
    h: D - stairD,
    floor: 0,
  });
  // First floor: the bathroom and kitchen at the back, the living room at the
  // front over the street.
  column(upLeft, 0, leftW, 1, []);
  column(upRight, right, rightW, 1, []);
  const bathD = headBath ? Math.max(1.5, areaOf(headBath) / midW) : 0;
  const withBath = headBath && D - stairD - bathD >= 1.5;
  placed.push({
    room: landing,
    x: mid,
    y: stairD,
    w: midW,
    h: D - stairD - (withBath ? bathD : 0),
    floor: 1,
  });
  if (headBath) {
    if (withBath)
      placed.push({
        room: headBath,
        x: mid,
        y: D - bathD,
        w: midW,
        h: bathD,
        floor: 1,
      });
    else return null;
  }
  const voids: PlanVoid[] = [
    { floor: 1, x: mid, y: 0, w: midW, h: stairD, label: "Stair" },
  ];

  if (variant === "B") {
    const maxX = right + rightW;
    for (const rect of placed) rect.x = maxX - rect.x - rect.w;
    for (const v of voids) v.x = maxX - v.x - v.w;
  }
  return finish(placed, [], voids, 2);
}

/**
 * A double-loaded corridor for a building of many bedrooms that is not a
 * house: a hostel, a guest house, a hotel floor. Every room opens onto the
 * corridor, with the bedrooms in the middle, the shared wet rooms beside them
 * and the kitchen and stores at the far end, so no bunk room is reached
 * through another. The two sides run to different lengths, so the ends step.
 * Variant B uses a deeper room, a shorter building.
 */
export function layOutCorridor(
  brief: PlanRoom[],
  variant: "A" | "B",
): PlanGeometry | null {
  // A brief row with a count is that many rooms on the drawing, numbered.
  const input = brief.flatMap((room) =>
    room.quantity > 1
      ? Array.from({ length: room.quantity }, (_, i) => ({
          ...room,
          name: `${room.name} ${i + 1}`,
          quantity: 1,
          areaM2: room.lengthM * room.widthM,
        }))
      : [room],
  );
  const corridor = input.find((room) => room.spaceType === "corridor");
  const bedrooms = input.filter((room) => room.spaceType === "bedroom");
  if (!corridor || bedrooms.length < 4) return null;
  const rooms = input.filter((room) => room !== corridor);
  const depth = variant === "A" ? 3.6 : 4.2;
  const rank = (room: PlanRoom) =>
    room.spaceType === "kitchen" || room.spaceType === "store"
      ? 0
      : isWet(room)
        ? 1
        : room.spaceType === "bedroom"
          ? 2
          : 3;
  const widthOf = (room: PlanRoom) =>
    Math.max(isWet(room) ? 1.5 : 2.4, areaOf(room) / depth);
  // Largest first onto the shorter side keeps the two sides close in length.
  const sides: [PlanRoom[], PlanRoom[]] = [[], []];
  const lengths = [0, 0];
  for (const room of [...rooms].sort((a, b) => areaOf(b) - areaOf(a))) {
    const side = lengths[0] <= lengths[1] ? 0 : 1;
    sides[side].push(room);
    lengths[side] += widthOf(room);
  }
  const cw = Math.max(1.5, shortSide(corridor) > 3 ? 1.8 : shortSide(corridor));
  const placed: Rect[] = [];
  sides.forEach((list, side) => {
    let y = 0;
    for (const room of [...list].sort((a, b) => rank(a) - rank(b))) {
      const w = widthOf(room);
      placed.push({
        room,
        x: side === 0 ? 0 : depth + cw,
        y,
        w: depth,
        h: w,
        floor: 0,
      });
      y += w;
    }
  });
  const length = Math.max(...lengths);
  placed.push({ room: corridor, x: depth, y: 0, w: cw, h: length, floor: 0 });
  return finish(splitOversize(placed), [], [], 1);
}
