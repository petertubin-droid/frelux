import { describe, expect, it } from "vitest";
import { addRoom, emptyPreset } from "./preset-document";
import {
  QUICK_SPACES,
  nextSpaceName,
  openingToolTarget,
  quickSpace,
  sharedWalls,
} from "./space-palette";

describe("the space palette", () => {
  it("offers toilets & baths, walk-in wardrobes and corridors as spaces of their own", () => {
    expect(quickSpace("toilet-bath")).toMatchObject({
      label: "Toilet & bath",
      spaceType: "bathroom",
    });
    expect(quickSpace("walk-in-wardrobe")).toMatchObject({
      label: "Walk-in wardrobe",
      windows: 0,
      doors: 1,
    });
    expect(quickSpace("corridor")).toMatchObject({
      spaceType: "corridor",
      doors: 0,
      windows: 0,
    });
  });

  it("has one entry per key, every one at a drawable size", () => {
    const keys = QUICK_SPACES.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
    for (const space of QUICK_SPACES) {
      expect(space.w).toBeGreaterThanOrEqual(1);
      expect(space.h).toBeGreaterThanOrEqual(1);
      // On the 50 mm drafting grid.
      expect(Math.round(space.w * 20)).toBeCloseTo(space.w * 20, 6);
      expect(Math.round(space.h * 20)).toBeCloseTo(space.h * 20, 6);
    }
  });

  it("numbers a second one instead of repeating the name", () => {
    let d = emptyPreset("T");
    expect(nextSpaceName(d, "Toilet & bath")).toBe("Toilet & bath");
    d = addRoom(d, { name: "Toilet & bath" });
    expect(nextSpaceName(d, "Toilet & bath")).toBe("Toilet & bath 2");
    d = addRoom(d, { name: "toilet & bath 2 " });
    expect(nextSpaceName(d, "Toilet & bath")).toBe("Toilet & bath 3");
  });
});

describe("where the door and window tools put an opening", () => {
  const pair = () => {
    let d = emptyPreset("T");
    d = addRoom(d, { id: "a", x: 0, y: 0, w: 4, h: 4 });
    d = addRoom(d, { id: "b", x: 4, y: 1, w: 3, h: 3 });
    return d;
  };

  it("finds the wall two rooms stand against, and only that one", () => {
    const d = pair();
    expect([...sharedWalls(d, d.rooms[0])]).toEqual(["east"]);
    expect([...sharedWalls(d, d.rooms[1])]).toEqual(["west"]);
  });

  it("ignores a room that only touches at a corner, or is on another floor", () => {
    let d = emptyPreset("T");
    d = addRoom(d, { id: "a", x: 0, y: 0, w: 4, h: 4 });
    d = addRoom(d, { id: "c", x: 4, y: 4, w: 2, h: 2 });
    d = addRoom(d, { id: "u", x: 4, y: 0, w: 2, h: 4, floor: 1 });
    expect(sharedWalls(d, d.rooms[0]).size).toBe(0);
  });

  it("puts a window on an outside wall, never on the shared one", () => {
    const d = pair();
    expect(openingToolTarget(d, d.rooms[1], "window")).toEqual({
      wall: "north",
      category: "window",
    });
    let boxed = emptyPreset("T");
    boxed = addRoom(boxed, { id: "a", x: 0, y: 3, w: 4, h: 4 });
    boxed = addRoom(boxed, { id: "n", x: 0, y: 0, w: 4, h: 3 });
    expect(openingToolTarget(boxed, boxed.rooms[0], "window").wall).toBe(
      "east",
    );
  });

  it("puts a door in the shared wall as an internal door", () => {
    const d = pair();
    expect(openingToolTarget(d, d.rooms[0], "door")).toEqual({
      wall: "east",
      category: "internal_door",
    });
  });

  it("gives a room standing alone an entrance door on the south wall", () => {
    const d = addRoom(emptyPreset("T"), { id: "a" });
    expect(openingToolTarget(d, d.rooms[0], "door")).toEqual({
      wall: "south",
      category: "entrance_door",
    });
  });
});
