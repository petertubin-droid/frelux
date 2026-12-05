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
 * Every room still gets at least one door. When a plan has no lobby at all the
 * fallback is the living room, which is the honest reading of that plan: the
 * rooms really are reached through it, and the drawing should say so.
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

const isWet = (spaceType: string) =>
  spaceType === "bathroom" || spaceType === "toilet";

const isCirculation = (spaceType: string) =>
  spaceType === "corridor" || spaceType === "staircase";

const isLiving = (spaceType: string) =>
  spaceType === "parlour" || spaceType === "living_room";

const isVeranda = (spaceType: string) =>
  spaceType === "veranda" || spaceType === "balcony";

const isKitchen = (spaceType: string) => spaceType === "kitchen";

const isDining = (spaceType: string) => spaceType === "dining";

/**
 * The door schedule for a placed plan.
 *
 * Indices refer to the array passed in, so the drawing can pair each door with
 * the wall the two rooms actually share.
 */
export function doorSchedule(placed: PlacedRoom[]): DoorPair[] {
  const pairs: DoorPair[] = [];
  const seen = new Set<string>();

  const link = (
    a: number,
    b: number,
    kind: DoorKind,
    reason: string,
  ): void => {
    if (a === b || a < 0 || b < 0) return;
    const key = a < b ? `${a}:${b}` : `${b}:${a}`;
    if (seen.has(key)) return;
    seen.add(key);
    pairs.push({ a, b, kind, reason });
  };

  const indicesWhere = (test: (room: PlacedRoom["room"]) => boolean) =>
    placed
      .map((entry, index) => ({ entry, index }))
      .filter(({ entry }) => test(entry.room))
      .map(({ index }) => index);

  const living = indicesWhere((room) => isLiving(room.spaceType));
  const dining = indicesWhere((room) => isDining(room.spaceType));
  const kitchen = indicesWhere((room) => isKitchen(room.spaceType));
  const circulation = indicesWhere((room) => isCirculation(room.spaceType));
  const wet = indicesWhere((room) => isWet(room.spaceType));
  const bedrooms = indicesWhere((room) => room.spaceType === "bedroom");
  const verandas = indicesWhere((room) => isVeranda(room.spaceType));

  // A single lobby serves the whole private side; the first is the main route.
  // A corridor is the lobby when the plan has one; a stair is the spine only in
  // a plan that has no corridor.
  const lobby =
    circulation.find((index) => placed[index].room.spaceType === "corridor") ??
    circulation[0] ??
    -1;

  // ── The route in ────────────────────────────────────────────────
  // Sitout to living, and the living room's own front door when there is no
  // sitout to hold it.
  // Only the sitout is the way in. A rear veranda is a service door, and
  // giving it an entrance into the living room would draw two front doors.
  const entranceVeranda =
    verandas.find((index) =>
      /entrance|sitout|sit-out|porch/i.test(placed[index].room.name),
    ) ?? (verandas.length === 1 ? verandas[0] : -1);
  if (entranceVeranda >= 0) {
    if (living.length > 0) {
      link(
        entranceVeranda,
        living[0],
        "entrance",
        "Entrance route into the living room",
      );
    } else if (lobby >= 0) {
      link(
        entranceVeranda,
        lobby,
        "entrance",
        "Entrance route into the lobby",
      );
    }
  }

  // Living opens to the dining, and the dining to the kitchen.
  if (living.length > 0) {
    for (const d of dining) link(living[0], d, "open", "Living opens to the dining");
    if (dining.length === 0) {
      for (const k of kitchen) {
        link(living[0], k, "open", "Living opens to the kitchen");
      }
    }
  }
  for (const d of dining) {
    for (const k of kitchen) link(d, k, "open", "Dining opens to the kitchen");
  }

  // ── The private side ────────────────────────────────────────────
  // The lobby is reached from the living room, never through the kitchen.
  if (lobby >= 0 && living.length > 0) {
    link(living[0], lobby, "internal", "Living room to the lobby");
  }

  for (const bedroom of bedrooms) {
    if (lobby >= 0) {
      link(bedroom, lobby, "internal", "Bedroom opens onto the lobby");
    } else if (living.length > 0) {
      link(bedroom, living[0], "internal", "Bedroom opens onto the living room");
    }
  }

  for (const room of wet) {
    // An ensuite belongs to its bedroom; everything else belongs to the lobby.
    const ensuiteOf = placed[room].room.ensuite
      ? bedrooms.find(
          (bedroom) =>
            placed[bedroom].room.name.split(" ")[0] ===
            placed[room].room.name.split(" ")[0],
        )
      : undefined;
    if (ensuiteOf !== undefined) {
      link(room, ensuiteOf, "wet", "Ensuite opens onto its bedroom");
    } else if (lobby >= 0) {
      link(room, lobby, "wet", "Bathroom opens onto the lobby");
    } else if (living.length > 0) {
      link(room, living[0], "wet", "Bathroom opens onto the living room");
    } else if (bedrooms.length > 0) {
      link(room, bedrooms[0], "wet", "Bathroom opens onto the bedroom it serves");
    }
  }

  // ── Service doors ───────────────────────────────────────────────
  // A veranda that is not the entrance is the kitchen's back door.
  for (const v of verandas) {
    const alreadyEntrance = pairs.some(
      (pair) => (pair.a === v || pair.b === v) && pair.kind === "entrance",
    );
    if (alreadyEntrance) continue;
    const host = kitchen[0] ?? dining[0] ?? lobby;
    if (host >= 0) link(v, host, "service", "Service door to the veranda");
  }

  // A store is reached from the kitchen, which is where it always sits.
  for (const store of indicesWhere((room) => room.spaceType === "store")) {
    const host = kitchen[0] ?? lobby ?? dining[0] ?? -1;
    if (host >= 0) link(store, host, "service", "Store opens off the kitchen");
  }

  // ── Nothing is sealed off ───────────────────────────────────────
  // Any room the rules above did not reach still gets a door, to the room it
  // most plausibly belongs to, so no plan draws a sealed room.
  placed.forEach((entry, index) => {
    const hasDoor = pairs.some((pair) => pair.a === index || pair.b === index);
    if (hasDoor) return;
    const host =
      circulation.find((c) => c !== index) ??
      living.find((l) => l !== index) ??
      dining.find((d) => d !== index) ??
      placed.findIndex((_, other) => other !== index);
    if (host >= 0) {
      link(
        index,
        host,
        isWet(entry.room.spaceType) ? "wet" : "internal",
        "Reached from the circulation the plan provides",
      );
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
