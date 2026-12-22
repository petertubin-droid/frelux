import { describe, expect, it } from "vitest";
import { excavate } from "./excavation";

/**
 * Hand arithmetic, 10 m trench, 0.6 m wide, 1.2 m deep, 0.3 m working space
 * each side, common earth at 25% bulking, 60% backfilled, 8 m3 tippers:
 *
 *   dug width  = 0.6 + 2 x 0.3 = 1.2 m
 *   bank       = 10 x 1.2 x 1.2 = 14.40 m3
 *   loose      = 14.40 x 1.25 = 18.00 m3
 *   backfill   = 14.40 x 0.6 = 8.64 m3
 *   disposal   = (14.40 - 8.64) x 1.25 = 7.20 m3
 *   loads      = ceil(7.20 / 8) = 1
 */
const DEFAULTS = {
  length_m: 10,
  width_m: 0.6,
  depth_m: 1.2,
  working_space_m: 0.3,
  soil: "common_earth" as const,
  backfill_fraction: 0.6,
  truck_capacity_m3: 8,
};

describe("excavation", () => {
  it("matches the hand arithmetic for a 10 m trench", () => {
    const r = excavate(DEFAULTS);
    expect(r.dug_width_m).toBeCloseTo(1.2, 10);
    expect(r.bank_volume_m3).toBeCloseTo(14.4, 10);
    expect(r.loose_volume_m3).toBeCloseTo(18, 10);
    expect(r.backfill_volume_m3).toBeCloseTo(8.64, 10);
    expect(r.disposal_volume_m3).toBeCloseTo(7.2, 10);
    expect(r.loads).toBe(1);
  });

  it("converts the bank volume to cubic yards", () => {
    const r = excavate(DEFAULTS);
    expect(r.bank_volume_yd3).toBeCloseTo(14.4 * 1.30795062, 6);
  });

  it("scales with the number of pits", () => {
    const one = excavate(DEFAULTS);
    const four = excavate({ ...DEFAULTS, count: 4 });
    expect(four.bank_volume_m3).toBeCloseTo(one.bank_volume_m3 * 4, 10);
    expect(four.loads).toBe(4);
  });

  it("does not widen a bulk cut when working space is zero", () => {
    const r = excavate({ ...DEFAULTS, working_space_m: 0 });
    expect(r.dug_width_m).toBeCloseTo(0.6, 10);
    expect(r.bank_volume_m3).toBeCloseTo(7.2, 10);
  });

  it("bulks clay more than sand for the same hole", () => {
    const clay = excavate({ ...DEFAULTS, soil: "clay" });
    const sand = excavate({ ...DEFAULTS, soil: "sand" });
    expect(clay.bank_volume_m3).toBeCloseTo(sand.bank_volume_m3, 10);
    expect(clay.loose_volume_m3).toBeGreaterThan(sand.loose_volume_m3);
    expect(clay.loose_volume_m3).toBeCloseTo(14.4 * 1.3, 10);
  });

  it("rejects a negative depth and a backfill above one", () => {
    expect(() => excavate({ ...DEFAULTS, depth_m: -1 })).toThrow(/Depth/);
    expect(() => excavate({ ...DEFAULTS, backfill_fraction: 1.5 })).toThrow(
      /Backfill/,
    );
  });

  it("an isolated pit is dug with working space on all four sides", () => {
    const r = excavate({ length_m: 1.2, width_m: 1.2, depth_m: 1, count: 4, shape: "pit" });
    // (1.2 + 0.6) x (1.2 + 0.6) x 1 x 4 = 12.96
    expect(r.dug_length_m).toBeCloseTo(1.8, 9);
    expect(r.bank_volume_m3).toBeCloseTo(12.96, 9);
  });

  it("a trench run keeps its length (its ends run into the next length)", () => {
    const r = excavate({ length_m: 10, width_m: 0.6, depth_m: 1.2 });
    expect(r.dug_length_m).toBe(10);
    expect(r.bank_volume_m3).toBeCloseTo(14.4, 9);
  });

  it("refuses part of a pit", () => {
    expect(() => excavate({ length_m: 1, width_m: 1, depth_m: 1, count: 2.5 })).toThrow(
      /whole number/,
    );
  });
});

