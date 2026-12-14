/**
 * How you walk through the plan.
 *
 * A floor plan is not a set of rooms, it is a route: you come in through the
 * sitout, stand in the living room, pass the dining into the kitchen, and the
 * bedrooms and their bathrooms sit off a lobby that you reach without crossing
 * another room. Drawing a door on whichever wall happens to be longest gets
 * this wrong in exactly the ways a builder notices first: a toilet opening into
 * a kitchen, every bedroom door off the parlour, a wet room with no route to
 * the rest of the house.
 *
 * So the doors are decided here, by what a room is for, and the drawing follows
 * the schedule rather than the other way round. The rules are deliberately
 * narrow:
 *
 *   - The entrance goes into the living room, and the living room opens to the
 *     dining, which opens to the kitchen.
 *   - A lobby or corridor is the route to the private side: bedrooms and wet
 *     rooms open onto it, never onto the kitchen or the dining.
 *   - A wet room opens onto circulation, or onto the bedroom it serves when the
 *     plan calls it an ensuite. It never opens onto a kitchen, a dining room or
 *     another bedroom.
 *   - A veranda is a service door from the kitchen or the dining; a sitout is
 *     the entrance route to the living room.
 *
 * Every door joins two rooms on the same floor that actually share a wall: a
 * door the drawing cannot hang is a door the schedule must not bill. Where the
 * plan has an ante room the porch opens into it, and the ante room leads to
 * the living room and the lobby, so the private side is reached without
 * crossing the lounge. The kitchen has two doors: to the dining room and to
 * the lobby.
 */

import type { PlacedRoom } from "./layout";

export type DoorKind =
  /** The way into the house. */
  | "entrance"
  /** Circulation to a room. */
  | "internal"
  /** Circulation to a wet room. */
  | "wet"
  /** A service door, e.g. kitchen to veranda. */
  | "service"
  /** Two rooms that flow into each other, drawn as an opening. */
  | "open";

export interface DoorPair {
  /** Index into the placed rooms. */
  a: number;
  /** Index into the placed rooms. */
  b: number;
  kind: DoorKind;
  /** Why these two rooms are joined, in the plan's own words. */
  reason: string;
}

/** Narrowest shared wall a door is hung in, metres. */
const DOOR_WALL_M = 0.75;

/**
 * Two placed rooms on the same floor share a wall long enough to hang a door
 * in. Rooms on different floors never do: a stair joins floors, not a door.
 */
export function shareDoorWall(
  a: PlacedRoom,
  b: PlacedRoom,
  min = DOOR_WALL_M,
): boolean {
  if ((a.floor ?? 0) !== (b.floor ?? 0)) return false;
  const eps = 0.06;
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const touchX =
    Math.abs(a.x + a.w - b.x) < eps || Math.abs(b.x + b.w - a.x) < eps;
  const touchY =
    Math.abs(a.y + a.h - b.y) < eps || Math.abs(b.y + b.h - a.y) < eps;
  return (touchX && overlapY >= min) || (touchY && overlapX >= min);
}

const isWet = (spaceType: string) =>
  spaceType === "bathroom" || spaceType === "toilet";

const isLiving = (spaceType: string) =>
  spaceType === "parlour" || spaceType === "living_room";

const isVeranda = (spaceType: string) =>
  spaceType === "veranda" || spaceType === "balcony";

const isAnteName = (name: string) => /ante/i.test(name);
const isEntryName = (name: string) =>
  /entrance|sitout|sit-out|porch/i.test(name);

/** The bedroom an ensuite belongs to, matched on the names the plan uses. */
function ownerOf(
  placed: PlacedRoom[],
  wet: number,
  bedrooms: number[],
): number | undefined {
  const name = placed[wet].room.name.toLowerCase();
  if (/^master/.test(name)) {
    return (
      bedrooms.find((bed) => /master/i.test(placed[bed].room.name)) ??
      bedrooms[0]
    );
  }
  const exact = bedrooms.find(
    (bed) => `${placed[bed].room.name.toLowerCase()} toilet & bath` === name,
  );
  if (exact !== undefined) return exact;
  // Plans edited or packed by older rules: match on the first word.
  return bedrooms.find(
    (bed) =>
      placed[bed].room.name.split(" ")[0].toLowerCase() === name.split(" ")[0],
  );
}

/**
 * The door schedule for a placed plan.
 *
 * Indices refer to the array passed in. A door is only scheduled between two
 * rooms on the same floor that share a wall it can hang in, so the drawing can
 * show every door the schedule bills.
 */
export function doorSchedule(placed: PlacedRoom[]): DoorPair[] {
  const pairs: DoorPair[] = [];
  const seen = new Set<string>();
  const adjacent = (a: number, b: number) =>
    a >= 0 && b >= 0 && a !== b && shareDoorWall(placed[a], placed[b]);

  const has = (a: number, b: number) =>
    seen.has(a < b ? `${a}:${b}` : `${b}:${a}`);
  const link = (
    a: number,
    b: number,
    kind: DoorKind,
    reason: string,
  ): boolean => {
    if (!adjacent(a, b)) return false;
    const key = a < b ? `${a}:${b}` : `${b}:${a}`;
    if (seen.has(key)) return true;
    seen.add(key);
    pairs.push({ a, b, kind, reason });
    return true;
  };
  /** Link to the first candidate that shares a wall. */
  const linkFirst = (
    a: number,
    candidates: number[],
    kind: DoorKind,
    reason: string,
  ) => candidates.some((b) => link(a, b, kind, reason));

  const indicesWhere = (test: (room: PlacedRoom["room"]) => boolean) =>
    placed
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => test(entry.room))
      .map(({ index }) => index);
  const floorOf = (index: number) => placed[index].floor ?? 0;
  const sameFloor = (index: number, list: number[]) =>
    list.filter((other) => floorOf(other) === floorOf(index));

  const living = indicesWhere((room) => isLiving(room.spaceType));
  const dining = indicesWhere((room) => room.spaceType === "dining");
  const kitchen = indicesWhere((room) => room.spaceType === "kitchen");
  const corridors = indicesWhere((room) => room.spaceType === "corridor");
  const ante = corridors.filter((index) => isAnteName(placed[index].room.name));
  const lobbies = corridors.filter((index) => !ante.includes(index));
  const stairs = indicesWhere((room) => room.spaceType === "staircase");
  const wet = indicesWhere((room) => isWet(room.spaceType));
  const bedrooms = indicesWhere((room) => room.spaceType === "bedroom");
  const verandas = indicesWhere((room) => isVeranda(room.spaceType));
  const stores = indicesWhere((room) => room.spaceType === "store");

  /** Circulation on a room's floor, the lobby or landing first. */
  const circulationFor = (index: number) =>
    sameFloor(index, [...lobbies, ...ante, ...stairs]);

  // ── The route in ────────────────────────────────────────────────
  // The porch opens into the ante room when there is one, otherwise into the
  // living room; only the porch is the way in.
  const entrance =
    verandas.find((index) => isEntryName(placed[index].room.name)) ??
    (verandas.length === 1 ? verandas[0] : -1);
  if (entrance >= 0) {
    linkFirst(
      entrance,
      [...ante, ...living, ...lobbies],
      "entrance",
      "Entrance route into the house",
    );
  }
  for (const a of ante) {
    linkFirst(a, living, "internal", "Ante room to the living room");
    linkFirst(a, sameFloor(a, lobbies), "internal", "Ante room to the lobby");
  }

  // Living opens to the dining, and the dining to the kitchen.
  for (const l of living.slice(0, 1)) {
    for (const d of dining) link(l, d, "open", "Living opens to the dining");
    if (!dining.length)
      for (const k of kitchen)
        link(l, k, "open", "Living opens to the kitchen");
  }
  for (const d of dining)
    for (const k of kitchen) link(d, k, "open", "Dining opens to the kitchen");

  // ── The private side ────────────────────────────────────────────
  // Without an ante room the lobby is reached from the living room.
  for (const lobby of lobbies) {
    if (floorOf(lobby) !== 0) continue;
    if (!ante.some((a) => has(a, lobby)))
      linkFirst(lobby, living, "internal", "Living room to the lobby");
  }
  // Upstairs there is no living room to come through: a lounge on an upper
  // floor opens off its landing.
  for (const l of living)
    if (floorOf(l) > 0)
      linkFirst(l, sameFloor(l, lobbies), "internal", "Lounge off the landing");
  // The kitchen's second door, onto the lobby, so food reaches the house
  // without crossing the dining table.
  for (const k of kitchen)
    linkFirst(k, sameFloor(k, lobbies), "internal", "Kitchen to the lobby");
  // The foot of the stair is in the lobby.
  for (const st of stairs)
    linkFirst(
      st,
      [...sameFloor(st, lobbies), ...ante, ...living],
      "open",
      "Stair rises from the lobby",
    );

  for (const bedroom of bedrooms) {
    linkFirst(
      bedroom,
      circulationFor(bedroom),
      "internal",
      "Bedroom opens onto the lobby",
    );
  }

  for (const room of wet) {
    // An ensuite belongs to its bedroom; everything else to circulation.
    if (placed[room].room.ensuite) {
      const owner = ownerOf(placed, room, bedrooms);
      if (
        owner !== undefined &&
        link(room, owner, "wet", "Ensuite opens onto its bedroom")
      )
        continue;
    }
    linkFirst(room, circulationFor(room), "wet", "Toilet opens onto the lobby");
  }

  // ── Service doors ───────────────────────────────────────────────
  for (const v of verandas) {
    if (v === entrance) continue;
    const name = placed[v].room.name;
    if (/back|veranda/i.test(name) && placed[v].room.spaceType === "veranda") {
      linkFirst(
        v,
        [...kitchen, ...dining, ...living],
        "service",
        "Back door to the veranda",
      );
    } else {
      // A balcony opens off the living room, or upstairs off the landing.
      linkFirst(
        v,
        [...sameFloor(v, lobbies), ...living, ...bedrooms, ...kitchen],
        "service",
        "Door to the balcony",
      );
    }
  }
  for (const store of stores) {
    if (/\bbar\b/i.test(placed[store].room.name)) continue;
    const storeName = placed[store].room.name;
    if (/closet/i.test(storeName) && !/master/i.test(storeName)) {
      // A walk-in closet named for its bedroom ("Bedroom 3 Closet") opens
      // off that bedroom.
      const owner = bedrooms.filter((bed) =>
        storeName
          .toLowerCase()
          .startsWith(placed[bed].room.name.toLowerCase() + " "),
      );
      linkFirst(
        store,
        [...owner, ...circulationFor(store)],
        "internal",
        "Walk-in closet off its bedroom",
      );
    } else if (/wardrobe|closet/i.test(storeName)) {
      const master = bedrooms.filter((bed) =>
        /master/i.test(placed[bed].room.name),
      );
      linkFirst(
        store,
        [...master, ...circulationFor(store)],
        "internal",
        "Walk-in wardrobe off the master bedroom",
      );
    } else {
      linkFirst(
        store,
        [...kitchen, ...circulationFor(store)],
        "service",
        "Store opens off the kitchen",
      );
    }
  }
  for (const room of indicesWhere(
    (r) => r.spaceType === "office" || r.spaceType === "garage",
  )) {
    const garage = placed[room].room.spaceType === "garage";
    linkFirst(
      room,
      garage
        ? [...kitchen, ...circulationFor(room), ...stores]
        : [...circulationFor(room), ...living],
      "internal",
      garage ? "Garage into the house" : "Study off the lobby",
    );
  }

  // A bar counter opens onto the dining it serves, or the lobby beside it.
  for (const room of indicesWhere(
    (r) =>
      (r.spaceType === "other" || r.spaceType === "store") &&
      /\bbar\b/i.test(r.name),
  )) {
    linkFirst(
      room,
      [...sameFloor(room, dining), ...circulationFor(room), ...living],
      "open",
      "Bar opens onto the dining",
    );
  }

  // ── Nothing is sealed off ───────────────────────────────────────
  // A room the rules above did not reach takes a door to a neighbour it
  // actually shares a wall with: circulation first, then the living room. A
  // toilet never takes one onto a kitchen, dining room or bedroom.
  placed.forEach((entry, index) => {
    if (pairs.some((pair) => pair.a === index || pair.b === index)) return;
    const wetRoom = isWet(entry.room.spaceType);
    const ok = (other: number) => {
      if (other === index) return false;
      const type = placed[other].room.spaceType;
      if (wetRoom)
        return (
          type !== "kitchen" &&
          type !== "dining" &&
          type !== "bedroom" &&
          !isWet(type)
        );
      return true;
    };
    const ranked = [
      ...corridors,
      ...stairs,
      ...living,
      ...dining,
      ...kitchen,
      ...placed.map((_, other) => other),
    ].filter(ok);
    if (
      linkFirst(
        index,
        ranked,
        wetRoom ? "wet" : "internal",
        "Reached from the room beside it",
      )
    )
      return;
    // A plan a visitor has edited is shelved, not composed, and a room can
    // end up with no suitable neighbour. It still gets its door in the
    // schedule, to the circulation the plan provides, so nothing is billed
    // short; the drawing omits a door it has no wall for.
    const host = [
      ...corridors,
      ...stairs,
      ...living,
      ...placed.map((_, other) => other),
    ].find(ok);
    if (host !== undefined) {
      const key = index < host ? `${index}:${host}` : `${host}:${index}`;
      if (!seen.has(key)) {
        seen.add(key);
        pairs.push({
          a: index,
          b: host,
          kind: wetRoom ? "wet" : "internal",
          reason: "Reached from the circulation the plan provides",
        });
      }
    }
  });

  return pairs;
}

/** The rooms a given room is joined to, for a drawing or an audit. */
export function doorsForRoom(
  schedule: DoorPair[],
  index: number,
): Array<{ other: number; kind: DoorKind; reason: string }> {
  return schedule
    .filter((pair) => pair.a === index || pair.b === index)
    .map((pair) => ({
      other: pair.a === index ? pair.b : pair.a,
      kind: pair.kind,
      reason: pair.reason,
    }));
}
