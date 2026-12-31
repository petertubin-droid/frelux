/**
 * The roof's finishing pieces, found from its own triangles (2026-12-31).
 * Worked on real generated roofs: a 10 × 6 m hip, the same as a gable, an
 * L-shaped hip, and a flat roof with parapets.
 */
import { describe, expect, it } from "vitest";
import { buildParametricRoof } from "../roof-parametric";
import { roofModelFromParametric } from "../roof-shell";
import { roofDressing, MAX_DOWNPIPES } from "../roof-dressing";
import type { PresetRoom } from "../preset-document";

const room = (id: string, x: number, y: number, w: number, h: number) =>
  ({
    id,
    name: id,
    spaceType: "living_room",
    x,
    y,
    w,
    h,
    ceilingM: 3,
    doors: 0,
    windows: 0,
    floor: 0,
  }) as unknown as PresetRoom;

const model = (rooms: PresetRoom[], style: "hip" | "gable" | "flat") =>
  roofModelFromParametric(
    buildParametricRoof(rooms, { style, pitchDeg: 25, overhangMm: 750 }),
    { eaveM: 3 },
  );
const dress = (rooms: PresetRoom[], style: "hip" | "gable" | "flat") =>
  roofDressing(model(rooms, style), { overhangM: 0.75, groundY: -0.24 });

const lengthOf = (edges: { start: number[]; end: number[] }[]) =>
  edges.reduce(
    (sum, e) =>
      sum + Math.hypot(e.end[0] - e.start[0], e.end[2] - e.start[2]),
    0,
  );
const box = [room("a", 0, 0, 10, 6)];

describe("a hip roof's finishing pieces", () => {
  const d = dress(box, "hip");

  it("runs a fascia and gutter round the whole eaves outline", () => {
    // 10 × 6 m with a 750 mm overhang: an 11.5 × 7.5 m eaves outline.
    expect(lengthOf(d.eaves)).toBeCloseTo(2 * (11.5 + 7.5), 1);
    for (const eave of d.eaves) {
      expect(eave.start[1]).toBeCloseTo(3, 3);
      expect(eave.end[1]).toBeCloseTo(3, 3);
    }
  });

  it("points every eave's outward side away from the house", () => {
    for (const eave of d.eaves) {
      const mx = (eave.start[0] + eave.end[0]) / 2 - 5;
      const mz = (eave.start[2] + eave.end[2]) / 2 - 3;
      expect(mx * eave.outward[0] + mz * eave.outward[1]).toBeGreaterThan(0);
    }
  });

  it("caps the ridge and all four hips, and has no verge or valley", () => {
    const flat = d.crests.filter((c) => Math.abs(c.start[1] - c.end[1]) < 1e-3);
    const sloped = d.crests.filter((c) => Math.abs(c.start[1] - c.end[1]) > 0.1);
    // The ridge is 11.5 − 7.5 = 4 m long, at the top of the roof.
    expect(lengthOf(flat)).toBeCloseTo(4, 1);
    for (const c of flat) expect(c.start[1]).toBeCloseTo(3 + 3.75 * Math.tan((25 * Math.PI) / 180), 2);
    const hipEnds = new Set(
      sloped.map((c) => (c.start[1] < c.end[1] ? c.start : c.end).map((v) => v.toFixed(2)).join()),
    );
    expect(hipEnds.size).toBe(4);
    expect(d.verges).toHaveLength(0);
    expect(d.valleys).toHaveLength(0);
  });

  it("boxes the soffit from the fascia back to the walls", () => {
    // 6 values a corner, 6 corners a board: the soffit's area is the eaves
    // outline less the walls' outline.
    let area = 0;
    for (let i = 0; i < d.soffits.length; i += 9) {
      const [ax, , az, bx, , bz, cx, , cz] = d.soffits.slice(i, i + 9);
      area += Math.abs((bx - ax) * (cz - az) - (cx - ax) * (bz - az)) / 2;
    }
    expect(area).toBeCloseTo(11.5 * 7.5 - 10 * 6, 1);
    for (let i = 1; i < d.soffits.length; i += 3) expect(d.soffits[i]).toBeCloseTo(2.8, 3);
  });

  it("drops a downpipe at each outer corner, down to the ground", () => {
    expect(d.downpipes).toHaveLength(4);
    for (const pipe of d.downpipes) {
      expect(pipe.bottomY).toBe(-0.24);
      expect(pipe.topY).toBeLessThan(3);
      // It leaves the gutter outside the eaves corner...
      expect(Math.abs(pipe.outletX - 5)).toBeGreaterThan(5.75);
      expect(Math.abs(pipe.outletZ - 3)).toBeGreaterThan(3.75);
      // ...and runs down the wall corner, 80 mm off each face.
      expect(Math.abs(pipe.x - 5)).toBeCloseTo(5.08, 3);
      expect(Math.abs(pipe.z - 3)).toBeCloseTo(3.08, 3);
    }
  });
});

describe("a gable roof", () => {
  const d = dress(box, "gable");

  it("puts barge boards up both gables and gutters on the two long eaves only", () => {
    // Two verges a gable, each the rafter length of half the 7.5 m span.
    const rise = 3.75 * Math.tan((25 * Math.PI) / 180);
    const rafters = d.verges.reduce(
      (sum, v) =>
        sum + Math.hypot(v.end[0] - v.start[0], v.end[1] - v.start[1], v.end[2] - v.start[2]),
      0,
    );
    expect(rafters).toBeCloseTo(4 * Math.hypot(3.75, rise), 1);
    expect(lengthOf(d.eaves)).toBeCloseTo(2 * 11.5, 1);
    expect(d.crests.every((c) => Math.abs(c.start[1] - c.end[1]) < 1e-3)).toBe(true);
  });

  it("drops a downpipe from each gutter's stop end, by the gable", () => {
    expect(d.downpipes).toHaveLength(4);
    for (const pipe of d.downpipes) {
      // The outlet is just in from the end of an 11.5 m eave, outside the
      // gutter line; the pipe runs down the wall by the gable corner.
      expect(Math.abs(pipe.outletX - 5)).toBeLessThan(5.75);
      expect(Math.abs(pipe.outletX - 5)).toBeGreaterThan(5.4);
      expect(Math.abs(pipe.outletZ - 3)).toBeGreaterThan(3.75);
      expect(Math.abs(pipe.x - 5)).toBeCloseTo(4.85, 3);
      expect(Math.abs(pipe.z - 3)).toBeCloseTo(3.08, 3);
    }
  });
});

describe("an L-shaped hip roof", () => {
  const d = dress([room("a", 0, 0, 10, 6), room("b", 0, 6, 5, 5)], "hip");

  it("finds the valley at the inside corner and no downpipe there", () => {
    expect(d.valleys.length).toBeGreaterThan(0);
    // Five outer corners on an L, and the inner corner is left alone.
    expect(d.downpipes.length).toBeGreaterThanOrEqual(4);
    expect(d.downpipes.length).toBeLessThanOrEqual(MAX_DOWNPIPES);
    const inner = { x: 5.75, z: 6.75 };
    for (const pipe of d.downpipes) {
      expect(Math.hypot(pipe.outletX - inner.x, pipe.outletZ - inner.z)).toBeGreaterThan(0.5);
    }
  });
});

describe("a flat roof", () => {
  it("copes the four parapets and hangs no gutter", () => {
    const d = dress(box, "flat");
    expect(d.copings).toHaveLength(4);
    expect(d.eaves).toHaveLength(0);
    const m = model(box, "flat");
    const parapet = m.boxes.find((b) => b.h > 0.4)!;
    expect(d.copings[0].y).toBeCloseTo(parapet.y + parapet.h, 3);
    expect(d.copings[0].w).toBeGreaterThan(parapet.w);
  });
});
