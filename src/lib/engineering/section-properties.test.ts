import { describe, expect, it } from "vitest";
import {
  EFFECTIVE_LENGTH_FACTOR,
  columnBuckling,
  sectionProperties,
} from "./section-properties";

/**
 * Hand arithmetic, all in mm, N and kN.
 *
 * Rectangle 150 x 300
 *   A = 45,000 mm^2
 *   I = 150 x 300^3 / 12 = 337,500,000 mm^4
 *   Z = I / 150 = 2,250,000 mm^3
 *   r = sqrt(I / A) = sqrt(7,500) = 86.6025 mm
 *
 * Circle d = 200
 *   A = pi x 100^2 = 31,415.93 mm^2
 *   I = pi x 200^4 / 64 = 78,539,816.3 mm^4
 *   Z = 2I / d = 785,398.16 mm^3
 *   r = sqrt(I / A) = 50 mm exactly
 *
 * Hollow rectangle 200 x 300, t = 10
 *   A = 200x300 - 180x280 = 9,600 mm^2
 *   I = (200x27,000,000 - 180x21,952,000)/12 = 120,720,000 mm^4
 *   Z = I/150 = 804,800 mm^3
 *   r = sqrt(12,575) = 112.1383 mm
 *
 * I section B 150, H 300, tw 8, tf 12
 *   A = 2x150x12 + 276x8 = 5,808 mm^2
 *   I = (150x27,000,000 - 142x21,024,576)/12 = 88,709,184 mm^4
 *   Z = I/150 = 591,394.56 mm^3
 *   r = sqrt(15,273.62) = 123.5865 mm
 *
 * Euler, E 200,000 N/mm^2, L 4,000 mm, pinned, about the weak axis
 *   Iy = 2 x 12 x 150^3 / 12 + 276 x 8^3 / 12 = 6,761,776 mm^4
 *   Pcr = pi^2 x 200,000 x 6,761,776 / 16,000,000 = 834,201 N = 834.20 kN
 *   (the strong axis would give 10,944.06 kN, thirteen times too much)
 */
describe("section properties", () => {
  it("matches the rectangle hand arithmetic", () => {
    const s = sectionProperties({ kind: "rectangle", b: 150, h: 300 });
    expect(s.area).toBeCloseTo(45_000, 6);
    expect(s.inertia).toBeCloseTo(337_500_000, 3);
    expect(s.modulus).toBeCloseTo(2_250_000, 3);
    expect(s.gyration).toBeCloseTo(86.6025, 3);
  });

  it("matches the circle hand arithmetic, with r equal to d over 4", () => {
    const s = sectionProperties({ kind: "circle", b: 200, h: 200, d: 200 });
    expect(s.area).toBeCloseTo(31_415.93, 2);
    expect(s.inertia).toBeCloseTo(78_539_816.3, 0);
    expect(s.modulus).toBeCloseTo(785_398.16, 1);
    expect(s.gyration).toBeCloseTo(50, 6);
  });

  it("subtracts the void of a hollow rectangle", () => {
    const s = sectionProperties({
      kind: "hollow_rectangle",
      b: 200,
      h: 300,
      t: 10,
    });
    expect(s.area).toBeCloseTo(9_600, 6);
    expect(s.inertia).toBeCloseTo(120_720_000, 2);
    expect(s.modulus).toBeCloseTo(804_800, 2);
    expect(s.gyration).toBeCloseTo(112.1383, 3);
  });

  it("takes the web void out of an I section", () => {
    const s = sectionProperties({
      kind: "i_section",
      b: 150,
      h: 300,
      tw: 8,
      tf: 12,
    });
    expect(s.area).toBeCloseTo(5_808, 6);
    expect(s.inertia).toBeCloseTo(88_709_184, 0);
    expect(s.modulus).toBeCloseTo(591_394.56, 1);
    expect(s.gyration).toBeCloseTo(123.5866, 3);
  });

  it("refuses dimensions that leave no section", () => {
    expect(() =>
      sectionProperties({ kind: "hollow_rectangle", b: 100, h: 100, t: 50 }),
    ).toThrow(/less than half/i);
    expect(() =>
      sectionProperties({ kind: "i_section", b: 100, h: 100, tw: 120, tf: 5 }),
    ).toThrow(/less than the flange width/i);
    expect(() =>
      sectionProperties({ kind: "rectangle", b: 0, h: 300 }),
    ).toThrow(/positive/i);
  });
});

describe("minor axis", () => {
  it("matches the weak-axis hand arithmetic for every shape", () => {
    const rect = sectionProperties({ kind: "rectangle", b: 150, h: 300 });
    expect(rect.inertia_minor).toBeCloseTo(84_375_000, 3);
    expect(rect.modulus_minor).toBeCloseTo(1_125_000, 3);
    expect(rect.gyration_minor).toBeCloseTo(43.3013, 3);
    const hollow = sectionProperties({ kind: "hollow_rectangle", b: 200, h: 300, t: 10 });
    // (300 x 200^3 - 280 x 180^3) / 12 = 63,920,000
    expect(hollow.inertia_minor).toBeCloseTo(63_920_000, 2);
    const ibeam = sectionProperties({ kind: "i_section", b: 150, h: 300, tw: 8, tf: 12 });
    expect(ibeam.inertia_minor).toBeCloseTo(6_761_776, 2);
    const circle = sectionProperties({ kind: "circle", b: Number.NaN, h: 0, d: 200 });
    expect(circle.inertia_minor).toBeCloseTo(circle.inertia, 6);
  });

  it("buckles a rectangle about its weak axis", () => {
    const rect = sectionProperties({ kind: "rectangle", b: 150, h: 300 });
    const r = columnBuckling({ section: rect, e_modulus: 200_000, length: 4_000, end_condition: "pinned_pinned" });
    expect(r.axis).toBe("minor");
    expect(r.critical_load_kn).toBeCloseTo(10_409.348, 2);
    expect(r.slenderness).toBeCloseTo(92.376, 2);
  });
});

describe("column buckling", () => {
  const section = sectionProperties({
    kind: "i_section",
    b: 150,
    h: 300,
    tw: 8,
    tf: 12,
  });

  it("matches the Euler hand arithmetic for a pinned column", () => {
    const r = columnBuckling({
      section,
      e_modulus: 200_000,
      length: 4_000,
      end_condition: "pinned_pinned",
    });
    expect(r.k).toBe(1);
    expect(r.effective_length).toBe(4_000);
    expect(r.axis).toBe("minor");
    expect(r.critical_load_kn).toBeCloseTo(834.2007, 3);
    // 834,201 N / 5,808 mm^2 = 143.6 N/mm^2, below S275: buckling governs
    expect(r.critical_stress).toBeCloseTo(143.6296, 3);
    expect(r.gyration).toBeCloseTo(34.1206, 3);
    expect(r.slenderness).toBeCloseTo(117.2311, 3);
  });

  it("quadruples the load when both ends are fixed", () => {
    const pinned = columnBuckling({
      section,
      e_modulus: 200_000,
      length: 4_000,
      end_condition: "pinned_pinned",
    });
    const fixed = columnBuckling({
      section,
      e_modulus: 200_000,
      length: 4_000,
      end_condition: "fixed_fixed",
    });
    expect(fixed.critical_load_kn / pinned.critical_load_kn).toBeCloseTo(4, 6);
  });

  it("follows the published effective length factors", () => {
    expect(EFFECTIVE_LENGTH_FACTOR.pinned_pinned).toBe(1);
    expect(EFFECTIVE_LENGTH_FACTOR.fixed_fixed).toBe(0.5);
    expect(EFFECTIVE_LENGTH_FACTOR.fixed_pinned).toBe(0.7);
    expect(EFFECTIVE_LENGTH_FACTOR.fixed_free).toBe(2);
  });

  it("reports yielding before buckling when the critical stress passes yield", () => {
    // 1,000 mm: 834.2 x 16 = 13,347 kN, 2,298 N/mm^2, above S275
    const r = columnBuckling({
      section,
      e_modulus: 200_000,
      length: 1_000,
      end_condition: "pinned_pinned",
      yield_strength: 275,
    });
    expect(r.yields_before_buckling).toBe(true);
  });

  it("scales with the square of the length", () => {
    const short = columnBuckling({
      section,
      e_modulus: 200_000,
      length: 2_000,
      end_condition: "pinned_pinned",
    });
    const long = columnBuckling({
      section,
      e_modulus: 200_000,
      length: 4_000,
      end_condition: "pinned_pinned",
    });
    expect(short.critical_load_kn / long.critical_load_kn).toBeCloseTo(4, 6);
  });

  it("refuses an unknown end condition instead of guessing a factor", () => {
    expect(() =>
      columnBuckling({
        section,
        e_modulus: 200_000,
        length: 4_000,
        end_condition: "leaning" as never,
      }),
    ).toThrow(/end condition/i);
  });
});
