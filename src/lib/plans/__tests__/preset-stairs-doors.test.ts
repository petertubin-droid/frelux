/**
 * Staircases and door swings in the plan document (2026-12-12).
 *
 * A storey nobody can reach is not a storey: a plan of more than one floor now
 * says so, a staircase can be added with its stairwell on the floor above, and
 * the flight is sized from the floor-to-floor height. A door keeps the jamb it
 * hangs on and the way it opens through save and load.
 */
import { describe, expect, it } from "vitest";
import {
  addFloor,
  addOpening,
  addRoom,
  addStaircase,
  alignStairAbove,
  emptyPreset,
  floorCount,
  floorOf,
  parsePreset,
  serializePreset,
  setRoomRect,
  stairFlight,
  stairIssues,
  updateOpening,
  validatePreset,
} from "@/lib/plans/preset-document";

const codes = (doc: Parameters<typeof validatePreset>[0]) =>
  validatePreset(doc).map((issue) => issue.code);

function bungalow() {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, {
    id: "living",
    name: "Living",
    spaceType: "living_room",
    x: 0,
    y: 0,
    w: 5,
    h: 4,
  });
  doc = addRoom(doc, {
    id: "bed",
    name: "Bedroom",
    spaceType: "bedroom",
    x: 5,
    y: 0,
    w: 4,
    h: 4,
  });
  return doc;
}

describe("stairFlight", () => {
  it("sizes a 3.15 m floor-to-floor rise to risers no taller than 175 mm", () => {
    const flight = stairFlight(3.15);
    expect(flight.risers).toBe(18);
    expect(flight.riserMm).toBeLessThanOrEqual(175);
    expect(flight.riserMm * flight.risers).toBeCloseTo(3150, 0);
    expect(flight.treads).toBe(17);
    expect(flight.straightRunM).toBeCloseTo(4.25, 3);
    // Two 1 m flights and a gap, 9 treads deep plus a 1 m half landing.
    expect(flight.dogLeg.w).toBeCloseTo(2.1, 3);
    expect(flight.dogLeg.h).toBeCloseTo(3.25, 3);
  });

  it("never draws a riser over the limit, whatever the height", () => {
    for (const height of [2.4, 2.75, 3, 3.3, 3.6, 4.2]) {
      expect(stairFlight(height).riserMm).toBeLessThanOrEqual(175);
    }
  });
});

describe("addStaircase", () => {
  it("adds a stair on the floor drawn and its stairwell on a new floor above", () => {
    const { document, stairId } = addStaircase(bungalow(), 0);
    expect(floorCount(document)).toBe(2);
    const stair = document.rooms.find((room) => room.id === stairId)!;
    expect(stair.spaceType).toBe("staircase");
    expect(floorOf(stair)).toBe(0);
    const above = document.rooms.filter(
      (room) => floorOf(room) === 1 && room.spaceType === "staircase",
    );
    expect(above).toHaveLength(1);
    expect([above[0].x, above[0].y, above[0].w, above[0].h]).toEqual([
      stair.x,
      stair.y,
      stair.w,
      stair.h,
    ]);
    // Clear of the rooms already drawn.
    expect(stair.x).toBeGreaterThanOrEqual(9);
    expect(codes(document)).not.toContain("overlap");
    expect(stairIssues(document)).toEqual([]);
  });

  it("does not draw a second stairwell when one already lines up above", () => {
    const first = addStaircase(bungalow(), 0).document;
    const stair = first.rooms.find(
      (room) => floorOf(room) === 0 && room.spaceType === "staircase",
    )!;
    const again = addStaircase(first, 0, { x: stair.x, y: stair.y }).document;
    expect(
      again.rooms.filter(
        (room) => floorOf(room) === 1 && room.spaceType === "staircase",
      ),
    ).toHaveLength(1);
  });
});

describe("stair checks", () => {
  it("warns when an upper floor has no stair reaching it", () => {
    const doc = addFloor(bungalow());
    expect(floorCount(doc)).toBe(2);
    const issue = validatePreset(doc).find(
      (entry) => entry.code === "no-stair",
    );
    expect(issue?.level).toBe("warning");
    expect(issue?.message).toMatch(/Floor 1 has no staircase/);
  });

  it("says nothing about stairs on a single-storey plan", () => {
    expect(stairIssues(bungalow())).toEqual([]);
  });

  it("flags a stair moved out of line with the floor above, and lines it back up", () => {
    const { document, stairId } = addStaircase(bungalow(), 0);
    const moved = setRoomRect(document, stairId, { x: 0, y: 6 });
    const misaligned = stairIssues(moved).find(
      (issue) => issue.code === "stair-misaligned",
    );
    expect(misaligned?.roomIds).toEqual([stairId]);
    const fixed = alignStairAbove(moved, stairId);
    expect(stairIssues(fixed)).toEqual([]);
    const above = fixed.rooms.find(
      (room) => floorOf(room) === 1 && room.spaceType === "staircase",
    )!;
    expect([above.x, above.y]).toEqual([0, 6]);
  });

  it("flags a stair too small for its flight", () => {
    const { document, stairId } = addStaircase(bungalow(), 0);
    const cramped = setRoomRect(document, stairId, { w: 1.2, h: 1.2 });
    const lined = alignStairAbove(cramped, stairId);
    const issue = stairIssues(lined).find(
      (entry) => entry.code === "stair-too-small",
    );
    expect(issue?.message).toMatch(/risers/);
  });

  it("creates the stairwell above when lining up a stair that has none", () => {
    let doc = bungalow();
    doc = addRoom(doc, {
      id: "s",
      name: "Stair",
      spaceType: "staircase",
      x: 9,
      y: 0,
      w: 2.1,
      h: 3.25,
    });
    const lined = alignStairAbove(doc, "s");
    expect(floorCount(lined)).toBe(2);
    expect(stairIssues(lined)).toEqual([]);
  });
});

describe("door hinge and swing", () => {
  it("survives save and load, and defaults to the near jamb opening inward", () => {
    let doc = bungalow();
    doc = addOpening(
      doc,
      "living",
      { category: "internal_door", wall: "south" },
      "NG",
    );
    const opening = doc.rooms.find((room) => room.id === "living")!
      .openings![0];
    expect(opening.hinge).toBeUndefined();
    expect(opening.swing).toBeUndefined();
    doc = updateOpening(doc, "living", opening.id, {
      hinge: "end",
      swing: "out",
    });
    const reloaded = parsePreset(serializePreset(doc));
    expect(reloaded).not.toBeNull();
    const back = reloaded!.rooms.find((room) => room.name === "Living")!
      .openings![0];
    expect(back.hinge).toBe("end");
    expect(back.swing).toBe("out");
  });
});
