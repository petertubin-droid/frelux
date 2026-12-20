import { describe, expect, it } from "vitest";
import {
  calculateStormwater,
  fullBoreCapacity,
  type StormwaterInput,
} from "../stormwater-engine";
import { SpecialistInputError } from "../types";

const base: StormwaterInput = {
  surfaces: [
    { label: "Roof", areaM2: 200, runoffCoefficient: 0.95 },
    { label: "Yard", areaM2: 100, runoffCoefficient: 0.8 },
  ],
  rainfallIntensityMmHr: 75,
  gradientOneIn: 100,
  manningN: 0.01,
  pipeRunM: 40,
};

describe("stormwater engine", () => {
  it("applies the rational method", () => {
    const r = calculateStormwater(base);
    // 270 m² effective × 75 mm/h ÷ 3600 = 5.625 L/s
    expect(r.designFlowLs).toBeCloseTo(5.63, 2);
  });

  it("sizes the smallest bore that carries the flow full bore", () => {
    // 100 mm, 1:100, n 0.010: (π·0.1²/4)·0.025^(2/3)·0.1/0.010 = 6.72 L/s
    expect(fullBoreCapacity(0.1, 0.01, 0.01) * 1000).toBeCloseTo(6.715, 2);
    const r = calculateStormwater(base);
    expect(r.boreMm).toBe(100);
    expect(r.checks.every((c) => c.pass)).toBe(true);
    const heavy = calculateStormwater({ ...base, rainfallIntensityMmHr: 200 });
    expect(heavy.boreMm).toBe(150);
  });

  it("refuses to guess a rainfall intensity", () => {
    expect(() =>
      calculateStormwater({ ...base, rainfallIntensityMmHr: Number.NaN }),
    ).toThrow(/local rainfall/);
    expect(() => calculateStormwater({ ...base, surfaces: [] })).toThrow(
      SpecialistInputError,
    );
  });

  it("flags a run no listed bore can carry", () => {
    const r = calculateStormwater({
      ...base,
      availableDiametersMm: [100],
      rainfallIntensityMmHr: 300,
    });
    expect(r.checks[0].pass).toBe(false);
    expect(r.warnings[0]).toMatch(/steeper/);
  });

  it("counts gullies, chambers and trench volumes", () => {
    const r = calculateStormwater(base);
    const q = (k: string) => r.lines.find((l) => l.key === k)!.quantity;
    expect(q("gullies")).toBe(6);
    expect(q("chambers")).toBe(2);
    expect(q("excavation")).toBeCloseTo(21.6, 2);
    expect(q("pipe-lengths")).toBe(7);
  });

  it("balances a BRE 365 soakaway and checks half emptying", () => {
    const soakaway = {
      infiltrationRateMs: 1e-5,
      stormDurationMin: 60,
      stormRainfallMm: 40,
      effectiveDepthM: 1.5,
      porosity: 0.95,
    };
    const r = calculateStormwater({ ...base, soakaway });
    const L = r.soakawaySideM!;
    const inflow = 270 * 0.04;
    const stored = inflow - 2 * L * 1.5 * 1e-5 * 3600;
    expect(L * L * 1.5 * 0.95).toBeGreaterThanOrEqual(stored);
    const smaller = L - 0.1;
    expect(smaller * smaller * 1.5 * 0.95).toBeLessThan(
      inflow - 2 * smaller * 1.5 * 1e-5 * 3600,
    );
    const half = r.checks.find((c) => /half empties/.test(c.label))!;
    // a_s50 = 4L × d/2 = 2Ld; t50 = 0.5·stored ÷ (a_s50·f)
    expect(half.detail).toContain(
      `${Math.round((0.5 * stored) / (2 * L * 1.5 * 1e-5) / 360) / 10} h`,
    );
    expect(half.pass).toBe(true);
    const slow = calculateStormwater({
      ...base,
      soakaway: { ...soakaway, infiltrationRateMs: 5e-7 },
    });
    expect(slow.warnings.join(" ")).toMatch(/attenuation/);
  });
  it("sizes the soakaway for the critical storm (BRE 365)", () => {
    const sk = {
      infiltrationRateMs: 1e-5,
      stormDurationMin: 60,
      stormRainfallMm: 40,
      effectiveDepthM: 1.5,
      porosity: 0.95,
    };
    const one = calculateStormwater({ ...base, soakaway: sk });
    expect(one.soakawaySideM).toBe(2.8);
    // A long storm needs more storage than the 60 min one: 3.3 m governs,
    // whichever order the storms are entered in.
    const storms = [
      { durationMin: 15, rainfallMm: 25 },
      { durationMin: 240, rainfallMm: 60 },
    ];
    const many = calculateStormwater({
      ...base,
      soakaway: { ...sk, otherStorms: storms },
    });
    expect(many.soakawaySideM).toBe(3.3);
    expect(
      calculateStormwater({
        ...base,
        soakaway: { ...sk, otherStorms: [...storms].reverse() },
      }).soakawaySideM,
    ).toBe(3.3);
    expect(many.summary[many.summary.length - 1]).toEqual({
      label: "Critical storm duration",
      value: 240,
      unit: "min",
    });
    // A short storm never shrinks the pit below the one the 60 min storm needs.
    expect(
      calculateStormwater({
        ...base,
        soakaway: { ...sk, otherStorms: [storms[0]] },
      }).soakawaySideM,
    ).toBe(2.8);
    expect(() =>
      calculateStormwater({
        ...base,
        soakaway: {
          ...sk,
          otherStorms: [{ durationMin: 30, rainfallMm: Number.NaN }],
        },
      }),
    ).toThrow("Storm 1: Rainfall depth must be a number greater than zero.");
  });
});
