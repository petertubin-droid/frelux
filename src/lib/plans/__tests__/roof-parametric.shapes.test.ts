/**
 * The roof over the plan shapes houses are actually drawn as.
 *
 * Every figure here is worked by hand from the eaves outline. A wing of width w
 * (overhang included) rises w/2 · tan(pitch) to its ridge; a 45° hip or valley
 * over a corner of two such wings runs w/2 · √2 in plan. The faces of a roof
 * must cover the outline once, no more and no less, and meet with no step, so
 * those two facts are checked on every shape and style, not just the easy ones.
 */
import { describe, expect, it } from "vitest";
import { buildParametricRoof, type RoofSettings } from "../roof-parametric";
import type { PresetRoom } from "../preset-document";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<PresetRoom> = {},
): PresetRoom =>
  ({
    id,
    name: id,
    spaceType: "bedroom",
    x,
    y,
    w,
    h,
    ceilingM: 3,
    doors: 1,
    windows: 1,
    ...extra,
  }) as PresetRoom;

const tan25 = Math.tan((25 * Math.PI) / 180);
const cos25 = Math.cos((25 * Math.PI) / 180);
const roofOf = (rooms: PresetRoom[], over: Partial<RoofSettings> = {}) =>
  buildParametricRoof(rooms, {
    style: "hip",
    pitchDeg: 25,
    overhangMm: 0,
    material: "longspan-045",
    ...over,
  });

const SHAPES: Record<string, PresetRoom[]> = {
  rectangle: [room("a", 0, 0, 12, 8)],
  square: [room("a", 0, 0, 10, 10)],
  L: [room("a", 0, 0, 12, 6), room("b", 0, 6, 6, 6)],
  T: [room("a", 0, 0, 15, 5), room("b", 5, 5, 5, 8)],
  U: [room("a", 0, 0, 15, 5), room("b", 0, 5, 5, 6), room("c", 10, 5, 5, 6)],
  plus: [room("a", 0, 5, 15, 5), room("b", 5, 0, 5, 15)],
  H: [room("a", 0, 0, 4, 14), room("b", 4, 5, 6, 4), room("c", 10, 0, 4, 14)],
  offset: [room("a", 0, 0, 8, 6), room("b", 6, 4, 8, 6)],
  turned: [room("a", 0, 0, 10, 6, { rotationDeg: 30 })],
  mixed: [room("a", 0, 0, 10, 6), room("b", 7, 3, 5, 4, { rotationDeg: 20 })],
  courtyard: [
    room("a", 0, 0, 12, 3),
    room("b", 0, 9, 12, 3),
    room("c", 0, 3, 3, 6),
    room("d", 9, 3, 3, 6),
  ],
};

/** Corners shared by two pieces must sit at one height: the roof has no step. */
function largestStep(roof: ReturnType<typeof buildParametricRoof>): number {
  const seen = new Map<string, number>();
  let worst = 0;
  for (const face of roof.faces)
    for (const piece of face.pieces)
      piece.ring.forEach((p, i) => {
        const key = `${Math.round(p.x * 1e4)}:${Math.round(p.y * 1e4)}`;
        const h = piece.heights[i];
        const before = seen.get(key);
        if (before === undefined) seen.set(key, h);
        else worst = Math.max(worst, Math.abs(before - h));
      });
  return worst;
}

describe("every shape, every sloped style", () => {
  for (const [name, rooms] of Object.entries(SHAPES))
    for (const style of ["hip", "gable", "mono"] as const)
      for (const overhangMm of [0, 750])
        it(`${style} over the ${name} plan at ${overhangMm} mm covers it once with no step`, () => {
          const roof = roofOf(rooms, { style, overhangMm });
          expect(roof.ok, roof.errors.join(" ")).toBe(true);
          const faces = roof.faces.reduce(
            (sum, face) => sum + face.planAreaM2,
            0,
          );
          expect(faces).toBeCloseTo(roof.planAreaM2, 2);
          const pieces = roof.faces
            .flatMap((face) => face.pieces)
            .reduce((sum, piece) => {
              let twice = 0;
              piece.ring.forEach((p, i) => {
                const q = piece.ring[(i + 1) % piece.ring.length];
                twice += p.x * q.y - q.x * p.y;
              });
              return sum + Math.abs(twice) / 2;
            }, 0);
          expect(pieces).toBeCloseTo(roof.planAreaM2, 2);
          expect(roof.slopedAreaM2).toBeCloseTo(roof.planAreaM2 / cos25, 2);
          expect(largestStep(roof)).toBeLessThan(1e-3);
          for (const face of roof.faces)
            for (const piece of face.pieces)
              for (const h of piece.heights) {
                expect(h).toBeGreaterThanOrEqual(0);
                expect(h).toBeLessThanOrEqual(roof.riseM + 1e-6);
              }
        });
});

describe("hip roofs, against hand figures", () => {
  it("brings a square to four hips at one apex and no ridge", () => {
    const roof = roofOf(SHAPES.square);
    expect(roof.creases.filter((c) => c.kind === "hip")).toHaveLength(4);
    expect(roof.ridgeLengthM).toBe(0);
    expect(roof.riseM).toBeCloseTo(5 * tan25, 6);
    const hip = Math.hypot(5 * Math.SQRT2, 5 * tan25);
    expect(roof.hipLengthM).toBeCloseTo(4 * hip, 4);
  });

  it("gives a T two valleys at its internal corners and one rise for both wings", () => {
    // Both wings are 5 m wide: a 2.5 m half-span everywhere.
    const roof = roofOf(SHAPES.T);
    const valleys = roof.creases.filter((c) => c.kind === "valley");
    expect(valleys).toHaveLength(2);
    const valley = Math.hypot(2.5 * Math.SQRT2, 2.5 * tan25);
    expect(roof.valleyLengthM).toBeCloseTo(2 * valley, 4);
    expect(roof.riseM).toBeCloseTo(2.5 * tan25, 6);
    // The bar's ridge runs 15 − 5 = 10 m. The valleys meet it at (7.5, 2.5),
    // and the stem's ridge runs from there to 2.5 m short of its end at 13 m.
    expect(roof.ridgeLengthM).toBeCloseTo(10 + (10.5 - 2.5), 4);
  });

  it("gives a plus four valleys and two ridges that cross", () => {
    const roof = roofOf(SHAPES.plus);
    expect(roof.creases.filter((c) => c.kind === "valley")).toHaveLength(4);
    expect(roof.ridgeLengthM).toBeCloseTo(2 * (15 - 5), 4);
    expect(roof.hipLengthM).toBeCloseTo(
      8 * Math.hypot(2.5 * Math.SQRT2, 2.5 * tan25),
      4,
    );
  });

  it("drains a courtyard into four valleys round its opening", () => {
    const roof = roofOf(SHAPES.courtyard);
    expect(roof.outline?.holes).toHaveLength(1);
    expect(roof.creases.filter((c) => c.kind === "valley")).toHaveLength(4);
    expect(roof.creases.filter((c) => c.kind === "hip")).toHaveLength(4);
    expect(roof.planAreaM2).toBeCloseTo(144 - 36, 6);
  });
});

describe("gable roofs", () => {
  it("stands each short end of a rectangle up as a triangle of wall", () => {
    const roof = roofOf(SHAPES.rectangle, { style: "gable" });
    expect(roof.infills).toHaveLength(2);
    for (const infill of roof.infills)
      expect(infill.areaM2).toBeCloseTo(0.5 * 8 * 4 * tan25, 6);
    expect(roof.ridgeLengthM).toBeCloseTo(12, 6);
    expect(roof.hipLengthM).toBe(0);
  });

  it("gables the end of every wing of a plus, with the valleys left in", () => {
    const roof = roofOf(SHAPES.plus, { style: "gable" });
    expect(roof.infills).toHaveLength(4);
    expect(roof.creases.filter((c) => c.kind === "valley")).toHaveLength(4);
    expect(roof.hipLengthM).toBe(0);
  });

  it("hips a courtyard all round and says why, since it has no end to gable", () => {
    const roof = roofOf(SHAPES.courtyard, { style: "gable" });
    expect(roof.infills).toHaveLength(0);
    expect(roof.warnings.join(" ")).toMatch(/hipped/);
  });
});

describe("mono-pitch roofs", () => {
  it("rises from the longest eave, whichever way the plan was drawn", () => {
    // A 4 m deep, 12 m long room: the high side is a 12 m edge, so the roof
    // climbs across the 4 m depth.
    const roof = roofOf([room("a", 0, 0, 4, 12)], { style: "mono" });
    expect(roof.riseM).toBeCloseTo(4 * tan25, 6);
    const high = roof.infills.find((infill) => infill.kind === "mono-high")!;
    expect(high.areaM2).toBeCloseTo(12 * 4 * tan25, 6);
    // The two raked ends are triangles of the same rise.
    const ends = roof.infills.filter((infill) => infill.kind === "gable");
    expect(ends).toHaveLength(2);
    for (const end of ends)
      expect(end.areaM2).toBeCloseTo(0.5 * 4 * 4 * tan25, 6);
  });
});
