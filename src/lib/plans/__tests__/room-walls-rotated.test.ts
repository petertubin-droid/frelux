/**
 * Walls between turned rooms (2026-12-14).
 *
 * A room's stored box is the room before it was turned, and the turn is applied
 * about that box's centre. So a turned pair is edited in its own frame and comes
 * back turned exactly as it went in. These tests hold the whole loop: finding the
 * shared wall, sliding it, hanging a door in it, dividing a turned room and
 * joining two turned rooms, with the angle and the areas checked every time.
 */
import { describe, expect, it } from "vitest";

import {
  emptyPreset,
  roomRotationDeg,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import {
  addOpeningToRoomWall,
  findRoomWall,
  moveRoomWall,
  removeRoomWall,
  roomWallsOnFloor,
  splitRoom,
} from "../room-walls";
import { rotationClass } from "../room-frame";

const room = (
  id: string,
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  rotationDeg = 0,
): PresetRoom => ({
  id,
  name,
  spaceType: "bedroom",
  x,
  y,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor: 0,
  rotationDeg,
});

/**
 * A 10 x 8 m pair, turned as one plan about the origin, so the two rooms still
 * share the wall they shared before the turn.
 */
const turnedPair = (deg: number): PresetDocument => {
  const rad = (deg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const turn = (box: PresetRoom): PresetRoom => {
    const cx = box.x + box.w / 2;
    const cy = box.y + box.h / 2;
    const wx = cx * cos - cy * sin;
    const wy = cx * sin + cy * cos;
    return {
      ...box,
      x: Math.round((wx - box.w / 2) * 1000) / 1000,
      y: Math.round((wy - box.h / 2) * 1000) / 1000,
      rotationDeg: deg,
    };
  };
  return {
    ...emptyPreset("Turned pair"),
    rooms: [
      turn(room("a", "Living", 0, 0, 5, 8)),
      turn(room("b", "Bed", 5, 0, 5, 8)),
    ],
  };
};

const areaOf = (entry: PresetRoom) => entry.w * entry.h;
const totalArea = (document: PresetDocument) =>
  document.rooms.reduce((total, entry) => total + areaOf(entry), 0);

describe("walls between turned rooms", () => {
  it("finds the shared wall of a turned pair, in its own frame", () => {
    const plan = turnedPair(30);
    const walls = roomWallsOnFloor(plan, 0);
    expect(walls).toHaveLength(1);
    const [wall] = walls;
    expect(wall.frameDeg).toBe(30);
    expect(wall.before).toEqual(["a"]);
    expect(wall.after).toEqual(["b"]);
    expect(wall.to - wall.from).toBeCloseTo(8, 2);
    // The ends are world points on the turned wall, not on a square one.
    expect(Math.abs(wall.x2 - wall.x1)).toBeGreaterThan(0.5);
    expect(Math.abs(wall.y2 - wall.y1)).toBeGreaterThan(0.5);
  });

  it("keeps the square case exactly as it was", () => {
    const plan = turnedPair(0);
    const [wall] = roomWallsOnFloor(plan, 0);
    expect(wall.frameDeg).toBe(0);
    expect(wall.axis).toBe("vertical");
    expect(wall.at).toBeCloseTo(5, 3);
    expect(wall.from).toBeCloseTo(0, 3);
    expect(wall.to).toBeCloseTo(8, 3);
  });

  it("slides a turned wall, growing one room and shrinking the other", () => {
    const plan = turnedPair(30);
    const [wall] = roomWallsOnFloor(plan, 0);
    const moved = moveRoomWall(plan, wall.key, 6);
    expect(moved).not.toBe(plan);
    const a = moved.rooms.find((entry) => entry.id === "a")!;
    const b = moved.rooms.find((entry) => entry.id === "b")!;
    // Both keep the turn they had.
    expect(roomRotationDeg(a)).toBeCloseTo(30, 3);
    expect(roomRotationDeg(b)).toBeCloseTo(30, 3);
    // The floor is the same floor: nothing gained or lost in the move.
    expect(totalArea(moved)).toBeCloseTo(totalArea(plan), 2);
    // One room gained a metre of width, the other lost one.
    expect(Math.abs(a.w - b.w)).toBeCloseTo(2, 2);
    // The wall is now where it was asked to be, in the frame.
    const [after] = roomWallsOnFloor(moved, 0);
    expect(after.at).toBeCloseTo(6, 2);
  });

  it("refuses a slide that would squeeze a room under its minimum", () => {
    const plan = turnedPair(30);
    const [wall] = roomWallsOnFloor(plan, 0);
    const moved = moveRoomWall(plan, wall.key, 40);
    // The wall stops short of the request rather than collapsing a room.
    const a = moved.rooms.find((entry) => entry.id === "a")!;
    expect(a.w).toBeGreaterThan(0.5);
    expect(totalArea(moved)).toBeCloseTo(totalArea(plan), 2);
  });

  it("hangs a door in a turned shared wall, counted once", () => {
    const plan = turnedPair(30);
    const [wall] = roomWallsOnFloor(plan, 0);
    const withDoor = addOpeningToRoomWall(
      plan,
      wall.key,
      "internal_door",
      "NG",
    );
    // One door on the shared side, so the schedule counts it once. The rooms'
    // own stated doors are materialised by the same edit, which is why this
    // counts the shared wall rather than every door in the house.
    const added = withDoor.rooms
      .flatMap((entry) => entry.openings ?? [])
      .filter(
        (opening) =>
          opening.wall === "east" && opening.category === "internal_door",
      );
    expect(added).toHaveLength(1);
    // The room that holds it is still turned.
    const owner = withDoor.rooms.find((entry) =>
      (entry.openings ?? []).some(
        (opening) => opening.category === "internal_door",
      ),
    )!;
    expect(roomRotationDeg(owner)).toBeCloseTo(30, 3);
  });

  it("divides a turned room into two rooms of the same turn", () => {
    const plan = turnedPair(30);
    const before = plan.rooms.find((entry) => entry.id === "a")!;
    const result = splitRoom(plan, "a", "vertical", before.x + before.w / 2);
    expect(result.newRoomId).toBeTruthy();
    const halves = result.document.rooms.filter(
      (entry) => entry.id === "a" || entry.id === result.newRoomId,
    );
    expect(halves).toHaveLength(2);
    for (const half of halves) expect(roomRotationDeg(half)).toBeCloseTo(30, 3);
    // The two halves are the room that was there.
    expect(
      halves.reduce((total, entry) => total + areaOf(entry), 0),
    ).toBeCloseTo(areaOf(before), 2);
    // Each half keeps the room's full depth.
    for (const half of halves) expect(half.h).toBeCloseTo(before.h, 3);
  });

  it("joins two turned rooms back into one", () => {
    const plan = turnedPair(30);
    const [wall] = roomWallsOnFloor(plan, 0);
    const result = removeRoomWall(plan, wall.key);
    expect(result.reason).toBeNull();
    expect(result.document.rooms).toHaveLength(1);
    const joined = result.document.rooms[0];
    expect(roomRotationDeg(joined)).toBeCloseTo(30, 3);
    expect(joined.w).toBeCloseTo(10, 2);
    expect(joined.h).toBeCloseTo(8, 2);
    expect(areaOf(joined)).toBeCloseTo(totalArea(plan), 2);
  });

  it("reads a quarter turn as square, with its sides the right way round", () => {
    const plan = turnedPair(90);
    expect(rotationClass(plan.rooms[0])).toBe(0);
    const [wall] = roomWallsOnFloor(plan, 0);
    expect(wall).toBeTruthy();
    // A quarter-turned room is still a rectangle on the plan.
    expect(wall.frameDeg).toBe(0);
    expect(findRoomWall(plan, wall.key)).toBeTruthy();
  });
});
