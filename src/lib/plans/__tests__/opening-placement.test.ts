/**
 * Placing doors and windows on a room, and drawing the ones a room is only
 * counted with (2026-12-21).
 *
 * The bug: a window could be "added" without anything new on the drawing.
 * Counted openings (a new room's 1 door and 1 window, or "Windows 3" typed in)
 * were priced but never drawn, and a window placed on a full wall went in at
 * 0 mm on top of what was there. Every figure here is worked by hand from a
 * NG room 3.6 m × 3.0 m (north and south walls 3600 mm, east and west 3000 mm)
 * and the NG window of 1200 mm.
 */
import { describe, expect, it } from "vitest";
import {
  addOpening,
  addRoom,
  countedOpenings,
  drawnOpenings,
  emptyPreset,
  placeOpening,
  roomOpenings,
  type PresetDocument,
} from "../preset-document";
import { planSheet } from "../plan-sheet";
import { openingDefaultsForMarket } from "@/lib/estimation/openings";

const ID = "r1";
const withRoom = (doors: number, windows: number): PresetDocument =>
  addRoom(emptyPreset("Test", "NG"), {
    id: ID,
    name: "Bedroom",
    x: 0,
    y: 0,
    w: 3.6,
    h: 3.0,
    doors,
    windows,
  });
const roomOf = (doc: PresetDocument) => doc.rooms.find((r) => r.id === ID)!;
const windowsOn = (doc: PresetDocument, wall: string) =>
  roomOpenings(roomOf(doc))
    .filter((o) => o.category === "window" && o.wall === wall)
    .map((o) => o.offsetMm)
    .sort((a, b) => a - b);

describe("the NG sizes these figures assume", () => {
  it("window 1200 mm, internal door 900 mm or less", () => {
    const sizes = openingDefaultsForMarket("NG");
    expect(sizes.window.widthMm).toBe(1200);
    expect(sizes.internal_door.widthMm).toBeLessThanOrEqual(1200);
  });
});

describe("placing a window on a wall that is full", () => {
  it("fills the north wall 0, 1200, 2400, then goes round to the east wall", () => {
    let doc = withRoom(0, 0);
    for (let i = 0; i < 3; i += 1) {
      doc = addOpening(doc, ID, { category: "window", wall: "north" }, "NG");
    }
    // 3 × 1200 = 3600: the north wall is exactly full.
    expect(windowsOn(doc, "north")).toEqual([0, 1200, 2400]);
    const fourth = placeOpening(
      doc,
      ID,
      { category: "window", wall: "north" },
      "NG",
    );
    // Regression: this went in at 0 mm on the north wall, on top of the first.
    expect(fourth.placed?.wall).toBe("east");
    expect(fourth.placed?.offsetMm).toBe(0);
    expect(fourth.movedWall).toBe(true);
    expect(windowsOn(fourth.document, "north")).toEqual([0, 1200, 2400]);
    expect(roomOf(fourth.document).windows).toBe(4);
  });

  it("takes 10 windows (3 + 2 + 3 + 2) and leaves the plan alone on the 11th", () => {
    let doc = withRoom(0, 0);
    for (let i = 0; i < 10; i += 1) {
      const step = placeOpening(
        doc,
        ID,
        { category: "window", wall: "north" },
        "NG",
      );
      expect(step.placed).not.toBeNull();
      doc = step.document;
    }
    // north 3600 / 1200 = 3, east 3000 / 1200 = 2, south 3, west 2.
    expect(windowsOn(doc, "north")).toHaveLength(3);
    expect(windowsOn(doc, "east")).toEqual([0, 1200]);
    expect(windowsOn(doc, "south")).toHaveLength(3);
    expect(windowsOn(doc, "west")).toEqual([0, 1200]);
    const eleventh = placeOpening(
      doc,
      ID,
      { category: "window", wall: "north" },
      "NG",
    );
    expect(eleventh.placed).toBeNull();
    expect(eleventh.document).toBe(doc);
    expect(roomOf(doc).windows).toBe(10);
  });

  it("slides a window asked for at a taken spot to the first gap on that wall", () => {
    let doc = withRoom(0, 0);
    doc = addOpening(
      doc,
      ID,
      { category: "window", wall: "north", offsetMm: 1200 },
      "NG",
    );
    const again = placeOpening(
      doc,
      ID,
      { category: "window", wall: "north", offsetMm: 1200 },
      "NG",
    );
    // 1200-2400 is taken; the first 1200 mm gap is 0-1200.
    expect(again.slid).toBe(true);
    expect(again.placed?.offsetMm).toBe(0);
    expect(windowsOn(again.document, "north")).toEqual([0, 1200]);
  });

  it("keeps a free position exactly where it was asked for", () => {
    const doc = withRoom(0, 0);
    const placed = placeOpening(
      doc,
      ID,
      { category: "window", wall: "north", offsetMm: 1200 },
      "NG",
    );
    expect(placed.slid).toBe(false);
    expect(placed.movedWall).toBe(false);
    expect(placed.placed?.offsetMm).toBe(1200);
  });

  it("a window wider than the wall is refused, not drawn hanging off it", () => {
    const doc = withRoom(0, 0);
    const wide = placeOpening(
      doc,
      ID,
      { category: "window", wall: "east", widthMm: 3200, offsetMm: 0 },
      "NG",
    );
    // East is 3000 mm; 3200 does not fit there.
    expect(wide.placed).toBeNull();
    expect(wide.document).toBe(doc);
  });
});

describe("counted doors and windows are drawn", () => {
  it("a new room's 1 door and 1 window are drawn where placement will put them", () => {
    const doc = withRoom(1, 1);
    const counted = countedOpenings(roomOf(doc), "NG");
    expect(counted.map((o) => [o.category, o.wall, o.offsetMm])).toEqual([
      ["internal_door", "south", 0],
      ["window", "north", 0],
    ]);
    // Same ids every time, so the board does not remount them on each draw.
    expect(countedOpenings(roomOf(doc), "NG").map((o) => o.id)).toEqual(
      counted.map((o) => o.id),
    );
    expect(drawnOpenings(roomOf(doc), "NG")).toEqual(counted);
  });

  it("'Windows 3' draws three windows along the north wall: 0, 1200, 2400", () => {
    const doc = withRoom(0, 3);
    const counted = countedOpenings(roomOf(doc), "NG");
    expect(counted.filter((o) => o.category === "window")).toHaveLength(3);
    expect(counted.map((o) => o.offsetMm)).toEqual([0, 1200, 2400]);
  });

  it("placing the first opening puts the counted ones exactly where they were drawn", () => {
    const doc = withRoom(1, 2);
    const preview = countedOpenings(roomOf(doc), "NG").map((o) => [
      o.category,
      o.wall,
      o.offsetMm,
      o.widthMm,
    ]);
    const next = addOpening(
      doc,
      ID,
      { category: "window", wall: "east" },
      "NG",
    );
    const placed = roomOpenings(roomOf(next)).map((o) => [
      o.category,
      o.wall,
      o.offsetMm,
      o.widthMm,
    ]);
    expect(placed.slice(0, preview.length)).toEqual(preview);
    expect(placed).toHaveLength(preview.length + 1);
    // Once anything is placed, nothing is drawn as counted.
    expect(countedOpenings(roomOf(next), "NG")).toEqual([]);
    expect(roomOf(next).windows).toBe(3);
  });

  it("a room with nothing counted draws nothing", () => {
    expect(countedOpenings(roomOf(withRoom(0, 0)), "NG")).toEqual([]);
  });

  it("the printed sheet draws and counts the counted windows", () => {
    const text = planSheet(withRoom(1, 2), { marketCode: "NG" }).svg;
    // Regression: the title block said "0 doors · 0 windows" under a room
    // priced with 1 door and 2 windows, and the plan showed none.
    expect(text).toContain("1 door · 2 windows");
    expect((text.match(/data-category="window"/g) ?? []).length).toBe(2);
    expect((text.match(/data-category="internal_door"/g) ?? []).length).toBe(1);
  });
});
