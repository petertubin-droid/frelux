// Curved walls as true arcs, hand-worked.
import { describe, expect, it } from "vitest";
import {
  addWall,
  wallArc,
  wallCentrePoints,
  wallPathD,
  wallRunLengthM,
  maxOpeningWidthMm,
  addWallOpening,
  wallsInLine,
  type PresetWall,
} from "@/lib/plans/partition-walls";
import {
  planWallSection,
  reshapeWallSection,
  straightenShape,
} from "@/lib/plans/wall-shape";
import {
  addRoom,
  emptyPreset,
  measuresOf,
  scaleFloorPlan,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { buildPresetShell } from "@/lib/plans/preset-shell-scene";

const w = (patch: Partial<PresetWall>): PresetWall => ({
  id: "w",
  x1: 0,
  y1: 0,
  x2: 4,
  y2: 0,
  ...patch,
});

describe("wallArc", () => {
  it("a 4 m chord, 1 m sagitta: r = 2.5 m, θ = 2·asin(0.8), arc 4.6365 m", () => {
    const arc = wallArc(w({ sagittaMm: 1000 }))!;
    expect(arc.radiusM).toBeCloseTo(2.5, 9);
    expect(arc.sweepRad).toBeCloseTo(2 * Math.asin(0.8), 9);
    expect(arc.lengthM).toBeCloseTo(2.5 * 2 * Math.asin(0.8), 9);
    expect(arc.lengthM).toBeCloseTo(4.6365, 4);
    // Left of a west-to-east run with y down is +y.
    expect(arc.apex).toEqual({ x: 2, y: 1 });
    expect(arc.centre.x).toBeCloseTo(2, 9);
    expect(arc.centre.y).toBeCloseTo(-1.5, 9);
    expect(arc.sweepFlag).toBe(0);
  });

  it("a semicircle: sagitta = half the chord, arc = π r", () => {
    const arc = wallArc(w({ sagittaMm: -2000 }))!;
    expect(arc.radiusM).toBeCloseTo(2, 9);
    expect(arc.lengthM).toBeCloseTo(2 * Math.PI, 9);
    expect(arc.sweepFlag).toBe(1);
  });

  it("no sagitta, or under half a millimetre, is straight", () => {
    expect(wallArc(w({}))).toBeNull();
    expect(wallArc(w({ sagittaMm: 0.4 }))).toBeNull();
    expect(wallRunLengthM(w({}))).toBe(4);
    expect(wallPathD(w({}))).toBe("M 0 0 L 4 0");
  });

  it("the SVG path is a true arc with the right radius and flags", () => {
    expect(wallPathD(w({ sagittaMm: 1000 }))).toBe("M 0 0 A 2.5 2.5 0 0 0 4 0");
  });

  it("centre points lie on the circle, through the apex, a turn of 3° at most", () => {
    const wall = w({ sagittaMm: 1000 });
    const arc = wallArc(wall)!;
    const points = wallCentrePoints(wall, 3);
    const steps = points.length - 1;
    expect(steps).toBe(Math.ceil((arc.sweepRad * 180) / Math.PI / 3));
    for (const p of points) {
      expect(Math.hypot(p.x - arc.centre.x, p.y - arc.centre.y)).toBeCloseTo(
        2.5,
        9,
      );
    }
    // Every point bulges the same way as the apex (y ≥ 0).
    expect(points.every((p) => p.y >= -1e-9)).toBe(true);
    const nearestApex = Math.min(
      ...points.map((p) => Math.hypot(p.x - 2, p.y - 1)),
    );
    expect(nearestApex).toBeLessThan(0.07);
  });

  it("a curved piece takes no door or window and never joins a straight run", () => {
    const curved = w({ sagittaMm: 50 });
    expect(maxOpeningWidthMm(curved)).toBe(0);
    let d: PresetDocument = { ...emptyPreset("T"), partitions: [curved] };
    d = addWallOpening(d, "w", { category: "door" });
    expect(d.partitions![0].openings ?? []).toHaveLength(0);
    expect(wallsInLine(curved, w({ id: "b", x1: 4, x2: 6 }))).toBe(false);
  });
});

describe("a curve reshape is one true circle", () => {
  function curved(depthMm = 1000) {
    let d = emptyPreset("T");
    d = addWall(d, { x: 0, y: 0 }, { x: 6, y: 0 });
    const id = d.partitions![0].id;
    const result = reshapeWallSection(d, {
      wallId: id,
      fromMm: 1000,
      toMm: 5000,
      kind: "curve",
      depthMm,
    });
    if (!result.ok) throw new Error(result.reason);
    return result;
  }

  it("each curve piece carries the sagitta of the one circle: r = 2.5 m", () => {
    const { document, group } = curved();
    const pieces = document.partitions!.filter((p) => p.shape?.group === group);
    expect(pieces.length).toBeGreaterThan(1);
    for (const piece of pieces) {
      const arc = wallArc(piece)!;
      expect(arc).not.toBeNull();
      expect(arc.radiusM).toBeCloseTo(2.5, 2);
      expect(arc.centre.x).toBeCloseTo(3, 2);
      expect(arc.centre.y).toBeCloseTo(-1.5, 2);
    }
  });

  it("measures exactly the arc: 1 + 4.6365 + 1 = 6.6365 m of wall", () => {
    const { document } = curved();
    const total = document.partitions!.reduce(
      (sum, p) => sum + wallRunLengthM(p),
      0,
    );
    expect(total).toBeCloseTo(2 + 2.5 * 2 * Math.asin(0.8), 3);
    const m = measuresOf(document);
    expect(m.internalWallM).toBeCloseTo(6.637, 2);
    // Chords alone would have under-measured it.
    const chords = document.partitions!.reduce(
      (s, p) => s + Math.hypot(p.x2 - p.x1, p.y2 - p.y1),
      0,
    );
    expect(total - chords).toBeGreaterThan(0.001);
  });

  it("the plan reports the arc length", () => {
    let d = emptyPreset("T");
    d = addWall(d, { x: 0, y: 0 }, { x: 6, y: 0 });
    const out = planWallSection(d.partitions![0], {
      fromMm: 1000,
      toMm: 5000,
      kind: "curve",
      depthMm: 1000,
    });
    if (!out.ok) throw new Error(out.reason);
    expect(out.plan.lengthMm / 1000).toBeCloseTo(6.6365, 2);
  });

  it("a curved piece cannot be reshaped again; straightening clears the curve", () => {
    const { document, group, wallIds } = curved();
    const piece = document.partitions!.find((p) => p.id === wallIds[1])!;
    const again = planWallSection(piece, {
      fromMm: 0,
      toMm: 400,
      kind: "bend",
      depthMm: 100,
    });
    expect(again.ok).toBe(false);
    const straight = straightenShape(document, group);
    expect(straight.ok).toBe(true);
    if (straight.ok)
      expect(straight.document.partitions!.every((p) => !p.sagittaMm)).toBe(
        true,
      );
  });

  it("scaling the plan scales the curve", () => {
    const { document } = curved();
    // Scaling works on a floor with rooms.
    const withRoom = addRoom(document, { id: "r", name: "Room", x: 10, y: 10, w: 3, h: 3 });
    const scaled = scaleFloorPlan(withRoom, 0, 2);
    const before = document.partitions!.find((p) => p.sagittaMm)!;
    const after = scaled.partitions!.find((p) => p.id === before.id)!;
    expect(after.sagittaMm).toBeCloseTo(before.sagittaMm! * 2, 0);
  });

  it("3D builds the curve as boxes on the true circle", () => {
    const { document } = curved();
    const shell = buildPresetShell(document, "NG");
    const curvedBoxes = shell.boxes.filter(
      (b) => b.kind === "wall" && b.rotY && Math.abs(b.rotY) > 0.01,
    );
    expect(curvedBoxes.length).toBeGreaterThan(20);
    for (const b of curvedBoxes) {
      const cx = b.x + b.w / 2;
      const cz = b.z + b.d / 2;
      // Box centres sit on chords of ≤3°: within r(1 − cos 1.5°) of the circle.
      const off = 2.5 - Math.hypot(cx - 3, cz + 1.5);
      expect(off).toBeGreaterThanOrEqual(-1e-6);
      expect(off).toBeLessThan(
        2.5 * (1 - Math.cos((1.5 * Math.PI) / 180)) + 0.002,
      );
    }
  });
});
