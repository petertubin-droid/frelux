// Moving a door or window by arrow: hand-worked on a 4.0 m × 3.0 m room.
import { describe, expect, it } from "vitest";
import {
  nudgeLabel,
  nudgeOpening,
  wallSwitchForDrag,
} from "@/lib/plans/opening-nudge";
import type { PresetRoom } from "@/lib/plans/preset-document";

const room = {
  id: "r",
  name: "Room",
  x: 0,
  y: 0,
  w: 4,
  h: 3,
  ceilingM: 3,
} as unknown as PresetRoom;
const win = (
  wall: "north" | "south" | "east" | "west",
  offsetMm: number,
  widthMm = 1200,
) => ({
  wall,
  offsetMm,
  widthMm,
});

describe("nudgeOpening", () => {
  it("slides along a south wall by 50 mm, and onto the 50 mm grid first", () => {
    expect(nudgeOpening(room, win("south", 1000), "right", 50)).toEqual({
      wall: "south",
      offsetMm: 1050,
    });
    expect(nudgeOpening(room, win("south", 1000), "left", 50)).toEqual({
      wall: "south",
      offsetMm: 950,
    });
    // 1237 → 1250 right, 1200 left: back to round numbers.
    expect(nudgeOpening(room, win("south", 1237), "right", 50)?.offsetMm).toBe(
      1250,
    );
    expect(nudgeOpening(room, win("south", 1237), "left", 50)?.offsetMm).toBe(
      1200,
    );
  });

  it("stops at the corners: 4000 − 1200 = 2800 mm is the far end", () => {
    expect(nudgeOpening(room, win("south", 2780), "right", 50)?.offsetMm).toBe(
      2800,
    );
    expect(nudgeOpening(room, win("south", 2800), "right", 50)).toBeNull();
    expect(nudgeOpening(room, win("south", 0), "left", 50)).toBeNull();
    expect(nudgeOpening(room, win("south", 2000), "right", 500)?.offsetMm).toBe(
      2500,
    );
  });

  it("an east wall slides up and down; left sends it across to the west wall", () => {
    expect(nudgeOpening(room, win("east", 600, 900), "down", 50)).toEqual({
      wall: "east",
      offsetMm: 650,
    });
    expect(nudgeOpening(room, win("east", 600, 900), "up", 50)).toEqual({
      wall: "east",
      offsetMm: 550,
    });
    expect(nudgeOpening(room, win("east", 600, 900), "left", 50)).toEqual({
      wall: "west",
      offsetMm: 600,
    });
    expect(nudgeOpening(room, win("east", 600, 900), "right", 50)).toBeNull();
  });

  it("up from the south wall goes to the north wall keeping its place; a centred window stays centred", () => {
    expect(nudgeOpening(room, win("south", 1400), "up", 50)).toEqual({
      wall: "north",
      offsetMm: 1400,
    });
    expect(nudgeOpening(room, win("south", 1400), "down", 50)).toBeNull();
    // Centred on the 3.0 m west wall: (3000 − 1200) / 2 = 900; on the east too.
    expect(nudgeOpening(room, win("west", 900), "right", 50)).toEqual({
      wall: "east",
      offsetMm: 900,
    });
  });

  it("won't send a 3.5 m window to a 3.0 m wall", () => {
    const wide = { ...room, w: 5 } as PresetRoom;
    expect(nudgeOpening(wide, win("north", 500, 3500), "down", 50)).toEqual({
      wall: "south",
      offsetMm: 500,
    });
    const deep = { ...room, w: 3, h: 5 } as PresetRoom;
    expect(nudgeOpening(deep, win("west", 0, 3500), "right", 50)).toEqual({
      wall: "east",
      offsetMm: 0,
    });
    expect(
      nudgeOpening(
        { ...room, w: 3.6 } as PresetRoom,
        win("north", 0, 3600),
        "down",
        50,
      )?.wall,
    ).toBe("south");
  });

  it("names each arrow in plain words", () => {
    expect(nudgeLabel("south", "left", "window")).toBe("Move window left");
    expect(nudgeLabel("south", "up", "window")).toBe(
      "Move window to the north wall",
    );
    expect(nudgeLabel("east", "left", "door")).toBe(
      "Move door to the west wall",
    );
  });
});

describe("wallSwitchForDrag", () => {
  it("stays on its wall near it, and near a corner, so it does not flicker", () => {
    expect(
      wallSwitchForDrag(room, win("south", 1000), { x: 1.6, y: 2.9 }),
    ).toBeNull();
    // At the south-east corner, about equally near both: stays.
    expect(
      wallSwitchForDrag(room, win("south", 1000), { x: 3.9, y: 2.9 }),
    ).toBeNull();
  });

  it("dragged up to the north wall it jumps there, centred under the pointer", () => {
    // Pointer at x = 2.0 m: 2000 − 600 = 1400 mm.
    expect(
      wallSwitchForDrag(room, win("south", 1000), { x: 2, y: 0.2 }),
    ).toEqual({ wall: "north", offsetMm: 1400 });
  });

  it("dragged round onto the east wall, held inside it", () => {
    // y = 2.6 m: 2600 − 600 = 2000, clamped to 3000 − 1200 = 1800.
    expect(
      wallSwitchForDrag(room, win("south", 1000), { x: 4.4, y: 2.6 }),
    ).toEqual({ wall: "east", offsetMm: 1800 });
  });

  it("won't jump onto a wall too short for it", () => {
    expect(
      wallSwitchForDrag(room, win("south", 0, 3500), { x: 4.4, y: 1.5 }),
    ).toBeNull();
  });
});
