import { describe, expect, it } from "vitest";

import {
  OPENING_POSITIONS,
  offsetOnAnotherWall,
  openingOffsetFor,
  openingPlaceLabel,
  openingPlaces,
  openingPositionOf,
  wallLengthMm,
} from "@/lib/plans/opening-position";
import type { PresetRoom } from "@/lib/plans/preset-document";

const room = (over: Partial<PresetRoom> = {}) =>
  ({
    id: "r1",
    name: "Living",
    spaceType: "living_room",
    x: 0,
    y: 0,
    w: 4,
    h: 3,
    ceilingM: 2.7,
    doors: 1,
    windows: 2,
    floor: 0,
    ...over,
  }) as PresetRoom;

describe("opening positions", () => {
  it("names the three places on every wall", () => {
    expect(OPENING_POSITIONS).toEqual(["start", "centre", "end"]);
    expect(openingPlaces()).toHaveLength(12);
    expect(openingPlaces().map((place) => place.label)).toEqual([
      "South start",
      "South centre",
      "South end",
      "East start",
      "East centre",
      "East end",
      "North start",
      "North centre",
      "North end",
      "West start",
      "West centre",
      "West end",
    ]);
  });

  it("reads a wall's length in whole millimetres", () => {
    // The south wall runs across the width, the east wall down the depth.
    expect(wallLengthMm(room(), "south")).toBe(4000);
    expect(wallLengthMm(room(), "north")).toBe(4000);
    expect(wallLengthMm(room(), "east")).toBe(3000);
    expect(wallLengthMm(room(), "west")).toBe(3000);
  });

  it("centres a door on the wall it is placed on", () => {
    // A 900 mm door on a 4 m wall leaves 3100 mm of wall, so 1550 each side.
    expect(openingOffsetFor(room(), "south", 900, "start")).toBe(0);
    expect(openingOffsetFor(room(), "south", 900, "centre")).toBe(1550);
    expect(openingOffsetFor(room(), "south", 900, "end")).toBe(3100);
    // The east wall is 3 m: 2100 mm of wall left, 1050 each side.
    expect(openingOffsetFor(room(), "east", 900, "centre")).toBe(1050);
  });

  it("holds an opening inside a wall too short for it", () => {
    const narrow = room({ w: 0.9 });
    // A 900 mm door on a 900 mm wall cannot be centred; it sits at the corner.
    expect(openingOffsetFor(narrow, "south", 900, "centre")).toBe(0);
    expect(openingOffsetFor(narrow, "south", 900, "end")).toBe(0);
  });

  it("recognises the place an opening already sits at", () => {
    const door = { wall: "south" as const, widthMm: 900, offsetMm: 1550 };
    expect(openingPositionOf(room(), door)).toBe("centre");
    expect(openingPositionOf(room(), { ...door, offsetMm: 0 })).toBe("start");
    expect(openingPositionOf(room(), { ...door, offsetMm: 3100 })).toBe("end");
    // 50 mm off centre is not centre, which is the point of the tight tolerance.
    expect(openingPositionOf(room(), { ...door, offsetMm: 1600 })).toBeNull();
    // Two millimetres of arithmetic slack still counts.
    expect(openingPositionOf(room(), { ...door, offsetMm: 1552 })).toBe(
      "centre",
    );
  });

  it("keeps the place when the opening moves to another wall", () => {
    const centred = { wall: "south" as const, widthMm: 900, offsetMm: 1550 };
    expect(offsetOnAnotherWall(room(), centred, "east")).toBe(1050);
    expect(offsetOnAnotherWall(room(), centred, "north")).toBe(1550);
    // A free-placed opening keeps its distance, clamped to the new wall.
    const free = { wall: "south" as const, widthMm: 900, offsetMm: 2900 };
    expect(offsetOnAnotherWall(room(), free, "east")).toBe(2100);
    expect(offsetOnAnotherWall(room(), free, "north")).toBe(2900);
  });

  it("works the same on a vertical wall, measured from the north corner", () => {
    const east = room({ w: 4, h: 3 });
    expect(openingOffsetFor(east, "east", 900, "start")).toBe(0);
    expect(openingOffsetFor(east, "east", 900, "centre")).toBe(1050);
    expect(openingOffsetFor(east, "east", 900, "end")).toBe(2100);
    expect(openingOffsetFor(east, "west", 900, "centre")).toBe(1050);
  });

  it("has one place, not three, when the opening fills its wall", () => {
    // A 900 mm door on a 900 mm wall leaves nothing to choose: every place is
    // the same place, and the inspector says so by naming the first.
    const narrow = room({ w: 0.9 });
    expect(openingOffsetFor(narrow, "south", 900, "start")).toBe(0);
    expect(openingOffsetFor(narrow, "south", 900, "centre")).toBe(0);
    expect(openingOffsetFor(narrow, "south", 900, "end")).toBe(0);
    expect(
      openingPositionOf(narrow, { wall: "south", widthMm: 900, offsetMm: 0 }),
    ).toBe("start");
  });

  it("keeps an end place on a shorter wall", () => {
    // At the far end of a 4 m wall (3100), moved to a 2 m wall: still the far
    // end of what is there, which is 1100.
    const wide = room({ w: 4, h: 2 });
    const atEnd = { wall: "south" as const, widthMm: 900, offsetMm: 3100 };
    expect(openingPositionOf(wide, atEnd)).toBe("end");
    expect(offsetOnAnotherWall(wide, atEnd, "east")).toBe(1100);
  });

  it("spells a place the way the inspector asks for it", () => {
    expect(openingPlaceLabel("south", "centre")).toBe("South centre");
    expect(openingPlaceLabel("east", "start")).toBe("East start");
  });
});
