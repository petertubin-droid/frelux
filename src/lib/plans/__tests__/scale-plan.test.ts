/**
 * Resizing a whole plan (2026-12-13).
 *
 * A drawing is resized as a whole when the plot is bigger or the brief changes,
 * so the studio has to scale a floor without wrecking it: rooms keep their
 * shape and their places relative to each other, a door stays the width a door
 * is, and nothing lands under the size a room can be built at. These pin that,
 * and the outdoor spaces the studio can now add in one press.
 */
import { describe, expect, it } from "vitest";
import {
  OUTDOOR_SPACE_SIZE_M,
  OUTDOOR_SPACE_TYPES,
  PRESET_MIN_SERVICE_ROOM_M,
  addOpening,
  addRoom,
  emptyPreset,
  minSideForRoom,
  roomOpenings,
  scaleFloorPlan,
  type PresetDocument,
} from "../preset-document";

function twoRooms(): PresetDocument {
  let doc = emptyPreset("Scale");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 3.6, h: 3 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 3.6, y: 0, w: 3, h: 3 });
  return doc;
}

const room = (doc: PresetDocument, id: string) =>
  doc.rooms.find((entry) => entry.id === id)!;

describe("scaling a floor's plan", () => {
  it("enlarges every room and keeps the plan's shape", () => {
    const before = twoRooms();
    const after = scaleFloorPlan(before, 0, 1.1);

    // Each room grows by the factor, to the drawing grid.
    expect(room(after, "a").w).toBe(3.95); // 3.6 × 1.1 = 3.96, drawn to 50 mm
    expect(room(after, "a").h).toBe(3.3);
    expect(room(after, "b").x).toBe(3.95); // the second room still starts where the first ends
    expect(room(after, "b").w).toBe(3.3);

    // The plan as a whole is about a tenth bigger on both sides.
    const width = (doc: PresetDocument) =>
      Math.max(...doc.rooms.map((entry) => entry.x + entry.w)) -
      Math.min(...doc.rooms.map((entry) => entry.x));
    expect(width(after)).toBeGreaterThan(width(before));
    expect(Math.abs(width(after) / width(before) - 1.1)).toBeLessThan(0.02);
  });

  it("shrinks a plan without letting a room fall under its smallest side", () => {
    let doc = emptyPreset("Shrink");
    doc = addRoom(doc, {
      id: "c",
      name: "Balcony",
      spaceType: "balcony",
      x: 0,
      y: 0,
      w: 3,
      h: 1.2,
    });
    const after = scaleFloorPlan(doc, 0, 0.2);
    const balcony = room(after, "c");
    // 3 × 0.2 = 0.6 m and 1.2 × 0.2 = 0.24 m, both under what can be built,
    // so the space is held at the smallest side a service space may have.
    expect(balcony.w).toBe(PRESET_MIN_SERVICE_ROOM_M);
    expect(balcony.h).toBe(PRESET_MIN_SERVICE_ROOM_M);
  });

  it("keeps an opening's share of its wall and the width a door is", () => {
    let doc = emptyPreset("Openings");
    doc = addRoom(doc, {
      id: "a",
      name: "Living",
      x: 0,
      y: 0,
      w: 3.6,
      h: 3,
      doors: 0,
      windows: 0,
    });
    doc = addOpening(doc, "a", {
      category: "internal_door",
      wall: "south",
      widthMm: 900,
      offsetMm: 1350,
    });
    const before = roomOpenings(room(doc, "a"))[0];
    const after = scaleFloorPlan(doc, 0, 1.2);
    const door = roomOpenings(room(after, "a"))[0];

    // The wall grew from 3600 mm to 4300 mm, so the middle of it moved with it.
    expect(room(after, "a").w).toBe(4.3);
    expect(door.offsetMm).toBe(Math.round(before.offsetMm * 1.2));
    // A 900 mm door is still a 900 mm door.
    expect(door.widthMm).toBe(900);
  });

  it("holds an opening at the end of a wall that got shorter", () => {
    let doc = emptyPreset("Short");
    doc = addRoom(doc, {
      id: "a",
      name: "Study",
      x: 0,
      y: 0,
      w: 3,
      h: 3,
      doors: 0,
      windows: 0,
    });
    doc = addOpening(doc, "a", {
      category: "internal_door",
      wall: "south",
      widthMm: 900,
      offsetMm: 2100,
    });
    const after = scaleFloorPlan(doc, 0, 0.5);
    const door = roomOpenings(room(after, "a"))[0];
    expect(room(after, "a").w).toBe(1.5);
    // 2100 × 0.5 = 1050, but only 1500 - 900 = 600 mm of wall is left for it.
    expect(door.offsetMm).toBe(600);
  });

  it("leaves the other floors alone", () => {
    let doc = twoRooms();
    doc = addRoom(doc, {
      id: "up",
      name: "Bedroom",
      x: 0,
      y: 0,
      w: 3,
      h: 3,
      floor: 1,
    });
    const after = scaleFloorPlan(doc, 1, 1.5);
    expect(room(after, "up").w).toBe(4.5);
    expect(room(after, "a").w).toBe(3.6);
    expect(room(after, "b").x).toBe(3.6);
  });

  it("returns the drawing untouched when there is nothing to do", () => {
    const doc = twoRooms();
    expect(scaleFloorPlan(doc, 0, 1)).toBe(doc);
    expect(scaleFloorPlan(doc, 0, 0)).toBe(doc);
    expect(scaleFloorPlan(doc, 0, -2)).toBe(doc);
    expect(scaleFloorPlan(doc, 0, Number.NaN)).toBe(doc);
    // A floor with no rooms has no plan to resize.
    expect(scaleFloorPlan(doc, 3, 1.1)).toBe(doc);
  });

  it("scales to the grid the caller draws on", () => {
    const doc = twoRooms();
    // An inch, for a market that draws in feet.
    const after = scaleFloorPlan(doc, 0, 1.1, 0.0254);
    expect(room(after, "a").w).toBe(3.962); // 3.96 m, to the nearest inch
  });
});

describe("the outdoor spaces a plan needs", () => {
  it("gives every one a size that can be built and drawn", () => {
    for (const type of OUTDOOR_SPACE_TYPES) {
      const size = OUTDOOR_SPACE_SIZE_M[type];
      expect(size, type).toBeDefined();
      const smallest = minSideForRoom({ spaceType: type });
      expect(size.w, type).toBeGreaterThanOrEqual(smallest);
      expect(size.h, type).toBeGreaterThanOrEqual(smallest);
      // On the 50 mm drawing grid, so a placed space is already in the drawing.
      expect(Math.round(size.w * 20), type).toBeCloseTo(size.w * 20, 6);
      expect(Math.round(size.h * 20), type).toBeCloseTo(size.h * 20, 6);
    }
  });

  it("treats them as service spaces, with the smaller minimum", () => {
    for (const type of OUTDOOR_SPACE_TYPES) {
      expect(minSideForRoom({ spaceType: type }), type).toBe(
        PRESET_MIN_SERVICE_ROOM_M,
      );
    }
  });
});
