import { describe, expect, it } from "vitest";
import {
  addOpening,
  addRoom,
  emptyPreset,
  freeOffsetOnWall,
  nearestFreeOffset,
  roomOpenings,
  setRoomRect,
  type PresetOpening,
} from "@/lib/plans/preset-document";

const opening = (
  offsetMm: number,
  widthMm: number,
  wall: PresetOpening["wall"] = "south",
): PresetOpening => ({
  id: `o-${offsetMm}-${wall}`,
  category: "window",
  widthMm,
  heightMm: 1200,
  sillMm: 900,
  count: 1,
  wall,
  offsetMm,
});

describe("nearestFreeOffset: a dropped opening lands where pointed, or the nearest free stretch", () => {
  it("lands exactly where it was pointed on an empty wall", () => {
    expect(nearestFreeOffset([], "south", 900, 4000, 1200)).toBe(1200);
  });

  it("is held inside the wall at both ends", () => {
    expect(nearestFreeOffset([], "south", 900, 4000, -300)).toBe(0);
    expect(nearestFreeOffset([], "south", 900, 4000, 3800)).toBe(3100);
  });

  it("slides off an opening it would overlap, to the closer side", () => {
    const taken = [opening(1000, 1200)]; // 1000..2200
    // Wanted 1500..2400 overlaps; left gap 0..1000 puts it at 100, right gap
    // 2200..4000 puts it at 2200. 2200 is nearer to 1500 than 100 is.
    expect(nearestFreeOffset(taken, "south", 900, 4000, 1500)).toBe(2200);
    expect(nearestFreeOffset(taken, "south", 900, 4000, 900)).toBe(100);
  });

  it("ignores openings on other walls", () => {
    expect(
      nearestFreeOffset([opening(0, 4000, "north")], "south", 900, 4000, 500),
    ).toBe(500);
  });

  it("returns null when no stretch of the wall is wide enough", () => {
    const taken = [opening(0, 1800), opening(2400, 1600)]; // gap of 600
    expect(nearestFreeOffset(taken, "south", 900, 4000, 1900)).toBeNull();
    expect(nearestFreeOffset([], "south", 900, 800, 0)).toBeNull();
  });

  it("never returns a place that overlaps an existing opening", () => {
    const taken = [opening(300, 900), opening(2000, 600), opening(3300, 500)];
    for (let wanted = -500; wanted <= 4500; wanted += 50) {
      const at = nearestFreeOffset(taken, "south", 700, 4000, wanted);
      if (at === null) continue;
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at + 700).toBeLessThanOrEqual(4000);
      for (const entry of taken) {
        const overlaps =
          at < entry.offsetMm + entry.widthMm && entry.offsetMm < at + 700;
        expect(overlaps).toBe(false);
      }
    }
  });
});

describe("freeOffsetOnWall: counted doors and windows are respected", () => {
  it("does not land on the door a room only holds as a count", () => {
    const doc = addRoom(emptyPreset("T"), {
      id: "r",
      x: 0,
      y: 0,
      w: 4,
      h: 3,
      doors: 1,
      windows: 0,
    });
    const room = doc.rooms[0];
    // The counted door is carried onto the south wall from 0 when the first
    // opening is placed; a window pointed at 0 must go beside it.
    const at = freeOffsetOnWall(room, "south", 900, 0, "NG");
    expect(at).not.toBeNull();
    const placed = addOpening(
      doc,
      "r",
      { category: "window", wall: "south", widthMm: 900, offsetMm: at! },
      "NG",
    );
    const onSouth = roomOpenings(placed.rooms[0]).filter(
      (o) => o.wall === "south",
    );
    expect(onSouth).toHaveLength(2);
    const [a, b] = onSouth.sort((x, y) => x.offsetMm - y.offsetMm);
    expect(a.offsetMm + a.widthMm).toBeLessThanOrEqual(b.offsetMm);
  });
});

describe("setRoomRect: an edit that changes nothing is not an edit", () => {
  it("hands back the same document when the room ends where it started", () => {
    const doc = addRoom(emptyPreset("T"), { id: "r", x: 1, y: 1, w: 4, h: 3 });
    expect(setRoomRect(doc, "r", { x: 1, y: 1 })).toBe(doc);
    expect(setRoomRect(doc, "missing", { x: 5 })).toBe(doc);
    const moved = setRoomRect(doc, "r", { x: 2 });
    expect(moved).not.toBe(doc);
    expect(moved.rooms[0].x).toBe(2);
  });
});
