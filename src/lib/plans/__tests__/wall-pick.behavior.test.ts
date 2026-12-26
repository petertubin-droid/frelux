/**
 * Tap a wall, choose a door or window, and it goes where the finger was.
 * Figures worked by hand: room "a" is 4 m × 3 m at the origin; the hand-drawn
 * wall runs 6 m east along y = 5.
 */
import { describe, expect, it } from "vitest";
import {
  addRoom,
  emptyPreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { addWall, addWallOpening } from "@/lib/plans/partition-walls";
import {
  centredOffsetMm,
  pickWallPoint,
  placeOpeningAtPick,
  pointOnRoomWall,
} from "@/lib/plans/wall-pick";

function plan(): PresetDocument {
  let doc = emptyPreset("Test");
  doc = addRoom(doc, { id: "a", name: "Living", x: 0, y: 0, w: 4, h: 3 });
  doc = { ...doc, rooms: [{ ...doc.rooms[0], doors: 0, windows: 0, openings: [] }] };
  return addWall(doc, { x: 0, y: 5 }, { x: 6, y: 5 });
}
const opts = (doc: PresetDocument, mode: "section" | "opening" = "opening") => ({
  mode,
  rooms: doc.rooms,
  walls: doc.partitions ?? [],
  toleranceM: 0.3,
});

describe("reading a tap", () => {
  it("finds the room wall, on the 50 mm step, from its start corner", () => {
    const pick = pickWallPoint({ x: 2.03, y: -0.1 }, opts(plan()));
    expect(pick).toMatchObject({
      kind: "room",
      roomId: "a",
      wall: "north",
      offsetMm: 2050,
      wallLengthMm: 4000,
      point: { x: 2.05, y: 0 },
    });
    const east = pickWallPoint({ x: 4.1, y: 0.72 }, opts(plan()));
    expect(east).toMatchObject({ wall: "east", offsetMm: 700, wallLengthMm: 3000 });
  });

  it("finds a hand-drawn wall and ignores a tap out of reach", () => {
    const doc = plan();
    expect(pickWallPoint({ x: 1.26, y: 5.2 }, opts(doc))).toMatchObject({
      kind: "partition",
      wallId: "wall-1",
      offsetMm: 1250,
      point: { x: 1.25, y: 5 },
    });
    expect(pickWallPoint({ x: 2, y: 4 }, opts(doc))).toBeNull();
  });

  it("in section mode picks only hand-drawn walls, snapped as cuts", () => {
    const doc = plan();
    expect(pickWallPoint({ x: 2, y: 0.05 }, opts(doc, "section"))).toBeNull();
    expect(pickWallPoint({ x: 0.2, y: 5 }, opts(doc, "section"))).toMatchObject({
      offsetMm: 0,
    });
  });

  it("reads a turned room in its own frame", () => {
    const base = plan();
    const doc = {
      ...base,
      rooms: [{ ...base.rooms[0], rotationDeg: 90 }],
    };
    // (2, 0) turned 90° round the centre (2, 1.5) is (3.5, 1.5).
    expect(pointOnRoomWall(doc.rooms[0], "north", 2000)).toEqual({ x: 3.5, y: 1.5 });
    expect(pickWallPoint({ x: 3.56, y: 1.5 }, opts(doc))).toMatchObject({
      kind: "room",
      wall: "north",
      offsetMm: 2000,
      point: { x: 3.5, y: 1.5 },
    });
  });
});

describe("placing", () => {
  it("centres the opening on the tap, held inside the wall", () => {
    expect(centredOffsetMm(2050, 900, 4000)).toBe(1600);
    expect(centredOffsetMm(100, 900, 4000)).toBe(0);
    expect(centredOffsetMm(3900, 900, 4000)).toBe(3100);
  });

  it("puts a sliding window on the room wall where it was tapped", () => {
    const doc = plan();
    const pick = pickWallPoint({ x: 2.03, y: -0.1 }, opts(doc))!;
    const result = placeOpeningAtPick(doc, pick, {
      category: "window",
      style: "sliding",
      widthMm: 1500,
      heightMm: 1200,
      sillMm: 900,
    }, "NG");
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const opening = result.document.rooms[0].openings!.find(
      (o) => o.id === result.openingId,
    )!;
    // 2050 − 1500 / 2 = 1300.
    expect(opening).toMatchObject({
      category: "window",
      wall: "north",
      style: "sliding",
      widthMm: 1500,
      heightMm: 1200,
      sillMm: 900,
      offsetMm: 1300,
    });
    expect(result.slid).toBe(false);
  });

  it("puts a door on a hand-drawn wall with its style and schedule name", () => {
    const doc = plan();
    const pick = pickWallPoint({ x: 3, y: 5.1 }, opts(doc))!;
    const result = placeOpeningAtPick(doc, pick, {
      category: "internal_door",
      style: "double",
      widthMm: 1500,
      heightMm: 2100,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const opening = result.document.partitions![0].openings![0];
    expect(opening).toMatchObject({
      category: "door",
      style: "double",
      label: "Double door",
      widthMm: 1500,
      offsetMm: 2250,
    });
  });

  it("slides off a door already there and says so", () => {
    const doc = addWallOpening(plan(), "wall-1", {
      category: "door",
      widthMm: 900,
      offsetMm: 2600,
    });
    const pick = pickWallPoint({ x: 3, y: 5 }, opts(doc))!;
    const result = placeOpeningAtPick(doc, pick, {
      category: "window",
      widthMm: 1000,
      heightMm: 1200,
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.slid).toBe(true);
      const offsets = result.document.partitions![0].openings!.map((o) => [
        o.offsetMm,
        o.offsetMm + o.widthMm,
      ]);
      // No two openings overlap.
      expect(offsets[1][0] >= offsets[0][1] || offsets[1][1] <= offsets[0][0]).toBe(true);
    }
  });

  it("refuses what cannot be built, leaving the plan alone", () => {
    const doc = plan();
    const pick = pickWallPoint({ x: 4.1, y: 1.5 }, opts(doc))!;
    expect(
      placeOpeningAtPick(doc, pick, { category: "window", widthMm: 3500, heightMm: 1200 }),
    ).toMatchObject({ ok: false, reason: expect.stringMatching(/wider than this 3000 mm wall/) });
    expect(
      placeOpeningAtPick(doc, pick, { category: "internal_door", style: "sliding", widthMm: 900, heightMm: 2100 }),
    ).toMatchObject({ ok: false, reason: expect.stringMatching(/at least 1200 mm/) });
    expect(
      placeOpeningAtPick(doc, pick, { category: "window", style: "double", widthMm: 900, heightMm: 1200 }),
    ).toMatchObject({ ok: false });
    expect(
      placeOpeningAtPick(doc, pick, { category: "window", widthMm: 200, heightMm: 1200 }),
    ).toMatchObject({ ok: false });
    expect(
      placeOpeningAtPick(doc, pick, { category: "window", widthMm: 900, heightMm: 2400, sillMm: 900 }),
    ).toMatchObject({ ok: false, reason: expect.stringMatching(/3 m storey/) });
  });
});
