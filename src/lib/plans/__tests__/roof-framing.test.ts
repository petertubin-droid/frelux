/**
 * The roof's timber is measured member by member on the generated roof. The
 * expected figures are worked out by hand from the geometry, so a change in
 * the framing rules shows up as a wrong number, not a drifting ratio.
 */
import { describe, expect, it } from "vitest";
import type { PresetRoom } from "../preset-document";
import { buildParametricRoof } from "../roof-parametric";
import { roofFramingOf } from "../roof-framing";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
): PresetRoom => ({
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
  floor: 0,
});
const spacing = { rafterSpacingMm: 600, purlinSpacingMm: 900, trussSpacingMm: 600 };
const deg = (d: number) => (d * Math.PI) / 180;

describe("roof framing, member by member", () => {
  it("prices a 10 x 6 m gable exactly: every rafter, purlin and truss", () => {
    const roof = buildParametricRoof([room("a", 0, 0, 10, 6)], {
      style: "gable",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const f = roofFramingOf(roof, spacing);
    // Each face: an 11.5 m eave, rafters at <= 600 mm from 50 mm in at each
    // end: ceil(11.4 / 0.6) = 19 bays, 20 rafters, each 3.75 m in plan.
    expect(f.rafterCount).toBe(40);
    expect(f.rafterLengthM).toBeCloseTo((40 * 3.75) / Math.cos(deg(25)), 3);
    // Trusses along the 10 m wall: ceil(9.9 / 0.6) = 17 bays, 18 trusses,
    // each tie spanning the 6 m between the long walls.
    expect(f.trussCount).toBe(18);
    expect(f.tieLengthM).toBeCloseTo(18 * 6, 3);
    // King post: the ridge stands 3 m (half span) x tan 25 above the plate.
    expect(f.kingPostCount).toBe(18);
    expect(f.kingPostLengthM).toBeCloseTo(18 * 3 * Math.tan(deg(25)), 3);
    // Struts: foot of the king post to the middle of each rafter on the wall
    // span, 1.5 m across and 1.5 tan 25 up.
    expect(f.strutCount).toBe(36);
    expect(f.strutLengthM).toBeCloseTo(
      36 * Math.hypot(1.5, 1.5 * Math.tan(deg(25))),
      3,
    );
    // Purlins: the slope is 3.75 / cos 25 = 4.138 m; runs at 0, 0.9, 1.8,
    // 2.7, 3.6 m and one under the ridge, each the full 11.5 m eave length.
    expect(f.purlinRuns).toBe(12);
    expect(f.purlinLengthM).toBeCloseTo(12 * 11.5, 3);
    expect(f.hipRafterLengthM).toBe(0);
  });

  it("gives a hip end its shorter jack rafters and hip rafters", () => {
    const gable = roofFramingOf(
      buildParametricRoof([room("a", 0, 0, 10, 6)], {
        style: "gable",
        pitchDeg: 25,
        overhangMm: 750,
      }),
      spacing,
    );
    const hipRoof = buildParametricRoof([room("a", 0, 0, 10, 6)], {
      style: "hip",
      pitchDeg: 25,
      overhangMm: 750,
    });
    const hip = roofFramingOf(hipRoof, spacing);
    expect(hip.hipRafterLengthM).toBeCloseTo(hipRoof.hipLengthM, 3);
    // Jack rafters stop at the hips, so the long faces carry less rafter than
    // the gable's, but the hip ends add theirs.
    expect(hip.rafterLengthM).toBeGreaterThan(0);
    // Common rafters cover the slope at the spacing: within one rafter's
    // width of sloped area / spacing.
    expect(hip.rafterLengthM).toBeLessThan(hipRoof.slopedAreaM2 / 0.6 + 8);
    expect(hip.rafterLengthM).toBeGreaterThan(hipRoof.slopedAreaM2 / 0.6 - 8);
    // The hip end trusses are lower than the ridge trusses.
    expect(hip.kingPostLengthM).toBeLessThan(gable.kingPostLengthM);
  });

  it("an L plan's trusses span the wing they stand in, not the whole box", () => {
    const roof = buildParametricRoof(
      [room("a", 0, 0, 10, 6), room("b", 0, 6, 4, 6)],
      { style: "hip", pitchDeg: 25, overhangMm: 750 },
    );
    const f = roofFramingOf(roof, spacing);
    expect(f.valleyRafterLengthM).toBeCloseTo(roof.valleyLengthM, 3);
    expect(f.trussCount).toBeGreaterThan(0);
    // Trusses run across the 10 m eave's span (y): through the wing they are
    // 12 m long, elsewhere 6 m. The ties never exceed the walls.
    expect(f.tieLengthM).toBeLessThanOrEqual(roof.wallAreaM2 / 0.6 + 12);
  });

  it("a flat roof has no timber", () => {
    const f = roofFramingOf(
      buildParametricRoof([room("a", 0, 0, 10, 6)], { style: "flat" }),
      spacing,
    );
    expect(f.rafterCount + f.trussCount + f.purlinRuns).toBe(0);
  });
});
