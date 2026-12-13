/**
 * Wall handles and their labels on the board (2026-12-13).
 *
 * The handle at the middle of an outer wall sat exactly on a selected room's
 * edge grip and, drawn on top, took the press meant for the grip. Its length
 * label sat under the handle too.
 */
import { describe, expect, it } from "vitest";
import {
  gripCentres,
  outwardSide,
  placeSegmentHandle,
  pointAlong,
} from "@/lib/plans/board-handles";
import { outlineOf, type PresetRoom } from "@/lib/plans/preset-document";

const room = (id: string, x: number, y: number, w: number, h: number) =>
  ({ id, name: id, spaceType: "bedroom", x, y, w, h }) as PresetRoom;

const pair = [room("a", 0, 0, 4, 3), room("b", 4, 0, 4, 3)];

describe("gripCentres", () => {
  it("gives the four corners and four mid-sides, not the middle", () => {
    const points = gripCentres({ x: 0, y: 0, w: 4, h: 2 });
    expect(points).toHaveLength(8);
    expect(points).toContainEqual({ x: 2, y: 0 });
    expect(points).toContainEqual({ x: 4, y: 1 });
    expect(points).not.toContainEqual({ x: 2, y: 1 });
  });
});

describe("placeSegmentHandle", () => {
  const outline = outlineOf(pair);
  const north = outline.segments.find(
    (s) => s.axis === "horizontal" && s.at === 0 && s.start >= 4 - 1e-9,
  )!;

  it("puts the handle at the middle when nothing is selected", () => {
    expect(placeSegmentHandle(north, [], 0.5)).toEqual(pointAlong(north, 0.5));
  });

  it("steps the handle along the wall, clear of every grip", () => {
    const grips = gripCentres(pair[1]);
    const clearance = 0.6;
    const at = placeSegmentHandle(north, grips, clearance)!;
    expect(at).not.toBeNull();
    expect(at.y).toBe(0);
    expect(at.x).toBeGreaterThanOrEqual(north.start);
    expect(at.x).toBeLessThanOrEqual(north.end);
    for (const g of grips) {
      expect(Math.hypot(g.x - at.x, g.y - at.y)).toBeGreaterThanOrEqual(
        clearance,
      );
    }
  });

  it("gives up on a wall too short to clear the grips", () => {
    const tiny = outlineOf([room("s", 0, 0, 1, 1)]).segments[0];
    expect(
      placeSegmentHandle(tiny, gripCentres(room("s", 0, 0, 1, 1)), 0.4),
    ).toBeNull();
  });

  it("hides a wall's handle only where the selected room's own grip moves that wall", () => {
    // 3.6 × 3 m rooms, the size a bedroom is drawn at, with a 0.8 m clearance:
    // the grip half plus the wall handle's finger-wide target.
    const rooms = [room("a", 0, 0, 3.6, 3), room("b", 3.6, 0, 3.6, 3)];
    const b = rooms[1];
    const grips = gripCentres(b);
    const hidden = outlineOf(rooms).segments.filter(
      (segment) => placeSegmentHandle(segment, grips, 0.8) === null,
    );
    // The 3 m east wall is too short to clear three grips, and it is wholly
    // B's east edge, so B's east grip does the same job.
    expect(hidden).toHaveLength(1);
    const [east] = hidden;
    expect(east.axis).toBe("vertical");
    expect(east.at).toBeCloseTo(b.x + b.w);
    expect(east.start).toBeGreaterThanOrEqual(b.y - 1e-9);
    expect(east.end).toBeLessThanOrEqual(b.y + b.h + 1e-9);
  });
});

describe("outwardSide", () => {
  it("points away from the rooms on each wall of a rectangle", () => {
    const segments = outlineOf(pair).segments;
    const west = segments.find((s) => s.axis === "vertical" && s.at === 0)!;
    const east = segments.find((s) => s.axis === "vertical" && s.at === 8)!;
    const top = segments.find((s) => s.axis === "horizontal" && s.at === 0)!;
    const bottom = segments.find((s) => s.axis === "horizontal" && s.at === 3)!;
    expect(outwardSide(west, pair)).toBe(-1);
    expect(outwardSide(east, pair)).toBe(1);
    expect(outwardSide(top, pair)).toBe(-1);
    expect(outwardSide(bottom, pair)).toBe(1);
  });

  it("finds the outside of an L's inner corner, which the old rule got wrong", () => {
    // An L: a long room across the top and one hanging down on the left.
    const l = [room("top", 0, 0, 8, 3), room("leg", 0, 3, 3, 4)];
    const segments = outlineOf(l).segments;
    // The step at y = 3, from x = 3 to 8: outside is below it (+1).
    const step = segments.find(
      (s) => s.axis === "horizontal" && s.at === 3 && s.start >= 3 - 1e-9,
    )!;
    expect(outwardSide(step, l)).toBe(1);
    // The leg's right wall at x = 3: outside is to the right (+1).
    const legRight = segments.find((s) => s.axis === "vertical" && s.at === 3)!;
    expect(outwardSide(legRight, l)).toBe(1);
  });

  it("works for a plan that does not start at the origin", () => {
    const off = [room("o", 2, 2, 4, 4)];
    const west = outlineOf(off).segments.find(
      (s) => s.axis === "vertical" && s.at === 2,
    )!;
    expect(outwardSide(west, off)).toBe(-1);
  });
});
