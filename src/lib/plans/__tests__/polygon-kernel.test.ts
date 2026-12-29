/**
 * The polygon kernel, worked by hand.
 *
 * The roof's outline is the union of the top floor's rooms, so the union has to
 * be exact: two rooms sharing a wall must give one rectangle, not a rectangle
 * with a line through it, and a room that overlaps its neighbour must not
 * double the area.
 */
import { describe, expect, it } from "vitest";
import {
  boundaryEdges,
  boxRing,
  clipConvex,
  distanceToSegment,
  expandRings,
  pointInRing,
  regionArea,
  ringArea,
  ringPerimeter,
  triangulateRegion,
  decomposeRegion,
  unionOfRings,
} from "../polygon-kernel";

const rect = (x: number, y: number, w: number, h: number) =>
  boxRing(x + w / 2, y + h / 2, w, h);

const sumTriangles = (rings: ReturnType<typeof triangulateRegion>) =>
  rings.reduce((sum, tri) => sum + Math.abs(ringArea(tri)), 0);

describe("ring arithmetic", () => {
  it("measures a 10 x 4 rectangle and its perimeter", () => {
    const ring = rect(0, 0, 10, 4);
    expect(ringArea(ring)).toBeCloseTo(40, 9);
    expect(ringPerimeter(ring)).toBeCloseTo(28, 9);
  });

  it("turns a box about its centre without changing its area", () => {
    const ring = boxRing(5, 2, 10, 4, 30);
    expect(ringArea(ring)).toBeCloseTo(40, 4);
    expect(pointInRing({ x: 5, y: 2 }, ring)).toBe(true);
    expect(pointInRing({ x: 5, y: 2.5 }, ring)).toBe(true);
  });

  it("measures the distance to a segment, clamped at its ends", () => {
    const a = { x: 0, y: 0 };
    const b = { x: 4, y: 0 };
    expect(distanceToSegment({ x: 2, y: 3 }, a, b).distance).toBeCloseTo(3, 9);
    expect(distanceToSegment({ x: 6, y: 0 }, a, b).distance).toBeCloseTo(2, 9);
    expect(distanceToSegment({ x: 6, y: 0 }, a, b).foot).toEqual({
      x: 4,
      y: 0,
    });
  });
});

describe("union of rooms", () => {
  it("returns one rectangle for a single room", () => {
    const region = unionOfRings([rect(0, 0, 10, 4)])!;
    expect(region.holes).toHaveLength(0);
    expect(regionArea(region)).toBeCloseTo(40, 6);
  });

  it("merges two rooms that share a wall into one rectangle", () => {
    const region = unionOfRings([rect(0, 0, 5, 4), rect(5, 0, 5, 4)])!;
    expect(region.outer).toHaveLength(4);
    expect(regionArea(region)).toBeCloseTo(40, 6);
    // No seam through the middle of the merged outline.
    expect(
      region.outer.some(
        (p) => Math.abs(p.x - 5) < 1e-9 && p.y > 1e-9 && p.y < 3.99,
      ),
    ).toBe(false);
  });

  it("does not double count overlapping rooms", () => {
    // 24 + 24 with an 8 m² overlap is one 10 x 4 rectangle, not 48.
    const region = unionOfRings([rect(0, 0, 6, 4), rect(4, 0, 6, 4)])!;
    expect(region.outer).toHaveLength(4);
    expect(regionArea(region)).toBeCloseTo(40, 6);
  });

  it("gives an L-shaped plan six corners and the right area", () => {
    const region = unionOfRings([rect(0, 0, 10, 4), rect(0, 4, 4, 6)])!;
    expect(region.outer).toHaveLength(6);
    expect(regionArea(region)).toBeCloseTo(64, 6);
    expect(pointInRing({ x: 8, y: 8 }, region.outer)).toBe(false);
    expect(pointInRing({ x: 2, y: 8 }, region.outer)).toBe(true);
  });

  it("handles a turned room overlapping a square one", () => {
    const square = rect(0, 0, 10, 10);
    const turned = boxRing(10, 5, 6, 6, 45);
    const region = unionOfRings([square, turned])!;
    // The turned box pokes out to x = 10 + 3·√2 on its long diagonal.
    expect(regionArea(region)).toBeGreaterThan(100);
    expect(regionArea(region)).toBeLessThan(100 + 36);
    expect(pointInRing({ x: 11, y: 5 }, region.outer)).toBe(true);
  });

  it("keeps a courtyard as a hole", () => {
    const region = unionOfRings([
      rect(0, 0, 12, 2),
      rect(0, 2, 2, 8),
      rect(10, 2, 2, 8),
      rect(0, 10, 12, 2),
    ])!;
    expect(region.holes).toHaveLength(1);
    expect(regionArea(region)).toBeCloseTo(12 * 12 - 8 * 8, 6);
    expect(pointInRing({ x: 6, y: 6 }, region.holes[0])).toBe(true);
  });

  it("returns nothing for no rooms", () => {
    expect(unionOfRings([])).toBeNull();
  });
});

describe("the eaves overhang", () => {
  it("grows a 10 x 4 room by 0.75 m on every side", () => {
    const region = expandRings([rect(0, 0, 10, 4)], 0.75)!;
    expect(regionArea(region)).toBeCloseTo((10 + 1.5) * (4 + 1.5), 6);
    expect(region.outer).toHaveLength(4);
  });

  it("leaves the outline alone at zero overhang", () => {
    const region = expandRings([rect(0, 0, 10, 4)], 0)!;
    expect(regionArea(region)).toBeCloseTo(40, 6);
  });

  it("keeps an L-shaped plan an L when the overhang is added", () => {
    const region = expandRings([rect(0, 0, 10, 4), rect(0, 4, 4, 6)], 0.75)!;
    expect(region.outer).toHaveLength(6);
    // 64 m², perimeter 40 m, five square convex corners adding d² each and one
    // square reflex corner taking d² away: 64 + 30 + 4 × 0.5625 = 96.25 m².
    expect(regionArea(region)).toBeCloseTo(64 + 40 * 0.75 + 4 * 0.75 * 0.75, 6);
  });

  it("gives every boundary edge an inward normal", () => {
    const region = expandRings([rect(0, 0, 10, 4)], 0.75)!;
    const edges = boundaryEdges(region);
    expect(edges).toHaveLength(4);
    const centre = { x: 5, y: 2 };
    for (const edge of edges) {
      const mid = {
        x: (edge.a.x + edge.b.x) / 2,
        y: (edge.a.y + edge.b.y) / 2,
      };
      const inward = { x: mid.x + edge.nx * 0.01, y: mid.y + edge.ny * 0.01 };
      const outward = { x: mid.x - edge.nx * 0.01, y: mid.y - edge.ny * 0.01 };
      expect(pointInRing(inward, region.outer)).toBe(true);
      expect(pointInRing(outward, region.outer)).toBe(false);
      expect(Math.hypot(inward.x - centre.x, inward.y - centre.y)).toBeLessThan(
        Math.hypot(outward.x - centre.x, outward.y - centre.y),
      );
    }
  });
});

describe("decomposition into convex pieces", () => {
  it("tiles a rectangle exactly", () => {
    const region = unionOfRings([rect(0, 0, 10, 4)])!;
    const pieces = decomposeRegion(region);
    expect(
      pieces.reduce((sum, p) => sum + Math.abs(ringArea(p)), 0),
    ).toBeCloseTo(40, 6);
  });

  it("tiles an L-shaped plan exactly", () => {
    const region = unionOfRings([rect(0, 0, 10, 4), rect(0, 4, 4, 6)])!;
    const pieces = decomposeRegion(region);
    expect(
      pieces.reduce((sum, p) => sum + Math.abs(ringArea(p)), 0),
    ).toBeCloseTo(64, 6);
  });

  it("leaves a courtyard out of the pieces", () => {
    const region = unionOfRings([
      rect(0, 0, 12, 2),
      rect(0, 2, 2, 8),
      rect(10, 2, 2, 8),
      rect(0, 10, 12, 2),
    ])!;
    const pieces = decomposeRegion(region);
    expect(
      pieces.reduce((sum, p) => sum + Math.abs(ringArea(p)), 0),
    ).toBeCloseTo(80, 5);
    for (const piece of pieces) {
      const cx = piece.reduce((sum, p) => sum + p.x, 0) / piece.length;
      const cy = piece.reduce((sum, p) => sum + p.y, 0) / piece.length;
      expect(pointInRing({ x: cx, y: cy }, region.holes[0])).toBe(false);
    }
  });
});

describe("triangulation", () => {
  it("covers a rectangle exactly", () => {
    const region = unionOfRings([rect(0, 0, 10, 4)])!;
    const triangles = triangulateRegion(region);
    expect(triangles).toHaveLength(2);
    expect(sumTriangles(triangles)).toBeCloseTo(40, 6);
  });

  it("covers an L-shaped plan exactly", () => {
    const region = unionOfRings([rect(0, 0, 10, 4), rect(0, 4, 4, 6)])!;
    expect(sumTriangles(triangulateRegion(region))).toBeCloseTo(64, 6);
  });

  it("covers a courtyard plan without covering the courtyard", () => {
    const region = unionOfRings([
      rect(0, 0, 12, 2),
      rect(0, 2, 2, 8),
      rect(10, 2, 2, 8),
      rect(0, 10, 12, 2),
    ])!;
    const triangles = triangulateRegion(region);
    expect(sumTriangles(triangles)).toBeCloseTo(80, 5);
    // No triangle has its centroid in the courtyard.
    for (const tri of triangles) {
      const c = {
        x: (tri[0].x + tri[1].x + tri[2].x) / 3,
        y: (tri[0].y + tri[1].y + tri[2].y) / 3,
      };
      expect(pointInRing(c, region.holes[0])).toBe(false);
    }
  });
});

describe("half-plane clipping", () => {
  it("keeps the half of a square below a line and reports its area", () => {
    const square = rect(0, 0, 4, 4);
    const half = clipConvex(square, (p) => p.y - 1);
    expect(Math.abs(ringArea(half))).toBeCloseTo(4, 9);
  });
});
