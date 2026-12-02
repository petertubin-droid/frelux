import { describe, expect, it } from "vitest";
import { clearSite } from "./site-clearance";

/**
 * Hand arithmetic, 600 m2 of light shrub, 150 mm strip, 8 m3 tippers:
 *
 *   topsoil  = 600 x 0.15 = 90.00 m3
 *   loose    = 90 x 1.30 = 117.00 m3
 *   loads    = ceil(117 / 8) = 15
 *   days     = 600 / 1200 = 0.5
 */
describe("site clearance", () => {
  it("matches the hand arithmetic for 600 m2 of light shrub", () => {
    const r = clearSite({ area_m2: 600, vegetation: "light_shrub" });
    expect(r.topsoil_volume_m3).toBeCloseTo(90, 10);
    expect(r.loose_volume_m3).toBeCloseTo(117, 10);
    expect(r.loads).toBe(15);
    expect(r.machine_days).toBeCloseTo(0.5, 10);
  });

  it("reports the area in square feet", () => {
    const r = clearSite({ area_m2: 600 });
    expect(r.area_ft2).toBeCloseTo(600 * 10.7639104, 4);
  });

  it("takes longer through trees than through grass", () => {
    const trees = clearSite({ area_m2: 600, vegetation: "heavy_trees" });
    const grass = clearSite({ area_m2: 600, vegetation: "grass" });
    expect(trees.machine_days).toBeCloseTo(2, 10);
    expect(grass.machine_days).toBeCloseTo(0.3, 10);
  });

  it("clears without stripping when the strip depth is zero", () => {
    const r = clearSite({ area_m2: 600, strip_depth_m: 0 });
    expect(r.topsoil_volume_m3).toBe(0);
    expect(r.loads).toBe(0);
    expect(r.machine_days).toBeGreaterThan(0);
  });

  it("honours a caller's own productivity", () => {
    const r = clearSite({ area_m2: 600, productivity_m2_per_day: 300 });
    expect(r.machine_days).toBeCloseTo(2, 10);
  });

  it("rejects a non-positive area", () => {
    expect(() => clearSite({ area_m2: 0 })).toThrow(/Area/);
  });
});
