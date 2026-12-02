import { describe, expect, it } from "vitest";
import { analyseBeam, rectangleInertia } from "./beam-analysis";

/**
 * Hand arithmetic, all in kN, m and mm.
 *
 * Section used throughout: 150 mm wide by 300 mm deep, steel at 200 GPa.
 *   I   = 150 x 300^3 / 12 = 337,500,000 mm^4 = 3.375e8 mm^4
 *   E   = 200,000 N/mm^2
 *   EI  = 200,000 x 3.375e8 = 6.75e13 N·mm^2 = 67,500 kN·m^2
 */
const I = rectangleInertia(150, 300);
const EI = 67500;

describe("beam analysis against the closed-form cases", () => {
  it("derives the rectangle inertia the case figures assume", () => {
    expect(I).toBeCloseTo(337_500_000, 0);
  });

  it("simply supported, central point load: P L / 4 and P L^3 / 48 E I", () => {
    const L = 6;
    const P = 40;
    const r = analyseBeam({
      span: L,
      support: "simply_supported",
      pointLoads: [{ p: P, a: L / 2 }],
      e_gpa: 200,
      i_mm4: I,
    });
    // R = P/2 = 20 kN
    expect(r.reactions.left).toBeCloseTo(20, 4);
    expect(r.reactions.right).toBeCloseTo(20, 4);
    // M = P L / 4 = 40 x 6 / 4 = 60 kN·m at midspan
    expect(r.max_moment.value).toBeCloseTo(60, 3);
    expect(r.max_moment.at).toBeCloseTo(3, 3);
    // delta = P L^3 / (48 EI) = 40 x 216 / (48 x 67,500) = 8640 / 3,240,000 m
    //       = 0.0026667 m = 2.667 mm
    expect(r.max_deflection.value).toBeCloseTo(2.6667, 2);
    expect(r.max_deflection.at).toBeCloseTo(3, 2);
  });

  it("simply supported, uniform load: w L^2 / 8 and 5 w L^4 / 384 E I", () => {
    const L = 6;
    const w = 12;
    const r = analyseBeam({
      span: L,
      support: "simply_supported",
      udl: w,
      e_gpa: 200,
      i_mm4: I,
    });
    expect(r.reactions.left).toBeCloseTo(36, 4); // wL/2
    // M = 12 x 36 / 8 = 54 kN·m
    expect(r.max_moment.value).toBeCloseTo(54, 3);
    // delta = 5 x 12 x 1296 / (384 x 67,500) = 77,760 / 25,920,000 = 0.003 m
    //       = 3.000 mm
    expect(r.max_deflection.value).toBeCloseTo(3, 2);
    expect(r.max_deflection.at).toBeCloseTo(3, 2);
  });

  it("simply supported, off-centre point load: P a b / L at the load", () => {
    const L = 8;
    const P = 30;
    const a = 3;
    const b = 5;
    const r = analyseBeam({
      span: L,
      support: "simply_supported",
      pointLoads: [{ p: P, a }],
      e_gpa: 200,
      i_mm4: I,
    });
    expect(r.reactions.left).toBeCloseTo((P * b) / L, 4); // 18.75
    expect(r.reactions.right).toBeCloseTo((P * a) / L, 4); // 11.25
    // M = 30 x 3 x 5 / 8 = 56.25 kN·m at 3 m
    expect(r.max_moment.value).toBeCloseTo(56.25, 3);
    expect(r.max_moment.at).toBeCloseTo(3, 3);
    // delta at load = P a^2 b^2 / (3 E I L)
    //             = 30 x 9 x 25 / (3 x 67,500 x 8) = 6750 / 1,620,000 m
    //             = 0.0041667 m = 4.167 mm
    const atLoad = r.samples.find((s) => Math.abs(s.x - a) < 1e-6);
    expect(atLoad).toBeTruthy();
    expect(atLoad!.d).toBeCloseTo(4.1667, 2);
  });

  it("cantilever, end point load: P L at the fixity and P L^3 / 3 E I", () => {
    const L = 2;
    const P = 10;
    const r = analyseBeam({
      span: L,
      support: "cantilever",
      pointLoads: [{ p: P, a: L }],
      e_gpa: 200,
      i_mm4: I,
    });
    expect(r.reactions.left).toBeCloseTo(10, 4);
    expect(r.reactions.right).toBe(0);
    // M = 10 x 2 = 20 kN·m, hogging, reported as a magnitude at the fixity
    expect(r.fixity_moment).toBeCloseTo(20, 3);
    expect(Math.abs(r.max_moment.value)).toBeCloseTo(20, 3);
    // delta = P L^3 / (3 EI) = 10 x 8 / (3 x 67,500) = 80 / 202,500 m
    //       = 0.00039506 m = 0.395 mm
    expect(r.max_deflection.value).toBeCloseTo(0.3951, 3);
    expect(r.max_deflection.at).toBeCloseTo(2, 2);
  });

  it("cantilever, uniform load: w L^2 / 2 and w L^4 / 8 E I", () => {
    const L = 3;
    const w = 8;
    const r = analyseBeam({
      span: L,
      support: "cantilever",
      udl: w,
      e_gpa: 200,
      i_mm4: I,
    });
    expect(r.reactions.left).toBeCloseTo(24, 4);
    // M = 8 x 9 / 2 = 36 kN·m
    expect(r.fixity_moment).toBeCloseTo(36, 3);
    // delta = 8 x 81 / (8 x 67,500) = 648 / 540,000 = 0.0012 m = 1.200 mm
    expect(r.max_deflection.value).toBeCloseTo(1.2, 3);
    expect(r.max_deflection.at).toBeCloseTo(3, 2);
  });

  it("superposes a point load and a uniform load exactly", () => {
    const L = 6;
    const shared = {
      span: L,
      support: "simply_supported" as const,
      e_gpa: 200,
      i_mm4: I,
    };
    const point = analyseBeam({ ...shared, pointLoads: [{ p: 20, a: 3 }] });
    const udl = analyseBeam({ ...shared, udl: 6 });
    const both = analyseBeam({
      ...shared,
      udl: 6,
      pointLoads: [{ p: 20, a: 3 }],
    });
    expect(both.reactions.left).toBeCloseTo(
      point.reactions.left + udl.reactions.left,
      4,
    );
    expect(both.max_moment.value).toBeCloseTo(
      point.max_moment.value + udl.max_moment.value,
      3,
    );
    expect(both.max_deflection.value).toBeCloseTo(
      point.max_deflection.value + udl.max_deflection.value,
      3,
    );
  });

  it("states the serviceability guide it checks against", () => {
    const L = 6;
    const supported = analyseBeam({
      span: L,
      support: "simply_supported",
      udl: 12,
      e_gpa: 200,
      i_mm4: I,
    });
    expect(supported.deflection_limit.ratio).toBe(250);
    expect(supported.deflection_limit.value).toBeCloseTo(24, 2);
    const cantilever = analyseBeam({
      span: L,
      support: "cantilever",
      udl: 12,
      e_gpa: 200,
      i_mm4: I,
    });
    expect(cantilever.deflection_limit.ratio).toBe(180);
    expect(cantilever.deflection_limit.value).toBeCloseTo(33.33, 2);
  });

  it("refuses a load placed beyond the span instead of dropping it", () => {
    const r = analyseBeam({
      span: 4,
      support: "simply_supported",
      pointLoads: [{ p: 10, a: 5 }],
      e_gpa: 200,
      i_mm4: I,
    });
    expect(r.ok).toBe(false);
    expect(r.errors.join(" ")).toMatch(/beyond the 4 m span/);
  });

  it("refuses a zero span or section rather than returning zeros", () => {
    expect(
      analyseBeam({
        span: 0,
        support: "simply_supported",
        e_gpa: 200,
        i_mm4: I,
      }).ok,
    ).toBe(false);
    expect(
      analyseBeam({
        span: 4,
        support: "simply_supported",
        e_gpa: 200,
        i_mm4: 0,
      }).ok,
    ).toBe(false);
  });

  it("samples the diagrams across the whole span, load points included", () => {
    const r = analyseBeam({
      span: 7,
      support: "simply_supported",
      udl: 5,
      pointLoads: [{ p: 15, a: 2.5 }],
      e_gpa: 200,
      i_mm4: I,
    });
    expect(r.samples[0].x).toBe(0);
    expect(r.samples[r.samples.length - 1].x).toBeCloseTo(7, 6);
    expect(r.samples.some((s) => Math.abs(s.x - 2.5) < 1e-6)).toBe(true);
    // Shear at a support equals the reaction, by definition.
    expect(r.samples[0].v).toBeCloseTo(r.reactions.left, 3);
    // Moment is zero at a simple support and does not change sign mid-span.
    expect(Math.abs(r.samples[0].m)).toBeLessThan(1e-6);
  });

  it("EI scaling is linear: doubling I halves the deflection", () => {
    const base = {
      span: 6,
      support: "simply_supported" as const,
      udl: 10,
      e_gpa: 200,
    };
    const a = analyseBeam({ ...base, i_mm4: I });
    const b = analyseBeam({ ...base, i_mm4: I * 2 });
    expect(b.max_deflection.value).toBeCloseTo(a.max_deflection.value / 2, 3);
  });
});
