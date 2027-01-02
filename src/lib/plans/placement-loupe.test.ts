import { describe, expect, it } from "vitest";
import {
  chooseLoupeCorner,
  cornerBox,
  placementLoupeSize,
  placementView,
  PLACEMENT_SPAN_MIN_M,
  roomFootprint,
} from "@/lib/plans/placement-loupe";

const board = { width: 400, height: 400 };

describe("placement loupe framing", () => {
  it("centres a room with a margin on every side", () => {
    const view = placementView({ x: 2, y: 3, w: 4, h: 3 });
    expect(view.w).toBe(view.h);
    expect(view.x + view.w / 2).toBeCloseTo(4, 9);
    expect(view.y + view.h / 2).toBeCloseTo(4.5, 9);
    expect(view.x).toBeLessThanOrEqual(2 - 1.2);
    expect(view.x + view.w).toBeGreaterThanOrEqual(6 + 1.2);
  });

  it("keeps a large room's margin in proportion", () => {
    const view = placementView({ x: 0, y: 0, w: 20, h: 8 });
    expect(view.w).toBeCloseTo(20 + 2 * 20 * 0.35, 9);
  });

  it("never frames a small room tighter than the minimum span", () => {
    const view = placementView({ x: 0, y: 0, w: 0.9, h: 0.9 });
    expect(view.w).toBe(PLACEMENT_SPAN_MIN_M);
  });

  it("measures a turned room by what it covers", () => {
    expect(roomFootprint({ x: 0, y: 0, w: 4, h: 2 }, 90)).toEqual({
      x: 1,
      y: -1,
      w: 2,
      h: 4,
    });
    const diag = roomFootprint({ x: 0, y: 0, w: 2, h: 2 }, 45);
    expect(diag.w).toBeCloseTo(2 * Math.SQRT2, 9);
    expect(roomFootprint({ x: 1, y: 1, w: 3, h: 2 }, 180)).toEqual({
      x: 1,
      y: 1,
      w: 3,
      h: 2,
    });
  });
});

describe("placement loupe corner", () => {
  const pick = (finger: { x: number; y: number }, avoid?: any) =>
    chooseLoupeCorner({ finger, board, size: 150, inset: 8, avoid });

  it("prefers the top left", () => {
    expect(pick({ x: 300, y: 300 })).toBe("top-left");
  });

  it("moves off the finger", () => {
    expect(pick({ x: 60, y: 60 })).toBe("top-right");
  });

  it("moves off the room too", () => {
    const room = { left: 20, top: 20, width: 80, height: 80 };
    expect(pick({ x: 200, y: 300 }, room)).toBe("top-right");
  });

  it("goes to the bottom when both top corners are taken", () => {
    const room = { left: 250, top: 20, width: 100, height: 80 };
    expect(pick({ x: 80, y: 80 }, room)).toBe("bottom-left");
  });

  it("keeps clear of the finger when nothing clears the room", () => {
    const room = { left: 0, top: 0, width: 400, height: 400 };
    const corner = pick({ x: 80, y: 80 }, room);
    const box = cornerBox(corner, board, 150, 8);
    expect(
      80 < box.left - 44 ||
        80 > box.left + 150 + 44 ||
        80 < box.top - 44 ||
        80 > box.top + 150 + 44,
    ).toBe(true);
  });

  it("falls back to the corner furthest from the finger on a tiny board", () => {
    const corner = chooseLoupeCorner({
      finger: { x: 10, y: 10 },
      board: { width: 160, height: 160 },
      size: 140,
      inset: 8,
    });
    expect(corner).toBe("bottom-right");
  });

  it("is never more than 45% of the board", () => {
    expect(placementLoupeSize({ width: 300, height: 600 }, 172, 132)).toBe(135);
    expect(placementLoupeSize({ width: 800, height: 600 }, 172, 132)).toBe(172);
    expect(placementLoupeSize({ width: 200, height: 200 }, 172, 132)).toBe(132);
  });
});
