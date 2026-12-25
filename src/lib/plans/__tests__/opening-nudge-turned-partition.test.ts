/**
 * Closing the two limits left by the arrow pad: turned rooms read the pointer
 * and the arrow keys in their own frame, and doors and windows in freestanding
 * partitions step along their wall without jumping over a neighbour.
 */
import { describe, expect, it } from "vitest";
import {
  boardDirectionInRoom,
  nudgeWallOpening,
  pointInRoomFrame,
  wallOpeningDragOffset,
  wallSignForDirection,
  wallSlideDirections,
  wallSwitchForDrag,
} from "@/lib/plans/opening-nudge";
import type { PresetRoom } from "@/lib/plans/preset-document";
import type { PresetWall } from "@/lib/plans/partition-walls";

const room = (rotationDeg = 0): PresetRoom =>
  ({ id: "a", name: "Living", x: 0, y: 0, w: 4, h: 3, rotationDeg }) as PresetRoom;

describe("turned rooms", () => {
  it("leaves a point alone in a room at zero", () => {
    expect(pointInRoomFrame(room(0), { x: 1.2, y: 0.7 })).toEqual({ x: 1.2, y: 0.7 });
  });

  it("turns a board point back into the room's frame (90°)", () => {
    // Centre (2, 1.5). The board point (0.5, 2.1) is the room's south wall at 2.6 m.
    const p = pointInRoomFrame(room(90), { x: 0.5, y: 2.1 });
    expect(p.x).toBeCloseTo(2.6, 9);
    expect(p.y).toBeCloseTo(3, 9);
  });

  it("a drag towards the far wall of a turned room switches wall, as in a square one", () => {
    const r = room(90);
    const opening = { wall: "south" as const, widthMm: 1200, offsetMm: 1000 };
    // The board point that is 0.1 m inside the north wall at 2.6 m along it.
    const local = pointInRoomFrame(r, { x: 3.4, y: 2.1 });
    expect(local.x).toBeCloseTo(2.6, 9);
    expect(local.y).toBeCloseTo(0.1, 9);
    expect(wallSwitchForDrag(r, opening, local)).toEqual({ wall: "north", offsetMm: 2000 });
  });

  it("maps arrow keys into the room's frame", () => {
    expect(boardDirectionInRoom(room(0), "right")).toBe("right");
    // Turned 90° clockwise, the room's north wall faces screen right and its
    // west wall faces screen up.
    expect(boardDirectionInRoom(room(90), "right")).toBe("up");
    expect(boardDirectionInRoom(room(90), "up")).toBe("left");
    expect(boardDirectionInRoom(room(90), "left")).toBe("down");
    expect(boardDirectionInRoom(room(180), "left")).toBe("right");
    expect(boardDirectionInRoom(room(270), "down")).toBe("left");
    // 30° is nearer square: right stays right.
    expect(boardDirectionInRoom(room(30), "right")).toBe("right");
  });
});

const wall = (openings: PresetWall["openings"], end = { x: 5, y: 0 }): PresetWall =>
  ({ id: "w1", x1: 0, y1: 0, x2: end.x, y2: end.y, openings }) as PresetWall;

describe("partition openings", () => {
  it("steps 50 mm onto the grid each way", () => {
    const w = wall([{ id: "d", category: "door", widthMm: 900, offsetMm: 1237 }]);
    expect(nudgeWallOpening(w, "d", 1, 50)).toBe(1250);
    expect(nudgeWallOpening(w, "d", -1, 50)).toBe(1200);
  });

  it("stops at the 50 mm nib at each end of the wall", () => {
    const start = wall([{ id: "d", category: "door", widthMm: 900, offsetMm: 50 }]);
    expect(nudgeWallOpening(start, "d", -1, 50)).toBeNull();
    // 5000 − 900 − 50 = 4050 is the far limit.
    const end = wall([{ id: "d", category: "door", widthMm: 900, offsetMm: 4050 }]);
    expect(nudgeWallOpening(end, "d", 1, 50)).toBeNull();
    const near = wall([{ id: "d", category: "door", widthMm: 900, offsetMm: 4020 }]);
    expect(nudgeWallOpening(near, "d", 1, 50)).toBe(4050);
  });

  it("stops just short of a neighbouring opening instead of leaping over it", () => {
    const w = wall([
      { id: "d", category: "door", widthMm: 900, offsetMm: 1000 },
      { id: "win", category: "window", widthMm: 1200, offsetMm: 1920 },
    ]);
    // Door runs 1000–1900; the window starts at 1920. 1 mm gap: 1920 − 1 − 900 = 1019.
    expect(nudgeWallOpening(w, "d", 1, 50)).toBe(1019);
    const touching = wall([
      { id: "d", category: "door", widthMm: 900, offsetMm: 1019 },
      { id: "win", category: "window", widthMm: 1200, offsetMm: 1920 },
    ]);
    expect(nudgeWallOpening(touching, "d", 1, 50)).toBeNull();
    // It can still go back the other way.
    expect(nudgeWallOpening(touching, "d", -1, 50)).toBe(1000);
  });

  it("Shift steps (500 mm) also stop at a neighbour", () => {
    const w = wall([
      { id: "d", category: "door", widthMm: 900, offsetMm: 1000 },
      { id: "win", category: "window", widthMm: 1200, offsetMm: 2200 },
    ]);
    expect(nudgeWallOpening(w, "d", 1, 500)).toBe(1299);
  });

  it("an unknown opening does nothing", () => {
    expect(nudgeWallOpening(wall([]), "missing", 1, 50)).toBeNull();
  });

  it("reads screen directions along the wall and ignores those across it", () => {
    const level = wall([]);
    expect(wallSignForDirection(level, "right")).toBe(1);
    expect(wallSignForDirection(level, "left")).toBe(-1);
    expect(wallSignForDirection(level, "up")).toBeNull();
    const upright = wall([], { x: 0, y: 4 });
    expect(wallSignForDirection(upright, "down")).toBe(1);
    expect(wallSignForDirection(upright, "left")).toBeNull();
    const backwards = { id: "w", x1: 5, y1: 0, x2: 0, y2: 0 } as PresetWall;
    expect(wallSignForDirection(backwards, "right")).toBe(-1);
    const diagonal = wall([], { x: 3, y: 3 });
    expect(wallSignForDirection(diagonal, "right")).toBe(1);
    expect(wallSignForDirection(diagonal, "down")).toBe(1);
    expect(wallSignForDirection(diagonal, "up")).toBe(-1);
  });

  it("names the slide directions start-first", () => {
    expect(wallSlideDirections(wall([]))).toEqual(["left", "right"]);
    expect(wallSlideDirections({ x1: 5, y1: 0, x2: 0, y2: 0 })).toEqual(["right", "left"]);
    expect(wallSlideDirections({ x1: 0, y1: 0, x2: 0, y2: 4 })).toEqual(["up", "down"]);
  });

  it("a drag counts only the part of the move along the wall", () => {
    expect(wallOpeningDragOffset(wall([]), 1000, { x: 0.5, y: 2 })).toBe(1500);
    expect(wallOpeningDragOffset(wall([], { x: 3, y: 4 }), 1000, { x: 0.3, y: 0.4 })).toBe(1500);
  });
});
