import { describe, expect, it } from "vitest";
import { drywall, shingleRoof, studWall } from "./assemblies";

/**
 * Hand arithmetic, a 20 ft by 8 ft wall, studs at 16 in, one face, 10 per cent
 * waste:
 *
 *   area   = 20 x 8 = 160 sqft
 *   studs  = ceil(20 x 12 / 16) + 1 = 15 + 1 = 16
 *   plates = 3 x 20 = 60 lf
 *   sheets = ceil(160 x 1.1 / 32) = ceil(5.5) = 6
 *   tape   = 160 x 0.37 = 59.2 lf
 *   mud    = 160 x 0.01 = 1.60 gal
 *   screws = 6 x 32 = 192
 */
describe("US stud wall", () => {
  it("matches the hand arithmetic for a 20 ft by 8 ft wall", () => {
    const r = studWall({ length_ft: 20, height_ft: 8 });
    expect(r.face_area_sqft).toBeCloseTo(160, 10);
    expect(r.studs).toBe(16);
    expect(r.plate_lf).toBeCloseTo(60, 10);
    expect(r.sheets).toBe(6);
    expect(r.tape_lf).toBeCloseTo(59.2, 10);
    expect(r.compound_gal).toBeCloseTo(1.6, 10);
    expect(r.screws).toBe(192);
  });

  it("boards both faces without double counting the framing", () => {
    const one = studWall({ length_ft: 20, height_ft: 8 });
    const two = studWall({ length_ft: 20, height_ft: 8, sides: 2 });
    expect(two.studs).toBe(one.studs);
    // 320 sqft x 1.1 = 352, which is exactly 11 sheets: the ceiling applies
    // once to the doubled area, so this is not double the one-face count.
    expect(two.sheets).toBe(11);
    expect(two.screws).toBe(352);
  });

  it("uses 24 in spacing when the caller asks for advanced framing", () => {
    const r = studWall({ length_ft: 20, height_ft: 8, spacing_in: 24 });
    expect(r.studs).toBe(Math.ceil(240 / 24) + 1);
  });

  it("adds the extra studs a corner or an opening needs", () => {
    const r = studWall({ length_ft: 20, height_ft: 8, extra_studs: 6 });
    expect(r.studs).toBe(22);
  });

  it("prints the arithmetic it used", () => {
    const r = studWall({ length_ft: 20, height_ft: 8 });
    expect(r.expression).toContain("20 ft x 8 ft = 160.00 sqft");
    expect(r.expression).toContain("= 6 sheets");
  });

  it("rejects a wall with no height and a waste over 100 per cent", () => {
    expect(() => studWall({ length_ft: 20, height_ft: 0 })).toThrow(/height/i);
    expect(() => studWall({ length_ft: 20, height_ft: 8, waste: 1.5 })).toThrow(
      /waste/i,
    );
  });
});

/**
 * Hand arithmetic, a 30 square roof with 10 per cent waste:
 *
 *   area with waste = 3000 x 1.1 = 3300 sqft
 *   squares         = 33
 *   bundles         = 33 x 3 = 99
 *   underlayment    = ceil(3300 / 400) = 9 rolls
 *   nails           = 33 x 320 = 10,560
 *   ridge cap       = ceil(40 / 20) = 2 bundles
 */
describe("US shingle roof", () => {
  it("matches the hand arithmetic for a 30 square roof", () => {
    const r = shingleRoof({ area_sqft: 3000, ridge_lf: 40 });
    expect(r.area_with_waste_sqft).toBeCloseTo(3300, 10);
    expect(r.squares).toBeCloseTo(33, 10);
    expect(r.bundles).toBe(99);
    expect(r.underlayment_rolls).toBe(9);
    expect(r.nails).toBe(10560);
    expect(r.ridge_cap_bundles).toBe(2);
  });

  it("rounds up rather than ordering short", () => {
    const r = shingleRoof({ area_sqft: 1001, waste: 0 });
    expect(r.bundles).toBe(Math.ceil(10.01 * 3));
    expect(r.underlayment_rolls).toBe(Math.ceil(1001 / 400));
  });

  it("rejects a roof with no area", () => {
    expect(() => shingleRoof({ area_sqft: 0 })).toThrow(/area/i);
  });
});

describe("US drywall", () => {
  it("counts a 640 sqft ceiling with 10 per cent waste", () => {
    const r = drywall({ area_sqft: 640 });
    // 640 x 1.1 = 704; 704 / 32 = 22 exactly.
    expect(r.sheets).toBe(22);
    expect(r.tape_lf).toBeCloseTo(236.8, 10);
    expect(r.screws).toBe(704);
  });

  it("takes the estimator's own coverage instead of the default", () => {
    const r = drywall({
      area_sqft: 640,
      coverage: { screws_per_sheet: 40, tape_ft_per_sqft: 0.5 },
    });
    expect(r.screws).toBe(880);
    expect(r.tape_lf).toBeCloseTo(320, 10);
  });
});
