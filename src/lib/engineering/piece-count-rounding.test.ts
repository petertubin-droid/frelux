import { describe, expect, it } from "vitest";

import { excavate } from "@/lib/engineering/excavation";
import { ceilCount, floorCount } from "@/lib/engineering/rounding";
import { scaffold } from "@/lib/engineering/scaffolding";
import { clearSite } from "@/lib/engineering/site-clearance";
import { calculateDrainageTakeoff } from "@/lib/estimation/drainage-standalone-engine";
import { calculateDrywallTakeoff } from "@/lib/estimation/drywall-standalone-engine";
import { calculateTemporaryWorksTakeoff } from "@/lib/estimation/temporary-works-standalone-engine";

/**
 * Each case below divides two quantities that divide exactly, but whose
 * floating point quotient lands a hair above the whole number (16.8 / 2.4 is
 * 7.000000000000001). A plain Math.ceil then orders one piece too many. These
 * fail without the tolerant count in `rounding.ts`.
 */
describe("piece counts ignore floating point noise", () => {
  it("ceilCount and floorCount absorb noise but keep real fractions", () => {
    expect(16.8 / 2.4).toBeGreaterThan(7);
    expect(ceilCount(16.8 / 2.4)).toBe(7);
    expect(ceilCount(7.01)).toBe(8);
    expect(2.53 / 0.11).toBeLessThan(23);
    expect(floorCount(2.53 / 0.11)).toBe(23);
    expect(floorCount(22.99)).toBe(22);
    expect(Object.is(ceilCount(0), 0)).toBe(true);
    expect(Object.is(floorCount(0), 0)).toBe(true);
  });

  it("scaffolding: a 16.8 m run in 2.4 m bays is 7 bays, not 8", () => {
    const r = scaffold({ perimeter_m: 16.8, height_m: 6 });
    expect(r.bays).toBe(7);
    expect(r.standards).toBe(16);
    const r2 = scaffold({ perimeter_m: 21.6, height_m: 6 });
    expect(r2.bays).toBe(9);
  });

  it("temporary works: the same 16.8 m run is 7 bays", () => {
    const r = calculateTemporaryWorksTakeoff({
      marketCode: "NG",
      elements: [],
      scaffoldRunLengthM: 16.8,
      scaffoldBayLengthM: 2.4,
      scaffoldWorkingHeightM: 6,
      scaffoldLiftHeightM: 2,
    });
    // 2 rows x (7 bays + 1) positions x (3 lifts + 1) levels
    expect(r.scaffoldStandards).toBe(64);
  });

  it("drywall: a 4.2 m wall at 600 mm centres takes 8 studs, not 9", () => {
    const r = calculateDrywallTakeoff({
      marketCode: "GB",
      wallLengthM: 4.2,
      wallHeightM: 2.4,
      studSpacingMm: 600,
    });
    // 4.2 / 0.6 = 7 spaces, plus the end stud
    expect(r.studCount).toBe(8);
  });

  it("drainage: 40.6 m of pipe in 5.8 m lengths is 7 lengths", () => {
    const r = calculateDrainageTakeoff({
      marketCode: "NG",
      runs: [
        {
          lengthM: 40.6,
          pipeDiameterMm: 110,
          fallMmPerM: 10,
          pipeStockLengthM: 5.8,
        },
      ],
    } as never);
    expect(r.pipeStockPieces).toBe(7);
  });

  it("excavation: 126 m3 loose in 6 m3 trucks is 21 loads", () => {
    const r = excavate({
      length_m: 56,
      width_m: 0.6,
      depth_m: 1.5,
      soil: "common_earth",
      truck_capacity_m3: 6,
    });
    expect(r.disposal_volume_m3).toBeCloseTo(126, 9);
    expect(r.loads).toBe(21);
  });

  it("site clearance: 3.9 m3 loose in a 3.9 m3 truck is 1 load", () => {
    const r = clearSite({
      area_m2: 10,
      strip_depth_m: 0.3,
      truck_capacity_m3: 3.9,
    });
    expect(r.loads).toBe(1);
  });
});
