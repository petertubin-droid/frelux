/**
 * Reshaping a stretch of a wall, checked against figures worked by hand.
 *
 * The wall used throughout runs 6 m due east from (0, 0), 115 mm thick, so a
 * positive depth pushes south (the board runs y down).
 */
import { describe, expect, it } from "vitest";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import {
  addWall,
  addWallOpening,
  wallIssues,
  wallLengthM,
} from "@/lib/plans/partition-walls";
import {
  offsetOnWallMm,
  planWallSection,
  reshapeWallSection,
  shapeOf,
  shapeSideName,
  snapSectionPointMm,
  straightenShape,
  wallsInShape,
} from "@/lib/plans/wall-shape";

function oneWall(): PresetDocument {
  return addWall(emptyPreset("Test"), { x: 0, y: 0 }, { x: 6, y: 0 });
}
const wallOf = (doc: PresetDocument) => doc.partitions![0];
const ends = (doc: PresetDocument) =>
  doc.partitions!.map((w) => [w.x1, w.y1, w.x2, w.y2]);

describe("cut points", () => {
  it("snaps to 50 mm and to an end that would leave a stub", () => {
    const wall = wallOf(oneWall());
    expect(snapSectionPointMm(wall, 1234)).toBe(1250);
    expect(snapSectionPointMm(wall, 120)).toBe(0);
    expect(snapSectionPointMm(wall, 5850)).toBe(6000);
    expect(snapSectionPointMm(wall, 9000)).toBe(6000);
    expect(snapSectionPointMm(wall, Number.NaN)).toBe(0);
  });

  it("reads a press beside the wall as the point square to it", () => {
    const wall = wallOf(oneWall());
    expect(offsetOnWallMm(wall, { x: 2.4, y: 0.3 })).toBe(2400);
    expect(offsetOnWallMm(wall, { x: -1, y: 0 })).toBe(0);
    expect(offsetOnWallMm(wall, { x: 7, y: -0.2 })).toBe(6000);
  });

  it("names the side a positive depth pushes to", () => {
    const wall = wallOf(oneWall());
    expect(shapeSideName(wall, 1)).toBe("south");
    expect(shapeSideName(wall, -1)).toBe("north");
  });
});

describe("shift", () => {
  it("pushes 2–4 m back 600 mm as a return, a run and a return", () => {
    const result = reshapeWallSection(oneWall(), {
      wallId: "wall-1",
      fromMm: 4000,
      toMm: 2000,
      kind: "shift",
      depthMm: 600,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(ends(result.document)).toEqual([
      [0, 0, 2, 0],
      [2, 0, 2, 0.6],
      [2, 0.6, 4, 0.6],
      [4, 0.6, 4, 0],
      [4, 0, 6, 0],
    ]);
    // 6 m of wall plus two 600 mm returns.
    const total = result.document.partitions!.reduce(
      (sum, w) => sum + wallLengthM(w),
      0,
    );
    expect(total).toBeCloseTo(7.2, 6);
    // The first piece keeps the id; every id is unique.
    expect(result.wallIds[0]).toBe("wall-1");
    expect(new Set(result.wallIds).size).toBe(5);
    // Only the three section pieces carry the shape tag.
    expect(
      result.document.partitions!.map((w) => shapeOf(w)?.kind ?? null),
    ).toEqual([null, "shift", "shift", "shift", null]);
    expect(wallsInShape(result.document, result.group)).toHaveLength(3);
    expect(
      wallIssues(result.document).filter((i) => i.code === "wall-too-short"),
    ).toEqual([]);
  });

  it("keeps doors where they stand and carries one in the stretch with it", () => {
    let doc = oneWall();
    doc = addWallOpening(doc, "wall-1", {
      category: "door",
      widthMm: 900,
      offsetMm: 500,
    });
    doc = addWallOpening(doc, "wall-1", {
      category: "window",
      widthMm: 1000,
      offsetMm: 2500,
    });
    doc = addWallOpening(doc, "wall-1", {
      category: "door",
      widthMm: 800,
      offsetMm: 4500,
    });
    const result = reshapeWallSection(doc, {
      wallId: "wall-1",
      fromMm: 2000,
      toMm: 4000,
      kind: "shift",
      depthMm: -900,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const walls = result.document.partitions!;
    expect(walls[0].openings!.map((o) => o.offsetMm)).toEqual([500]);
    // The run is 2 m long and starts at the cut: 2500 − 2000.
    expect([walls[2].y1, walls[2].y2]).toEqual([-0.9, -0.9]);
    expect(walls[2].openings!.map((o) => [o.category, o.offsetMm])).toEqual([
      ["window", 500],
    ]);
    // 4500 − 4000 on the last piece.
    expect(walls[4].openings!.map((o) => o.offsetMm)).toEqual([500]);
    expect(walls[1].openings).toEqual([]);
  });

  it("refuses a door across the turn, a shallow step and a short stretch", () => {
    let doc = oneWall();
    doc = addWallOpening(doc, "wall-1", {
      category: "door",
      widthMm: 900,
      offsetMm: 1500,
    });
    const across = reshapeWallSection(doc, {
      wallId: "wall-1",
      fromMm: 2000,
      toMm: 4000,
      kind: "shift",
      depthMm: 600,
    });
    expect(across.ok).toBe(false);
    if (!across.ok) {
      expect(across.reason).toMatch(/crosses a corner/);
      expect(across.document).toBe(doc);
    }
    const shallow = planWallSection(wallOf(oneWall()), {
      fromMm: 2000,
      toMm: 4000,
      kind: "shift",
      depthMm: 200,
    });
    expect(shallow.ok).toBe(false);
    const short = planWallSection(wallOf(oneWall()), {
      fromMm: 2000,
      toMm: 2200,
      kind: "shift",
      depthMm: 600,
    });
    expect(short).toMatchObject({ ok: false });
  });
});

describe("bend", () => {
  it("kinks 1–5 m out 1.5 m into two 2.5 m legs", () => {
    const result = reshapeWallSection(oneWall(), {
      wallId: "wall-1",
      fromMm: 1000,
      toMm: 5000,
      kind: "bend",
      depthMm: 1500,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(ends(result.document)).toEqual([
      [0, 0, 1, 0],
      [1, 0, 3, 1.5],
      [3, 1.5, 5, 0],
      [5, 0, 6, 0],
    ]);
    // 2 by 1.5 is a 3-4-5 triangle: each leg 2.5 m.
    expect(wallLengthM(result.document.partitions![1])).toBeCloseTo(2.5, 6);
  });

  it("bends the whole wall when the points are its ends", () => {
    const plan = planWallSection(wallOf(oneWall()), {
      fromMm: 0,
      toMm: 6000,
      kind: "bend",
      depthMm: -4000,
    });
    expect(plan.ok).toBe(true);
    if (plan.ok) {
      expect(plan.plan.pieces).toEqual([
        { x1: 0, y1: 0, x2: 3, y2: -4 },
        { x1: 3, y1: -4, x2: 6, y2: 0 },
      ]);
      expect(plan.plan.lengthMm).toBe(10000);
    }
  });

  it("refuses a door in the stretch", () => {
    const doc = addWallOpening(oneWall(), "wall-1", {
      category: "door",
      widthMm: 900,
      offsetMm: 2500,
    });
    const result = reshapeWallSection(doc, {
      wallId: "wall-1",
      fromMm: 1000,
      toMm: 5000,
      kind: "bend",
      depthMm: 1000,
    });
    expect(result).toMatchObject({ ok: false });
    if (!result.ok) expect(result.reason).toMatch(/move it out first/);
  });
});

describe("curve", () => {
  it("draws a half circle of radius 3 m as chords on the arc", () => {
    const result = reshapeWallSection(oneWall(), {
      wallId: "wall-1",
      fromMm: 0,
      toMm: 6000,
      kind: "curve",
      depthMm: 3000,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const walls = result.document.partitions!;
    // 9.42 m of arc / 600 mm chords → 16 pieces; 180° / 12° → 15.
    expect(walls).toHaveLength(16);
    expect([walls[0].x1, walls[0].y1]).toEqual([0, 0]);
    expect([walls[15].x2, walls[15].y2]).toEqual([6, 0]);
    for (const wall of walls) {
      // Every joint sits on the circle round (3, 0), to the millimetre.
      expect(Math.hypot(wall.x2 - 3, wall.y2)).toBeCloseTo(3, 2);
      // South of the old line, as a positive depth asks.
      expect(wall.y2).toBeGreaterThanOrEqual(0);
      // Each chord is 2 · 3 · sin(π/32) = 0.588 m.
      expect(wallLengthM(wall)).toBeCloseTo(0.588, 2);
      expect(shapeOf(wall)?.kind).toBe("curve");
    }
    // The apex is 3 m out at the middle.
    expect(Math.max(...walls.map((w) => w.y2))).toBeCloseTo(3, 3);
    const total = walls.reduce((sum, w) => sum + wallLengthM(w), 0);
    // Chords fall short of the arc (3π = 9.425 m) by under half a percent.
    expect(total / (3 * Math.PI)).toBeGreaterThan(0.995);
    expect(total).toBeLessThan(3 * Math.PI);
  });

  it("curves a stretch shallowly and keeps the straight parts", () => {
    const plan = planWallSection(wallOf(oneWall()), {
      fromMm: 1000,
      toMm: 5000,
      kind: "curve",
      depthMm: -500,
    });
    expect(plan.ok).toBe(true);
    if (!plan.ok) return;
    const { pieces, sectionStart, sectionEnd } = plan.plan;
    expect(pieces[0]).toEqual({ x1: 0, y1: 0, x2: 1, y2: 0 });
    expect(pieces[pieces.length - 1]).toEqual({ x1: 5, y1: 0, x2: 6, y2: 0 });
    expect(sectionStart).toBe(1);
    expect(sectionEnd).toBe(pieces.length - 2);
    // Sagitta 0.5 on a 4 m chord: radius = 16/4 + 0.25 = 4.25 m, centre
    // (3, 3.75); every joint on that circle, the apex at y = −0.5.
    for (const piece of pieces.slice(1, -1)) {
      expect(Math.hypot(piece.x2 - 3, piece.y2 - 3.75)).toBeCloseTo(4.25, 2);
    }
    expect(Math.min(...pieces.map((p) => p.y2))).toBeCloseTo(-0.5, 2);
    expect(
      pieces.every((p) => Math.hypot(p.x2 - p.x1, p.y2 - p.y1) >= 0.299),
    ).toBe(true);
  });

  it("refuses a curve deeper than a half circle", () => {
    const plan = planWallSection(wallOf(oneWall()), {
      fromMm: 0,
      toMm: 4000,
      kind: "curve",
      depthMm: 2100,
    });
    expect(plan).toMatchObject({ ok: false });
    if (!plan.ok) expect(plan.reason).toMatch(/at most 2000 mm/);
  });
});

describe("straighten", () => {
  it("puts a shift back to the one wall it was", () => {
    const shifted = reshapeWallSection(oneWall(), {
      wallId: "wall-1",
      fromMm: 2000,
      toMm: 4000,
      kind: "shift",
      depthMm: 600,
    });
    if (!shifted.ok) throw new Error(shifted.reason);
    const back = straightenShape(shifted.document, shifted.group);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.document.partitions).toHaveLength(1);
    const wall = back.document.partitions![0];
    expect(Math.min(wall.x1, wall.x2)).toBe(0);
    expect(Math.max(wall.x1, wall.x2)).toBe(6);
    expect([wall.y1, wall.y2]).toEqual([0, 0]);
    expect(shapeOf(wall)).toBeNull();
  });

  it("refuses while a window sits on the shape", () => {
    let doc = addWallOpening(oneWall(), "wall-1", {
      category: "window",
      widthMm: 1000,
      offsetMm: 2500,
    });
    const shifted = reshapeWallSection(doc, {
      wallId: "wall-1",
      fromMm: 2000,
      toMm: 4000,
      kind: "shift",
      depthMm: 600,
    });
    if (!shifted.ok) throw new Error(shifted.reason);
    doc = shifted.document;
    expect(straightenShape(doc, shifted.group)).toMatchObject({ ok: false });
  });
});
