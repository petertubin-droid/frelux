import { describe, expect, it } from "vitest";

import {
  documentToGeometry,
  emptyPreset,
  internalWallRun,
  measuresOf,
  outlineOf,
  parsePreset,
  pointInRoom,
  roomBounds,
  roomCorners,
  roomRotationDeg,
  roomsOverlap,
  rotateRoomBy,
  serializePreset,
  setRoomRotation,
  validatePreset,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";

function room(
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  rotationDeg = 0,
): PresetRoom {
  return {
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
    floor: 0,
    openings: [],
    rotationDeg,
  };
}

function doc(...rooms: PresetRoom[]): PresetDocument {
  return { ...emptyPreset("Rotation test"), rooms };
}

const near = (a: number, b: number, tolerance = 0.01) =>
  expect(Math.abs(a - b)).toBeLessThanOrEqual(tolerance);

describe("room rotation", () => {
  it("normalises the angle into one turn", () => {
    expect(roomRotationDeg({ rotationDeg: 0 })).toBe(0);
    expect(roomRotationDeg({ rotationDeg: 360 })).toBe(0);
    expect(roomRotationDeg({ rotationDeg: -90 })).toBe(270);
    expect(roomRotationDeg({ rotationDeg: 450 })).toBe(90);
    expect(roomRotationDeg({})).toBe(0);
  });

  it("keeps a square room's corners exactly where its rectangle is", () => {
    const square = room("Study", 2, 3, 4, 2);
    expect(roomCorners(square)).toEqual([
      { x: 2, y: 3 },
      { x: 6, y: 3 },
      { x: 6, y: 5 },
      { x: 2, y: 5 },
    ]);
  });

  it("turns about the centre, so a quarter turn swaps the box and not the room", () => {
    const square = room("Study", 0, 0, 4, 2);
    const turned = roomCorners({ ...square, rotationDeg: 90 });
    // Centre stays at (2, 1); a 4 x 2 room becomes 2 wide and 4 deep.
    for (const corner of turned) {
      near(Math.hypot(corner.x - 2, corner.y - 1), Math.hypot(2, 1));
    }
    const bounds = roomBounds({ ...square, rotationDeg: 90 });
    near(bounds.x, 1);
    near(bounds.y, -1);
    near(bounds.w, 2);
    near(bounds.h, 4);
  });

  it("keeps the floor area the same whatever the angle", () => {
    for (const angle of [0, 15, 45, 90, 137, 270]) {
      const drawn = doc(room("Living", 1, 1, 6, 4, angle));
      near(measuresOf(drawn).floorAreaM2, 24);
      near(measuresOf(drawn).roomAreaM2, 24);
    }
  });

  it("finds a point inside a turned room only where the room really is", () => {
    const turned = room("Living", 0, 0, 4, 2, 90);
    // Centre is (2, 1); the room now spans x 1..3 and y -1..3.
    expect(pointInRoom(turned, { x: 2, y: 1 })).toBe(true);
    expect(pointInRoom(turned, { x: 1.2, y: 2.6 })).toBe(true);
    expect(pointInRoom(turned, { x: 0.4, y: 1 })).toBe(false);
    expect(pointInRoom(turned, { x: 2, y: 2.9 })).toBe(true);
  });

  it("judges a turned room by its shape, not by its bounding box", () => {
    const store = room("Store", 0, 0, 4, 4);
    // A 2 x 2 room turned 45 degrees reaches into the store's bounding box but
    // its diamond stops at x + y = 8.586, while the store's corner is at 8.
    const touching = room("Bath", 4, 4, 2, 2, 45);
    expect(roomsOverlap(store, touching)).toBe(false);
    // Moved onto the corner, the same room really does cut into the store.
    const cutting = room("Bath", 2.5, 2.5, 2, 2, 45);
    expect(roomsOverlap(store, cutting)).toBe(true);
  });

  it("measures the boundary of two turned rooms as one polygon", () => {
    // Two 4 x 2 rooms side by side, both turned 90 degrees about their own
    // centres, overlap heavily; the union is a single 6 x 4 block.
    const left = room("A", 0, 1, 4, 2, 90);
    const right = room("B", 2, 1, 4, 2, 90);
    const outline = outlineOf([left, right]);
    near(outline.areaM2, 16, 0.05);
    near(outline.perimeterM, 16, 0.05);
    expect(outline.derived).toBe(true);
    expect(outline.segments).toEqual([]);
  });

  it("counts partitions between turned rooms as half of the shared length", () => {
    const left = room("A", 0, 1, 4, 2, 90);
    const right = room("B", 2, 1, 4, 2, 90);
    const union = outlineOf([left, right]);
    const own = 2 * (4 + 2) + 2 * (4 + 2);
    near(internalWallRun([left, right]), (own - union.perimeterM) / 2, 0.05);
  });

  it("still reports the exact figures for a square plan", () => {
    const plan = doc(room("A", 0, 0, 4, 4), room("B", 4, 0, 4, 4));
    const outline = outlineOf(plan.rooms);
    expect(outline.derived).toBeUndefined();
    expect(outline.segments.length).toBeGreaterThan(0);
    near(outline.areaM2, 32);
    near(outline.perimeterM, 24);
    near(internalWallRun(plan.rooms), 4);
  });

  it("turns a room by a step and back again", () => {
    const plan = doc(room("A", 0, 0, 4, 4));
    const turned = rotateRoomBy(plan, "a", 30);
    expect(turned.rooms[0].rotationDeg).toBe(30);
    const back = rotateRoomBy(turned, "a", -30);
    expect(back.rooms[0].rotationDeg).toBe(0);
    const absolute = setRoomRotation(plan, "a", 725);
    expect(absolute.rooms[0].rotationDeg).toBe(5);
  });

  it("survives a save and a load", () => {
    const plan = doc(room("A", 0, 0, 4, 4, 37));
    const loaded = parsePreset(serializePreset(plan));
    expect(loaded?.rooms[0].rotationDeg).toBe(37);
  });

  it("hands the angle to the costing side without changing the area", () => {
    const plan = doc(room("A", 0, 0, 4, 4, 45));
    const geometry = documentToGeometry(plan);
    expect(geometry.placed[0].rotationDeg).toBe(45);
    near(geometry.placed[0].room.areaM2 ?? 16, 16);
  });

  it("reports a turned room that reaches outside the origin", () => {
    // A 4 x 4 room at the origin, turned 45 degrees, reaches x = -0.83.
    const plan = doc(room("A", 0, 0, 4, 4, 45));
    const issues = validatePreset(plan);
    expect(issues.some((issue) => issue.code === "outside-origin")).toBe(true);
    const square = doc(room("A", 0, 0, 4, 4));
    expect(
      validatePreset(square).some((issue) => issue.code === "outside-origin"),
    ).toBe(false);
  });
});
