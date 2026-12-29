/**
 * The generated roof, against figures worked by hand.
 *
 * A 10 × 4 m room with a 750 mm overhang has an eaves outline 11.5 × 5.5 m. At
 * 25° the slope is tan 25° = 0.4663, so a hip roof rises 2.75 × 0.4663 = 1.2823 m
 * to a ridge 11.5 − 5.5 = 6.0 m long, with four hips of plan length 2.75√2 =
 * 3.889 m, which is hypot(3.889, 1.2823) = 4.095 m along the slope. The plan
 * area is 63.25 m² and the true sloped area is 63.25 / cos 25° = 69.79 m².
 *
 * An L-shaped plan of a 10 × 4 m room and a 4 × 6 m room has a 5.5 m wide arm in
 * both directions, so the same 1.2823 m rise, a ridge of 6.0 m down each arm
 * (12.0 m in all), five hips and one valley from the internal corner.
 */
import { describe, expect, it } from "vitest";
import {
  buildParametricRoof,
  roofCoverage,
  roofOutline,
  roofSettingsOf,
  topFloorRooms,
  type RoofSettings,
} from "../roof-parametric";
import type { PresetRoom } from "../preset-document";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  floor = 0,
  spaceType = "bedroom",
): PresetRoom =>
  ({
    id,
    name: id,
    spaceType,
    x,
    y,
    w,
    h,
    ceilingM: 3,
    doors: 1,
    windows: 1,
    floor,
  }) as PresetRoom;

const settings = (over: Partial<RoofSettings> = {}): Partial<RoofSettings> => ({
  style: "hip",
  pitchDeg: 25,
  overhangMm: 750,
  material: "longspan-045",
  ...over,
});

const tan25 = Math.tan((25 * Math.PI) / 180);
const cos25 = Math.cos((25 * Math.PI) / 180);

describe("stage 1: the top floor's outline", () => {
  it("roofs the top floor only, not the floor below", () => {
    const roof = buildParametricRoof(
      [room("g", 0, 0, 10, 4, 0), room("u", 0, 0, 6, 4, 1)],
      settings(),
    );
    expect(roof.topFloor).toBe(1);
    expect(roof.roomsOnTopFloor).toBe(1);
    // The upper floor is 6 × 4, so its eaves outline is 7.5 × 5.5 = 41.25 m².
    expect(roof.planAreaM2).toBeCloseTo(7.5 * 5.5, 6);
  });

  it("merges rooms that share a wall into one outline", () => {
    const roof = buildParametricRoof(
      [room("a", 0, 0, 5, 4), room("b", 5, 0, 5, 4)],
      settings(),
    );
    expect(roof.planAreaM2).toBeCloseTo(11.5 * 5.5, 6);
    expect(roof.outline?.outer).toHaveLength(4);
  });

  it("leaves a balcony open to the sky", () => {
    const { rooms } = topFloorRooms([
      room("a", 0, 0, 10, 4),
      room("b", 0, 4, 3, 2, 0, "balcony"),
    ]);
    expect(rooms.map((entry) => entry.id)).toEqual(["a"]);
  });

  it("grows the outline by the overhang the visitor chose", () => {
    const none = roofOutline([room("a", 0, 0, 10, 4)], 0);
    const deep = roofOutline([room("a", 0, 0, 10, 4)], 1200);
    const standard = roofOutline([room("a", 0, 0, 10, 4)], 750);
    expect(none.outline!.outer).toHaveLength(4);
    // 10 × 4, then 11.5 × 5.5, then 12.4 × 6.4.
    expect(Math.abs(areaOf(none.outline!))).toBeCloseTo(40, 6);
    expect(Math.abs(areaOf(standard.outline!))).toBeCloseTo(11.5 * 5.5, 6);
    expect(Math.abs(areaOf(deep.outline!))).toBeCloseTo(12.4 * 6.4, 6);
  });
});

describe("stage 2: a hip roof over a rectangle", () => {
  const roof = buildParametricRoof([room("a", 0, 0, 10, 4)], settings());

  it("builds four faces, one from each eave", () => {
    expect(roof.ok).toBe(true);
    expect(roof.faces).toHaveLength(4);
    expect(roof.faces.map((face) => face.edge).sort()).toEqual([0, 1, 2, 3]);
  });

  it("rises half the short span at the pitch", () => {
    expect(roof.riseM).toBeCloseTo(2.75 * tan25, 6);
  });

  it("runs a ridge the length of the plan less its width, and four hips", () => {
    expect(roof.ridgeLengthM).toBeCloseTo(6, 6);
    expect(roof.hipLengthM).toBeCloseTo(
      4 * Math.hypot(2.75 * Math.SQRT2, 2.75 * tan25),
      4,
    );
    expect(roof.valleyLengthM).toBe(0);
    expect(roof.creases.filter((crease) => crease.kind === "hip")).toHaveLength(
      4,
    );
  });

  it("measures the true sloped area, not the plan area", () => {
    expect(roof.planAreaM2).toBeCloseTo(63.25, 6);
    expect(roof.slopedAreaM2).toBeCloseTo(63.25 / cos25, 5);
  });

  it("runs the eaves all the way round, with no vertical infill", () => {
    expect(roof.eavesPerimeterM).toBeCloseTo(34, 6);
    expect(roof.eaves).toHaveLength(4);
    expect(roof.infills).toHaveLength(0);
  });
});

describe("stage 2: a square plan makes a pyramid", () => {
  const roof = buildParametricRoof([room("a", 0, 0, 6, 6)], settings());
  it("has hips and no ridge", () => {
    expect(roof.ridgeLengthM).toBe(0);
    expect(roof.hipLengthM).toBeGreaterThan(0);
    expect(roof.creases.every((crease) => crease.kind === "hip")).toBe(true);
    expect(roof.riseM).toBeCloseTo(3.75 * tan25, 6);
  });
});

describe("stage 2: a gable roof", () => {
  const roof = buildParametricRoof(
    [room("a", 0, 0, 10, 4)],
    settings({ style: "gable" }),
  );

  it("runs the ridge the full length of the plan", () => {
    expect(roof.ridgeLengthM).toBeCloseTo(11.5, 6);
    expect(roof.hipLengthM).toBe(0);
  });

  it("fills each end with a vertical gable wall", () => {
    expect(roof.infills).toHaveLength(2);
    for (const infill of roof.infills) {
      expect(infill.kind).toBe("gable");
      expect(Math.max(...infill.heights)).toBeCloseTo(2.75 * tan25, 6);
      expect(Math.min(...infill.heights)).toBeCloseTo(0, 6);
    }
  });

  it("keeps the same sloped area as a hip roof over the same outline", () => {
    expect(roof.slopedAreaM2).toBeCloseTo(63.25 / cos25, 5);
  });
});

describe("stage 2: an L-shaped plan", () => {
  const roof = buildParametricRoof(
    [room("a", 0, 0, 10, 4), room("b", 0, 4, 4, 6)],
    settings(),
  );

  it("roofs both arms at one pitch", () => {
    expect(roof.ok).toBe(true);
    expect(roof.riseM).toBeCloseTo(2.75 * tan25, 6);
    expect(roof.planAreaM2).toBeCloseTo(96.25, 6);
  });

  it("runs a ridge down each arm and hips at every outer corner", () => {
    expect(roof.ridgeLengthM).toBeCloseTo(12, 6);
    expect(roof.creases.filter((crease) => crease.kind === "hip")).toHaveLength(
      5,
    );
  });

  it("turns the internal corner into one valley", () => {
    const valleys = roof.creases.filter((crease) => crease.kind === "valley");
    expect(valleys).toHaveLength(1);
    expect(roof.valleyLengthM).toBeCloseTo(
      Math.hypot(2.75 * Math.SQRT2, 2.75 * tan25),
      6,
    );
  });

  it("starts every crease above the eaves and never below them", () => {
    for (const crease of roof.creases) {
      expect(crease.za).toBeGreaterThanOrEqual(0);
      expect(crease.zb).toBeGreaterThanOrEqual(0);
      expect(crease.lengthM).toBeGreaterThan(0);
    }
  });
});

describe("stage 2: a mono-pitch and a flat roof", () => {
  it("falls from the high side to one eave", () => {
    const roof = buildParametricRoof(
      [room("a", 0, 0, 10, 4)],
      settings({ style: "mono" }),
    );
    expect(roof.faces).toHaveLength(1);
    expect(roof.riseM).toBeCloseTo(5.5 * tan25, 6);
    expect(roof.infills.some((infill) => infill.kind === "mono-high")).toBe(
      true,
    );
  });

  it("gives a flat roof the plan area and no slopes", () => {
    const roof = buildParametricRoof(
      [room("a", 0, 0, 10, 4)],
      settings({ style: "flat" }),
    );
    expect(roof.faces).toHaveLength(0);
    expect(roof.creases).toHaveLength(0);
    expect(roof.slopedAreaM2).toBeCloseTo(roof.planAreaM2, 6);
    expect(roof.warnings.join(" ")).toMatch(/parapet/);
  });
});

describe("settings", () => {
  it("clamps the pitch to 10 to 45 degrees and the overhang to 0 to 1,200 mm", () => {
    expect(roofSettingsOf({ pitchDeg: 5 }).pitchDeg).toBe(10);
    expect(roofSettingsOf({ pitchDeg: 90 }).pitchDeg).toBe(45);
    expect(roofSettingsOf({ overhangMm: -100 }).overhangMm).toBe(0);
    expect(roofSettingsOf({ overhangMm: 5000 }).overhangMm).toBe(1200);
  });

  it("falls back to a hip at 25 degrees with a 750 mm overhang", () => {
    const fallback = roofSettingsOf(undefined);
    expect(fallback).toEqual({
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
      material: "longspan-045",
    });
  });

  it("takes an unknown style and material back to the defaults", () => {
    const fallback = roofSettingsOf({
      style: "dome" as never,
      material: "thatch" as never,
    });
    expect(fallback.style).toBe("hip");
    expect(fallback.material).toBe("longspan-045");
  });
});

describe("a plan the engine cannot roof says so", () => {
  it("asks for a room instead of drawing an empty roof", () => {
    const roof = buildParametricRoof([], settings());
    expect(roof.ok).toBe(false);
    expect(roof.errors[0]).toMatch(/Add a room/);
    expect(roof.faces).toHaveLength(0);
  });
});

describe("stage 4: covering the roof", () => {
  it("counts sheets with waste from the true sloped area", () => {
    const coverage = roofCoverage(69.79, "longspan-045", 10);
    // 69.79 × 1.1 = 76.77 m², at 2.74 m² of cover a sheet is 29 sheets.
    expect(coverage.units).toBe(29);
    expect(coverage.detail).toMatch(/76\.77 m²/);
  });

  it("refuses to count a concrete slab in sheets", () => {
    const coverage = roofCoverage(69.79, "concrete-slab");
    expect(coverage.units).toBeNull();
    expect(coverage.detail).toMatch(/volume/);
  });
});

function areaOf(region: { outer: { x: number; y: number }[] }): number {
  let sum = 0;
  const ring = region.outer;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}
