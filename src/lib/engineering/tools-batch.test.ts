import { describe, expect, it } from "vitest";
import { boltTorque, stressAreaMm2 } from "./bolt-torque";
import { claddingSheets } from "./cladding";
import { deckingTakeoff } from "./decking";
import { waterTank } from "./water-tank";
import {
  kgPerMToLbPerFt,
  lbPerFtToKgPerM,
  metresToFeet,
  feetToMetres,
  plateUnits,
} from "./steel-unit-converter";
import { rateAnalysis } from "./rate-analysis";

/**
 * Hand figures for the six tools added together. Each number is worked out
 * independently in the comment beside it, so a change in method shows up here
 * rather than only in a snapshot.
 */
describe("bolt torque", () => {
  it("derives an M20 8.8 preload and torque from the stress area", () => {
    // As = pi/4 (20 - 0.9382 x 2.5)^2 = 244.79 mm2
    // F = 244.79 x 580 = 141,978 N = 141.98 kN
    // T = 0.2 x 141,978 x 20 / 1000 = 567.9 N.m
    const result = boltTorque({ diameter_mm: 20, property_class: "8.8" });
    expect(result.stress_area_mm2).toBeCloseTo(244.79, 2);
    expect(result.preload_kn).toBeCloseTo(141.98, 2);
    expect(result.torque_nm).toBeCloseTo(567.9, 1);
  });

  it("carries the property class through to the preload", () => {
    // M12 coarse pitch 1.75: 12 - 0.9382 x 1.75 = 10.35815, squared = 107.29
    // As = pi/4 x 107.29 = 84.27 mm2, which is the 84.3 in the ISO 898 table
    // F = 84.27 x 830 = 69,944 N; T = 0.2 x 69,944 x 12 / 1000 = 167.9 N.m
    const result = boltTorque({ diameter_mm: 12, property_class: "10.9" });
    expect(result.stress_area_mm2).toBeCloseTo(84.27, 2);
    expect(result.preload_kn).toBeCloseTo(69.94, 2);
    expect(result.torque_nm).toBeCloseTo(167.9, 1);
  });

  it("refuses a class outside the table and a pitch too coarse to thread", () => {
    expect(() => boltTorque({ diameter_mm: 20, property_class: "7.7" })).toThrow(
      /not in the table/,
    );
    expect(() => stressAreaMm2(10, 12)).toThrow(/too coarse/);
  });
});

describe("cladding", () => {
  it("counts a 20 by 3 m wall in 1 m sheets at 3 m long", () => {
    // across = ceil(20000 / 1000) = 20; one 3 m sheet covers the 3 m height,
    // so rows = 1; sheets = 20; with 10 percent waste = 22
    const result = claddingSheets({
      wall_length_m: 20,
      wall_height_m: 3,
      cover_width_mm: 1000,
      sheet_length_mm: 3000,
    });
    expect(result.sheets_across).toBe(20);
    expect(result.rows).toBe(1);
    expect(result.sheets).toBe(20);
    expect(result.sheets_with_waste).toBe(22);
    expect(result.effective_length_mm).toBe(2850);
  });

  it("loses the end lap only where one sheet meets the next", () => {
    // 5.85 m = one 3 m sheet + one more covering 2.85 m after the lap: 2 rows.
    // 5.9 m needs a third. Dividing the whole height by 2850 gave 3 and 3.
    const at = (h: number) =>
      claddingSheets({
        wall_length_m: 1,
        wall_height_m: h,
        cover_width_mm: 1000,
        sheet_length_mm: 3000,
        waste_pct: 0,
      }).rows;
    expect(at(3)).toBe(1);
    expect(at(3.1)).toBe(2);
    expect(at(5.85)).toBe(2);
    expect(at(5.9)).toBe(3);
  });

  it("refuses an end lap as long as the sheet", () => {
    expect(() =>
      claddingSheets({
        wall_length_m: 5,
        wall_height_m: 3,
        cover_width_mm: 1000,
        sheet_length_mm: 3000,
        end_lap_mm: 3000,
      }),
    ).toThrow(/End lap/);
  });
});

describe("decking", () => {
  it("counts boards, joists and screws for a 5 by 4 m deck", () => {
    // cover = 145 + 5 = 150 mm; rows = ceil(4000 / 150) = 27
    // per row = ceil(5 / 4.8) = 2; boards = 54; with waste = 60
    // joists = ceil(5000 / 400) + 1 = 14; timber = 14 x 4 = 56 m
    // screws = 27 rows x (14 joists + 1 butt joint) x 2 = 810, +10% = 891
    const result = deckingTakeoff({
      deck_length_m: 5,
      deck_width_m: 4,
      board_width_mm: 145,
      gap_mm: 5,
      board_length_m: 4.8,
      joist_spacing_mm: 400,
    });
    expect(result.rows).toBe(27);
    expect(result.boards_per_row).toBe(2);
    expect(result.boards).toBe(54);
    expect(result.boards_with_waste).toBe(60);
    expect(result.joists).toBe(14);
    expect(result.joist_total_m).toBe(56);
    expect(result.screws).toBe(891);
  });

  it("does not charge every bought board against every joist", () => {
    // One 4.8 m board per row on a 4.8 m deck: each row crosses 13 joists.
    const result = deckingTakeoff({
      deck_length_m: 4.8,
      deck_width_m: 1.5,
      board_width_mm: 145,
      gap_mm: 5,
      board_length_m: 4.8,
      joist_spacing_mm: 400,
      waste_pct: 0,
    });
    expect(result.rows).toBe(10);
    expect(result.joists).toBe(13);
    expect(result.screws).toBe(10 * 13 * 2);
  });
});

describe("water tank", () => {
  it("holds 3,000 litres in a 2 by 1.5 by 1 m tank", () => {
    // 2 x 1.5 x 1 = 3 m3 = 3,000 L; 5 people x 120 L x 2 days = 1,200 L
    const result = waterTank({
      shape: "rectangular",
      length_m: 2,
      width_m: 1.5,
      height_m: 1,
      persons: 5,
    });
    expect(result.capacity_l).toBe(3000);
    expect(result.required_l).toBe(1200);
    expect(result.covers_days).toBe(5);
    expect(result.sufficient).toBe(true);
  });

  it("holds 1,767 litres in a 1.5 m by 1 m cylinder", () => {
    // pi/4 x 1.5^2 x 1 = 1.7671 m3
    const result = waterTank({
      shape: "cylindrical",
      diameter_m: 1.5,
      height_m: 1,
    });
    expect(result.capacity_l).toBe(1767);
  });
});

describe("steel units", () => {
  it("gives a 10 mm plate at 78.5 kg per square metre in four units", () => {
    // 10 mm x 7,850 kg/m3 = 78.5 kg/m2; x 0.09290304 = 7.293 kg/ft2
    // 78.5 / 0.45359237 = 173.063 lb/m2; / 0.45359237 = 16.078 lb/ft2
    const rows = plateUnits(10);
    expect(rows[0].value).toBeCloseTo(78.5, 3);
    expect(rows[1].value).toBeCloseTo(7.293, 3);
    expect(rows[2].value).toBeCloseTo(173.063, 3);
    expect(rows[3].value).toBeCloseTo(16.078, 3);
  });

  it("converts mass per metre and lengths on their definitions", () => {
    expect(kgPerMToLbPerFt(100)).toBeCloseTo(67.197, 3);
    expect(lbPerFtToKgPerM(67.197)).toBeCloseTo(100, 2);
    expect(metresToFeet(10)).toBeCloseTo(32.808, 3);
    expect(feetToMetres(32.808)).toBeCloseTo(10, 2);
  });
});

describe("rate analysis", () => {
  it("applies overheads to the direct cost and profit to the total", () => {
    // direct = 1200 + 400 + 100 = 1700; overhead 10% = 170
    // profit 10% of 1870 = 187; rate = 2057; ten units = 20,570
    const result = rateAnalysis({
      material: 1200,
      labour: 400,
      plant: 100,
      overhead_pct: 10,
      profit_pct: 10,
      quantity: 10,
    });
    expect(result.direct).toBe(1700);
    expect(result.overhead).toBe(170);
    expect(result.profit).toBe(187);
    expect(result.rate).toBe(2057);
    expect(result.total).toBe(20570);
  });

  it("refuses a rate with no cost behind it", () => {
    expect(() => rateAnalysis({ material: 0, labour: 0 })).toThrow(
      /material, labour or plant/,
    );
  });
});
