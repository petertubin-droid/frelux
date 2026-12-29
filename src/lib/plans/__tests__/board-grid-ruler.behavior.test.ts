import { describe, expect, it } from "vitest";
import {
  FEET_TO_METRES,
  METRES_TO_FEET,
  computeDrawingBounds,
  computePinnedView,
  computeRulerTicks,
  computeVisibleWorldRect,
  formatRulerLabel,
  graphGridForUnit,
  nextRulerUnit,
  sameBoardViewport,
} from "../board-grid-ruler";
import type { PresetRoom } from "../preset-document";
import type { PresetWall } from "../partition-walls";

const room = (overrides: Partial<PresetRoom>): PresetRoom => ({
  id: "r1",
  name: "Room",
  spaceType: "bedroom",
  ceilingM: 3,
  doors: 0,
  windows: 0,
  x: 0,
  y: 0,
  w: 4,
  h: 3,
  ...overrides,
});

describe("computeDrawingBounds", () => {
  it("returns null when floor has no rooms, walls, or furniture", () => {
    expect(computeDrawingBounds([], [], [])).toBeNull();
  });

  it("includes rotated rooms, standalone walls, curved wall sagitta, and rotated furniture", () => {
    const rooms = [room({ x: 2, y: 3, w: 4, h: 2, rotationDeg: 90 })];
    const walls: PresetWall[] = [
      {
        id: "w1",
        x1: 0,
        y1: 10,
        x2: 6,
        y2: 10,
        thicknessMm: 225,
        heightM: 3,
        floor: 0,
        sagittaMm: 1000,
      } as PresetWall,
    ];
    const furniture = [{ x: -2, y: 1, w: 2, h: 1, rotation: 0 }];

    const bounds = computeDrawingBounds(rooms, walls, furniture)!;
    expect(bounds.minX).toBeCloseTo(-2, 3);
    expect(bounds.minY).toBeCloseTo(1, 3);
    expect(bounds.maxX).toBeCloseTo(6, 3);
    // Curved wall apex bows 1 m perpendicular to horizontal wall (y = 10 -> 11)
    expect(bounds.maxY).toBeCloseTo(11, 3);
  });
});

describe("computePinnedView", () => {
  it("defaults to [0, 6] x [0, 6] for an empty board", () => {
    const result = computePinnedView({
      bounds: null,
      margin: 2.4,
      zoom: 1,
      pan: { x: 0, y: 0 },
    });
    expect(result.originX).toBe(0);
    expect(result.originY).toBe(0);
    expect(result.width).toBe(6);
    expect(result.depth).toBe(6);
    expect(result.view).toEqual({ x: -2.4, y: -2.4, w: 10.8, h: 10.8 });
  });

  it("keeps small plans inside [0, 6] anchored at origin (0, 0)", () => {
    const result = computePinnedView({
      bounds: { minX: 0.5, minY: 0.5, maxX: 4.5, maxY: 4 },
      margin: 2.4,
      zoom: 1,
      pan: { x: 0, y: 0 },
    });
    expect(result.originX).toBe(0);
    expect(result.originY).toBe(0);
    expect(result.view.y + result.view.h).toBeGreaterThanOrEqual(4 + 2.4);
  });

  it("pins a room shifted past the bottom edge (y = 9..12) strictly inside the view", () => {
    const bounds = { minX: 0, minY: 9, maxX: 4, maxY: 12 };
    const result = computePinnedView({
      bounds,
      margin: 2.4,
      zoom: 1,
      pan: { x: 0, y: 0 },
    });
    expect(result.view.y).toBeLessThanOrEqual(bounds.minY - 2.4 + 1e-4);
    expect(result.view.y + result.view.h).toBeGreaterThanOrEqual(
      bounds.maxY + 2.4 - 1e-4,
    );
  });

  it("pins rooms dragged to negative coordinates strictly inside the view", () => {
    const bounds = { minX: -5, minY: -4, maxX: 1, maxY: 2 };
    const result = computePinnedView({
      bounds,
      margin: 2.4,
      zoom: 1,
      pan: { x: 0, y: 0 },
    });
    expect(result.view.x).toBeLessThanOrEqual(bounds.minX - 2.4 + 1e-4);
    expect(result.view.y).toBeLessThanOrEqual(bounds.minY - 2.4 + 1e-4);
    expect(result.view.x + result.view.w).toBeGreaterThanOrEqual(
      bounds.maxX + 2.4 - 1e-4,
    );
    expect(result.view.y + result.view.h).toBeGreaterThanOrEqual(
      bounds.maxY + 2.4 - 1e-4,
    );
  });

  it("clamps pan when zoomed so the drawing cannot drift off the bottom or edges", () => {
    const bounds = { minX: 0, minY: 0, maxX: 10, maxY: 12 };
    const result = computePinnedView({
      bounds,
      margin: 2.4,
      zoom: 2,
      pan: { x: 999, y: 999 },
    });
    // Right edge of viewBox never goes past bounds.maxX + margin
    expect(result.view.x + result.view.w).toBeCloseTo(12.4, 3);
    // Bottom edge of viewBox never goes past bounds.maxY + margin
    expect(result.view.y + result.view.h).toBeCloseTo(14.4, 3);
  });
});

describe("computeVisibleWorldRect", () => {
  const view = { x: -2.4, y: -2.4, w: 10.8, h: 10.8 };

  it("expands horizontally to fill a wide board with no white gaps", () => {
    const vis = computeVisibleWorldRect(view, 1200, 400);
    expect(vis.w / vis.h).toBeCloseTo(1200 / 400, 4);
    expect(vis.x).toBeLessThan(view.x);
    expect(vis.x + vis.w).toBeGreaterThan(view.x + view.w);
    expect(vis.y).toBeCloseTo(view.y, 4);
    expect(vis.h).toBeCloseTo(view.h, 4);
  });

  it("expands vertically to fill a tall board with no white gaps", () => {
    const vis = computeVisibleWorldRect(view, 360, 720);
    expect(vis.w / vis.h).toBeCloseTo(360 / 720, 4);
    expect(vis.y).toBeLessThan(view.y);
    expect(vis.y + vis.h).toBeGreaterThan(view.y + view.h);
    expect(vis.x).toBeCloseTo(view.x, 4);
    expect(vis.w).toBeCloseTo(view.w, 4);
  });

  it("falls back to view when unmeasured", () => {
    const vis = computeVisibleWorldRect(view, 0, 0);
    expect(vis.x).toBe(view.x);
    expect(vis.y).toBe(view.y);
    expect(vis.w).toBe(view.w);
    expect(vis.h).toBe(view.h);
  });
});

describe("graphGridForUnit, ruler ticks, and unit formatting", () => {
  it("cycles ruler units m -> cm -> mm -> ft -> m", () => {
    expect(nextRulerUnit("m")).toBe("cm");
    expect(nextRulerUnit("cm")).toBe("mm");
    expect(nextRulerUnit("mm")).toBe("ft");
    expect(nextRulerUnit("ft")).toBe("m");
  });

  it("uses 0.5 m / 2 m grid for metric and 1 ft / 5 ft grid for imperial", () => {
    expect(graphGridForUnit("m")).toEqual({ minorStepM: 0.5, majorStepM: 2 });
    expect(graphGridForUnit("cm")).toEqual({ minorStepM: 0.5, majorStepM: 2 });
    expect(graphGridForUnit("mm")).toEqual({ minorStepM: 0.5, majorStepM: 2 });
    const ftGrid = graphGridForUnit("ft");
    expect(ftGrid.minorStepM).toBeCloseTo(FEET_TO_METRES, 5);
    expect(ftGrid.majorStepM).toBeCloseTo(FEET_TO_METRES * 5, 5);
  });

  it("aligns major ticks in m, cm, and mm onto exact graph line multiples", () => {
    for (const unit of ["m", "cm", "mm"] as const) {
      const set = computeRulerTicks(-4, 12, 800, unit);
      const majors = set.ticks.filter((t) => t.major);
      expect(majors.length).toBeGreaterThanOrEqual(4);
      for (const tick of majors) {
        // Every major tick lies exactly on a 0.5 m or 2 m graph grid line.
        const rem = Math.abs(tick.worldM / 0.5 - Math.round(tick.worldM / 0.5));
        expect(rem).toBeLessThan(1e-6);
        const expectedPx = ((tick.worldM - -4) / 16) * 800;
        expect(tick.px).toBeCloseTo(expectedPx, 1);
        expect(tick.label).toBeDefined();
      }
    }
  });

  it("formats ruler tick labels accurately in m, cm, mm, and ft", () => {
    expect(formatRulerLabel(2, "m", 2)).toBe("2");
    expect(formatRulerLabel(-0, "m", 2)).toBe("0");
    expect(formatRulerLabel(2, "cm", 2)).toBe("200");
    expect(formatRulerLabel(2.5, "mm", 0.5)).toBe("2500");
    expect(
      formatRulerLabel(10 / METRES_TO_FEET, "ft", 5 * FEET_TO_METRES),
    ).toBe("10");
  });

  it("compares viewport info numerically to avoid redundant re-renders", () => {
    const base = {
      view: { x: -2.4, y: -2.4, w: 10.8, h: 10.8 },
      visibleRect: {
        x: -4,
        y: -2.4,
        w: 14,
        h: 10.8,
        scale: 0.02,
        offsetX: 0,
        offsetY: 0,
      },
      boardWidth: 700,
      boardHeight: 540,
      svgOffsetTop: 0,
      svgOffsetLeft: 0,
    };
    expect(sameBoardViewport(null, base)).toBe(false);
    expect(sameBoardViewport(base, { ...base })).toBe(true);
    expect(sameBoardViewport(base, { ...base, boardHeight: 400 })).toBe(false);
  });
});
