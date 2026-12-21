/**
 * Floors and placed openings (2026-12-08).
 *
 * Three claims are worth more than the rest here, because they are the ones a
 * reader of the drawing depends on:
 *
 *  - a plan is measured floor by floor and then added, so a second storey adds
 *    its own area and does not multiply the first;
 *  - an opening sits on a wall it fits, and two openings on one wall cannot
 *    occupy the same millimetre;
 *  - the counts the calculators take come from the placed openings, so the
 *    drawing and the schedule cannot disagree.
 */
import { describe, expect, it } from "vitest";

import {
  PRESET_WALLS,
  addFloor,
  addOpening,
  addRoom,
  documentToGeometry,
  emptyPreset,
  emptyFloors,
  floorCount,
  floorOf,
  materialiseFloors,
  measuresOf,
  measuresOfFloor,
  openingCounts,
  openingSchedule,
  parsePreset,
  removeFloor,
  removeOpening,
  removeRoom,
  roomOpenings,
  roomsOnFloor,
  serializePreset,
  setRoomFloor,
  updateOpening,
  validatePreset,
  wallLengthM,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import { openingDefaultsForMarket } from "@/lib/estimation/openings";

const room = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  floor = 0,
): PresetRoom => ({
  id: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  spaceType: "bedroom",
  x,
  y,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor,
});

/** A room with no counted openings, so a placement test measures one thing. */
const bare = (name = "Bare", w = 5, h = 4): PresetRoom => ({
  ...room(name, 0, 0, w, h),
  doors: 0,
  windows: 0,
});

const doc = (rooms: PresetRoom[], storeys = 1): PresetDocument => ({
  ...emptyPreset("Test plan"),
  storeys,
  rooms,
});

const ground = doc([room("Living", 0, 0, 5, 4, 0), room("Bed", 5, 0, 4, 4, 0)]);

describe("floors: a plan is measured floor by floor", () => {
  it("counts the floors that are drawn", () => {
    expect(floorCount(ground)).toBe(1);
    const two = {
      ...ground,
      rooms: [...ground.rooms, room("Bed up", 0, 0, 4, 4, 1)],
    };
    expect(floorCount(two)).toBe(2);
  });

  it("adds the floors rather than multiplying one", () => {
    const two = {
      ...ground,
      rooms: [...ground.rooms, room("Bed up", 0, 0, 4, 4, 1)],
    };
    expect(measuresOfFloor(two, 0).floorAreaM2).toBeCloseTo(36, 2);
    expect(measuresOfFloor(two, 1).floorAreaM2).toBeCloseTo(16, 2);
    // 36 + 16, not 36 x 2 and not 36 alone.
    expect(measuresOf(two).floorAreaM2).toBeCloseTo(52, 2);
    expect(measuresOf(two).rooms).toBe(3);
  });

  it("keeps a single-floor plan measuring exactly as it did", () => {
    expect(measuresOf(ground).floorAreaM2).toBeCloseTo(36, 2);
    expect(measuresOf(ground)).toEqual(measuresOfFloor(ground, 0));
  });

  it("adds a floor as a copy of the one below, ready to edit", () => {
    const two = addFloor(ground);
    expect(floorCount(two)).toBe(2);
    expect(roomsOnFloor(two, 1)).toHaveLength(2);
    // Fresh identities, so editing the copy cannot edit the floor below.
    const groundIds = roomsOnFloor(two, 0).map((entry) => entry.id);
    roomsOnFloor(two, 1).forEach((entry) => {
      expect(groundIds).not.toContain(entry.id);
    });
    expect(measuresOf(two).floorAreaM2).toBeCloseTo(72, 2);
  });

  it("removes a floor and drops the ones above it down", () => {
    let three = addFloor(addFloor(ground));
    expect(floorCount(three)).toBe(3);
    three = removeFloor(three, 1);
    expect(floorCount(three)).toBe(2);
    // Nothing is left stranded on the floor that was removed.
    expect(roomsOnFloor(three, 1).length).toBeGreaterThan(0);
  });

  it("refuses to remove the only floor", () => {
    expect(removeFloor(ground, 0)).toBe(ground);
  });

  it("moves a room to another floor", () => {
    const moved = setRoomFloor(ground, "bed", 1);
    expect(floorOf(moved.rooms.find((entry) => entry.id === "bed")!)).toBe(1);
    expect(roomsOnFloor(moved, 0)).toHaveLength(1);
    expect(floorCount(moved)).toBe(2);
  });

  it("lands a new room on the floor it is asked for", () => {
    const withUpper = addRoom(setRoomFloor(ground, "bed", 1), {
      floor: 1,
      name: "Bath",
    });
    expect(roomsOnFloor(withUpper, 1)).toHaveLength(2);
  });

  it("names the floors that were claimed but never drawn", () => {
    const claimed = doc([room("Living", 0, 0, 5, 4, 0)], 2);
    expect(emptyFloors(claimed)).toEqual([1]);
    const issues = validatePreset(claimed);
    expect(issues.some((issue) => issue.code === "empty-floor")).toBe(true);
  });

  it("materialises a legacy storey count without losing area", () => {
    // A preset saved before floors existed said "2 storeys" and drew one plan,
    // which the engines multiplied. Copying the plan keeps that area.
    const legacy = doc([room("Living", 0, 0, 5, 4, 0)], 2);
    const fixed = materialiseFloors(legacy);
    expect(floorCount(fixed)).toBe(2);
    expect(measuresOf(fixed).floorAreaM2).toBeCloseTo(
      measuresOf(legacy).floorAreaM2 * 2,
      2,
    );
  });

  it("warns when the floors are laid out differently", () => {
    const differing = {
      ...ground,
      rooms: [...ground.rooms, room("Bed up", 0, 0, 3, 3, 1)],
    };
    expect(
      validatePreset(differing).some((issue) => issue.code === "floors-differ"),
    ).toBe(true);
  });

  it("hands every room over with its own floor and the drawn storey count", () => {
    const two = {
      ...ground,
      rooms: [...ground.rooms, room("Bed up", 0, 0, 4, 4, 1)],
    };
    const geometry = documentToGeometry(two);
    expect(geometry.storeys).toBe(2);
    expect(geometry.placed.map((entry) => entry.floor)).toEqual([0, 0, 1]);
  });
});

describe("openings: placed on a chosen wall", () => {
  const defaults = openingDefaultsForMarket("NG");

  it("places a door on the wall it is asked for, at the market's size", () => {
    // With a market given, the size is that market's typical door; without one
    // the shared model falls back to the metric EU convention, which is a wider
    // door. The page always passes the market.
    const placed = addOpening(
      doc([bare("Living")]),
      "living",
      { category: "internal_door", wall: "south" },
      "NG",
    );
    const openings = roomOpenings(placed.rooms.find((r) => r.id === "living")!);
    expect(openings).toHaveLength(1);
    expect(openings[0].wall).toBe("south");
    expect(openings[0].widthMm).toBe(defaults.internal_door.widthMm);
    expect(openings[0].heightMm).toBe(defaults.internal_door.heightMm);
    expect(openings[0].offsetMm).toBe(0);
  });

  it("keeps a second opening clear of the first", () => {
    let next = addOpening(doc([bare("Living")]), "living", {
      category: "window",
      wall: "north",
    });
    next = addOpening(next, "living", { category: "window", wall: "north" });
    const [first, second] = roomOpenings(
      next.rooms.find((r) => r.id === "living")!,
    );
    expect(second.offsetMm).toBeGreaterThanOrEqual(
      first.offsetMm + first.widthMm,
    );
  });

  it("never hangs an opening off the end of its wall", () => {
    const placed = addOpening(ground, "living", {
      category: "window",
      wall: "north",
      widthMm: 1200,
      offsetMm: 99000,
    });
    const opening = roomOpenings(
      placed.rooms.find((r) => r.id === "living")!,
    )[0];
    const wallMm = wallLengthM({ w: 5, h: 4 }, "north") * 1000;
    expect(opening.offsetMm + opening.widthMm).toBeLessThanOrEqual(wallMm);
  });

  it("derives the counts the calculators take from the placed openings", () => {
    let next = addOpening(doc([bare("Living")]), "living", {
      category: "window",
      wall: "north",
    });
    next = addOpening(next, "living", { category: "window", wall: "east" });
    next = addOpening(next, "living", {
      category: "entrance_door",
      wall: "south",
    });
    const living = next.rooms.find((r) => r.id === "living")!;
    expect(openingCounts(living)).toEqual({ doors: 1, windows: 2 });
    expect(living.doors).toBe(1);
    expect(living.windows).toBe(2);
  });

  it("keeps the counts a room was saved with when nothing is placed", () => {
    const legacy = ground.rooms.find((r) => r.id === "living")!;
    expect(openingCounts(legacy)).toEqual({ doors: 1, windows: 1 });
  });

  it("moves and resizes a placed opening", () => {
    const placed = addOpening(ground, "living", {
      category: "window",
      wall: "north",
    });
    const id = roomOpenings(placed.rooms.find((r) => r.id === "living")!)[0].id;
    const moved = updateOpening(placed, "living", id, {
      offsetMm: 1500,
      widthMm: 1500,
      wall: "south",
    });
    const opening = roomOpenings(
      moved.rooms.find((r) => r.id === "living")!,
    )[0];
    expect(opening.offsetMm).toBe(1500);
    expect(opening.widthMm).toBe(1500);
    expect(opening.wall).toBe("south");
  });

  it("removes a placed opening and re-derives the counts", () => {
    let next = addOpening(doc([bare("Living")]), "living", {
      category: "window",
      wall: "north",
    });
    const id = roomOpenings(next.rooms.find((r) => r.id === "living")!)[0].id;
    next = addOpening(next, "living", { category: "window", wall: "east" });
    next = removeOpening(next, "living", id);
    const living = next.rooms.find((r) => r.id === "living")!;
    expect(roomOpenings(living)).toHaveLength(1);
    expect(living.windows).toBe(1);
  });

  it("refuses an opening wider than its wall", () => {
    const placed = addOpening(ground, "living", {
      category: "window",
      wall: "east",
      widthMm: 1200,
    });
    const id = roomOpenings(placed.rooms.find((r) => r.id === "living")!)[0].id;
    // The east wall of a 4 m deep room cannot hold a 6 m window.
    const widened = updateOpening(placed, "living", id, { widthMm: 6000 });
    const issues = validatePreset(widened);
    expect(issues.some((issue) => issue.code === "opening-too-wide")).toBe(
      true,
    );
  });

  it("refuses two openings in the same place on one wall", () => {
    const placed = addOpening(ground, "living", {
      category: "window",
      wall: "north",
    });
    const first = roomOpenings(placed.rooms.find((r) => r.id === "living")!)[0];
    // Placing never stacks one opening on another any more (it goes in the
    // first gap), so the overlap a drag or an imported file can still make is
    // made the way a drag makes it: moving the second onto the first.
    const added = addOpening(placed, "living", {
      category: "window",
      wall: "north",
    });
    const secondId = roomOpenings(
      added.rooms.find((r) => r.id === "living")!,
    ).slice(-1)[0].id;
    const second = updateOpening(added, "living", secondId, {
      offsetMm: first.offsetMm,
    });
    const issues = validatePreset(second);
    expect(issues.some((issue) => issue.code === "openings-overlap")).toBe(
      true,
    );
  });

  it("refuses an opening taller than the room", () => {
    const placed = addOpening(ground, "living", {
      category: "window",
      wall: "north",
      heightMm: 2400,
      sillMm: 1200,
    });
    expect(
      validatePreset(placed).some((issue) => issue.code === "opening-too-tall"),
    ).toBe(true);
  });

  it("accepts a plan whose openings fit", () => {
    const placed = addOpening(ground, "living", {
      category: "window",
      wall: "north",
    });
    const codes = validatePreset(placed).map((issue) => issue.code);
    expect(codes).not.toContain("opening-too-wide");
    expect(codes).not.toContain("openings-overlap");
    expect(codes).not.toContain("opening-too-tall");
  });

  it("names all four walls, and measures each", () => {
    expect(PRESET_WALLS).toEqual(["north", "east", "south", "west"]);
    expect(wallLengthM({ w: 5, h: 4 }, "north")).toBe(5);
    expect(wallLengthM({ w: 5, h: 4 }, "west")).toBe(4);
  });
});

describe("openings: one schedule for the calculators", () => {
  it("carries the floor and the room on every placed opening", () => {
    const placed = addOpening(
      { ...ground, rooms: [...ground.rooms, room("Bed up", 0, 0, 4, 4, 1)] },
      "bed-up",
      { category: "window", wall: "north" },
    );
    const schedule = openingSchedule(placed, "NG");
    const upper = schedule.filter((group) => group.floorIndex === 1);
    expect(upper.length).toBeGreaterThan(0);
    expect(upper.every((group) => group.level === "Floor 2")).toBe(true);
    expect(upper.every((group) => group.room === "Bed up")).toBe(true);
  });

  it("expands a room that only has counts into a full schedule", () => {
    const schedule = openingSchedule(ground, "NG");
    // Two rooms, each with 1 door and 1 window, and nothing placed.
    const totals = schedule.reduce((sum, group) => sum + group.count, 0);
    expect(totals).toBe(4);
    expect(schedule.every((group) => group.count >= 1)).toBe(true);
  });

  it("carries the counted openings onto walls instead of dropping them", () => {
    // Living was saved with 1 door and 1 window. Placing a window makes
    // placement the truth for that room, so the counted pair is put on walls
    // first: nothing that was priced disappears because of the placement.
    const placed = addOpening(ground, "living", {
      category: "window",
      wall: "north",
    });
    const living = placed.rooms.find((room) => room.id === "living")!;
    const openings = roomOpenings(living);
    expect(openings).toHaveLength(3);
    expect(openingCounts(living)).toEqual({ doors: 1, windows: 2 });
    const schedule = openingSchedule(placed, "NG").filter(
      (group) => group.room === "Living",
    );
    expect(schedule).toHaveLength(3);
    expect(
      schedule.filter((group) => group.category === "internal_door"),
    ).toHaveLength(1);
  });
});

describe("floors and openings survive a save", () => {
  it("round-trips a two-floor plan with placed openings", () => {
    let plan = addFloor(ground);
    const upper = roomsOnFloor(plan, 1)[0];
    plan = addOpening(plan, upper.id, { category: "window", wall: "north" });
    const restored = parsePreset(serializePreset(plan))!;
    expect(floorCount(restored)).toBe(2);
    expect(roomsOnFloor(restored, 1)).toHaveLength(2);
    const openings = roomOpenings(
      restored.rooms.find((entry) => entry.id === upper.id)!,
    );
    // The copy carried its counts, which were put on walls when the window was
    // placed, and the window itself.
    expect(openings.length).toBeGreaterThanOrEqual(1);
    expect(openings.some((entry) => entry.wall === "north")).toBe(true);
    expect(openings[0].widthMm).toBeGreaterThan(0);
  });

  it("rejects a saved opening with no wall rather than guessing one", () => {
    const broken = JSON.parse(serializePreset(ground));
    broken.rooms[0].openings = [
      { category: "window", widthMm: 900, heightMm: 900 },
    ];
    const restored = parsePreset(JSON.stringify(broken))!;
    expect(roomOpenings(restored.rooms[0])).toHaveLength(0);
  });

  it("keeps a document with no floors field on the ground floor", () => {
    const legacy = JSON.parse(serializePreset(ground));
    legacy.rooms.forEach((entry: Record<string, unknown>) => {
      delete entry.floor;
      delete entry.openings;
    });
    const restored = parsePreset(JSON.stringify(legacy))!;
    expect(floorCount(restored)).toBe(1);
    expect(restored.rooms.every((entry) => floorOf(entry) === 0)).toBe(true);
  });

  it("drops a removed room's openings with the room", () => {
    let plan = addOpening(ground, "living", {
      category: "window",
      wall: "north",
    });
    plan = removeRoom(plan, "living");
    expect(plan.rooms.some((entry) => entry.id === "living")).toBe(false);
    expect(
      openingSchedule(plan, "NG").some((group) => group.room === "Living"),
    ).toBe(false);
  });
});
