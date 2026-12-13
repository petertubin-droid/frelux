import { describe, expect, it } from "vitest";
import {
  addOpening,
  addRoom,
  emptyPreset,
  setRoomRect,
  validatePreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import {
  duplicateRoom,
  nudgeRoom,
  resizeFromHandle,
  resizeRoomBy,
  roomsWithErrors,
  setCeilingOnFloor,
} from "@/lib/plans/room-edit";

const start = { x: 2, y: 2, w: 4, h: 3 };

function seed(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 4 });
  doc = addRoom(doc, { id: "b", name: "Kitchen", x: 4, y: 0, w: 3, h: 4 });
  return doc;
}

describe("resizeFromHandle: the edge you did not touch stays put", () => {
  it("east and south grips grow from the left and top", () => {
    expect(resizeFromHandle(start, "e", 1, 0, 1.5)).toEqual({
      x: 2,
      y: 2,
      w: 5,
      h: 3,
    });
    expect(resizeFromHandle(start, "s", 0, 0.5, 1.5)).toEqual({
      x: 2,
      y: 2,
      w: 4,
      h: 3.5,
    });
  });

  it("west and north grips keep the right and bottom edges", () => {
    const west = resizeFromHandle(start, "w", -1, 0, 1.5);
    expect(west.x + west.w).toBeCloseTo(6);
    expect(west).toMatchObject({ x: 1, w: 5 });
    const north = resizeFromHandle(start, "n", 0, 1, 1.5);
    expect(north.y + north.h).toBeCloseTo(5);
    expect(north).toMatchObject({ y: 3, h: 2 });
  });

  it("stops at the minimum instead of sliding the room", () => {
    // Dragging the left edge 10 m to the right of a 4 m room.
    const west = resizeFromHandle(start, "w", 10, 0, 1.5);
    expect(west.w).toBeCloseTo(1.5);
    expect(west.x + west.w).toBeCloseTo(6);
    const nw = resizeFromHandle(start, "nw", 10, 10, 1.5);
    expect(nw.x + nw.w).toBeCloseTo(6);
    expect(nw.y + nw.h).toBeCloseTo(5);
  });

  it("stops at the board origin", () => {
    const west = resizeFromHandle(start, "w", -10, 0, 1.5);
    expect(west.x).toBe(0);
    expect(west.w).toBeCloseTo(6);
    const north = resizeFromHandle(start, "n", 0, -10, 1.5);
    expect(north.y).toBe(0);
    expect(north.h).toBeCloseTo(5);
  });

  it("goes past the origin when the board asks, and keeps the far edge", () => {
    const west = resizeFromHandle(
      start,
      "w",
      -3,
      0,
      1.5,
      undefined,
      undefined,
      true,
    );
    expect(west.x).toBe(-1);
    expect(west.x + west.w).toBeCloseTo(6);
    const north = resizeFromHandle(
      start,
      "n",
      0,
      -2.5,
      1.5,
      undefined,
      undefined,
      true,
    );
    expect(north.y).toBe(-0.5);
    expect(north.y + north.h).toBeCloseTo(5);
  });

  it("holds the single-room maximum", () => {
    expect(resizeFromHandle(start, "e", 100, 0, 1.5).w).toBe(30);
  });

  it("corner grips change both sides", () => {
    expect(resizeFromHandle(start, "se", 1, 1, 1.5)).toEqual({
      x: 2,
      y: 2,
      w: 5,
      h: 4,
    });
    expect(resizeFromHandle(start, "ne", 1, -1, 1.5)).toEqual({
      x: 2,
      y: 1,
      w: 5,
      h: 4,
    });
    expect(resizeFromHandle(start, "sw", -1, 1, 1.5)).toEqual({
      x: 1,
      y: 2,
      w: 5,
      h: 4,
    });
  });

  it("snaps to the 50 mm grid", () => {
    const rect = resizeFromHandle(start, "e", 0.37, 0, 1.5);
    expect(rect.w).toBeCloseTo(4.35);
  });
});

describe("nudging and stepping a room", () => {
  it("moves by a grid step", () => {
    let doc = seed();
    doc = nudgeRoom(doc, "b", 0.05, 0);
    expect(doc.rooms[1].x).toBeCloseTo(4.05);
    expect(nudgeRoom(doc, "b", 0, 0)).toBe(doc);
  });

  it("past the origin, steps the rest of the plan the other way", () => {
    // The room at the plan's left edge used to refuse to go further left.
    const doc = nudgeRoom(seed(), "a", -0.05, 0);
    const [a, b] = doc.rooms;
    expect(a.x).toBe(0);
    expect(b.x).toBeCloseTo(4.05);
    // The two rooms are now 50 mm further apart, as the step asked.
    expect(b.x - a.x).toBeCloseTo(4.05);
    expect(validatePreset(doc).some((i) => i.code === "outside-origin")).toBe(
      false,
    );
  });

  it("steps the size and refuses to go below the room's minimum", () => {
    let doc = seed();
    doc = resizeRoomBy(doc, "a", 0.1, -0.1);
    expect(doc.rooms[0].w).toBeCloseTo(4.1);
    expect(doc.rooms[0].h).toBeCloseTo(3.9);
    const tiny = setRoomRect(doc, "a", { w: 1.5 });
    expect(resizeRoomBy(tiny, "a", -0.05, 0)).toBe(tiny);
  });
});

describe("duplicating a room", () => {
  it("lands clear of the plan, with its own ids", () => {
    let doc = seed();
    doc = addOpening(doc, "a", { category: "window", wall: "north" }, "NG");
    const result = duplicateRoom(doc, "a");
    expect(result.roomId).not.toBeNull();
    const copy = result.document.rooms.find((r) => r.id === result.roomId)!;
    expect(copy.name).toBe("Living copy");
    expect(copy.x).toBeCloseTo(7);
    const original = result.document.rooms.find((r) => r.id === "a")!;
    const originalIds = new Set(original.openings!.map((o) => o.id));
    expect(copy.openings!.length).toBe(original.openings!.length);
    for (const opening of copy.openings!) {
      expect(originalIds.has(opening.id)).toBe(false);
    }
    expect(
      validatePreset(result.document).filter((i) => i.code === "overlap"),
    ).toHaveLength(0);
  });

  it("stays clear when the plan edge is off the metric grid", () => {
    // 12 ft 3 in typed in feet is 3.7338 m: rounding to the nearest 50 mm line
    // (3.75) is fine, but 3.7212 m would round down to 3.70, inside the room.
    let doc = emptyPreset("Feet");
    doc = addRoom(doc, { id: "f", name: "Den", x: 0, y: 0, w: 3.7, h: 3 });
    // Sizes typed in feet snap to whole inches, not to the 50 mm grid.
    doc = { ...doc, rooms: [{ ...doc.rooms[0], w: 3.7212 }] };
    const result = duplicateRoom(doc, "f");
    const copy = result.document.rooms.find((r) => r.id === result.roomId)!;
    expect(copy.x).toBeGreaterThanOrEqual(3.7212);
    expect(copy.x).toBeCloseTo(3.75);
    expect(
      validatePreset(result.document).filter((i) => i.code === "overlap"),
    ).toHaveLength(0);
  });

  it("does nothing for an unknown room", () => {
    const doc = seed();
    expect(duplicateRoom(doc, "nope")).toEqual({ document: doc, roomId: null });
  });
});

describe("openings follow a resized room", () => {
  it("pulls a window back onto a wall that was shortened", () => {
    let doc = seed();
    doc = addOpening(
      doc,
      "a",
      { category: "window", wall: "north", widthMm: 1200, offsetMm: 2800 },
      "NG",
    );
    const placedId =
      doc.rooms[0].openings![doc.rooms[0].openings!.length - 1].id;
    expect(
      doc.rooms[0].openings![doc.rooms[0].openings!.length - 1].offsetMm,
    ).toBe(2800);
    doc = setRoomRect(doc, "a", { w: 3 });
    const moved = doc.rooms[0].openings!.find((o) => o.id === placedId)!;
    expect(moved.offsetMm).toBe(1800);
    for (const opening of doc.rooms[0].openings!) {
      const wallMm =
        opening.wall === "north" || opening.wall === "south" ? 3000 : 4000;
      expect(opening.offsetMm + opening.widthMm).toBeLessThanOrEqual(
        Math.max(wallMm, opening.widthMm),
      );
    }
  });
});

describe("one ceiling for a floor", () => {
  it("sets every room on the floor and is held to the limits", () => {
    let doc = seed();
    doc = setCeilingOnFloor(doc, 0, 2.7);
    expect(doc.rooms.map((r) => r.ceilingM)).toEqual([2.7, 2.7]);
    expect(setCeilingOnFloor(doc, 0, 2.7)).toBe(doc);
    expect(setCeilingOnFloor(doc, 0, 1).rooms[0].ceilingM).toBe(2);
  });
});

describe("rooms named by an error", () => {
  it("collects overlapping rooms", () => {
    const doc = setRoomRect(seed(), "b", { x: 3 });
    expect([...roomsWithErrors(validatePreset(doc))].sort()).toEqual([
      "a",
      "b",
    ]);
    expect(roomsWithErrors(validatePreset(seed())).size).toBe(0);
  });

  it("holds the anchor on a room that sits off the metric grid", () => {
    // A room typed in feet is off the 50 mm grid. Snapping the dragged edge and
    // the size independently moved the wall nobody touched: 30 mm on the west
    // grip, 10 mm on the north grip.
    const west = { x: 3.07, y: 1.0, w: 1.96, h: 3.0 };
    const afterWest = resizeFromHandle(west, "w", -0.2, 0, 1.0);
    expect(afterWest.x + afterWest.w).toBeCloseTo(west.x + west.w, 3);

    const north = { x: 1.0, y: 2.03, w: 3.0, h: 1.96 };
    const afterNorth = resizeFromHandle(north, "n", 0, -0.2, 1.0);
    expect(afterNorth.y + afterNorth.h).toBeCloseTo(north.y + north.h, 3);
  });

  it("never slides the room sideways to satisfy a minimum", () => {
    const start = { x: 2.0, y: 1.0, w: 3.0, h: 3.0 };
    const squeezed = resizeFromHandle(start, "w", 5, 0, 1.5);
    expect(squeezed.w).toBeCloseTo(1.5);
    expect(squeezed.x + squeezed.w).toBeCloseTo(start.x + start.w);
  });
});
