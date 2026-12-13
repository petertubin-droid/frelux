import { describe, expect, it } from "vitest";
import {
  bearingFactors,
  calculateSoilCapacity,
  type PileInput,
} from "../soil-capacity-engine";

const footing = {
  widthM: 2,
  lengthM: 2,
  depthM: 1.5,
  cohesionKPa: 0,
  frictionAngleDeg: 30,
  unitWeightKNm3: 18,
  factorOfSafety: 3,
  appliedLoadKN: 1200,
};

const pile: PileInput = {
  diameterM: 0.6,
  lengthM: 15,
  waterTableM: 2,
  factorOfSafety: 2.5,
  baseNq: 40,
  maxBaseKPa: 4000,
  workingLoadKN: 800,
  layers: [
    { thicknessM: 6, type: "clay", unitWeightKNm3: 18, cuKPa: 40, alpha: 0.6 },
    { thicknessM: 12, type: "sand", unitWeightKNm3: 19, phiDeg: 32, beta: 0.35 },
  ],
};

describe("bearingFactors", () => {
  it("matches the published Vesić table", () => {
    const f30 = bearingFactors(30);
    expect(f30.Nq).toBeCloseTo(18.4, 1);
    expect(f30.Nc).toBeCloseTo(30.14, 2);
    expect(f30.Ng).toBeCloseTo(22.4, 1);
    const f0 = bearingFactors(0);
    expect(f0.Nc).toBeCloseTo(5.14, 2);
    expect(f0.Nq).toBe(1);
    expect(f0.Ng).toBe(0);
  });
});

describe("footing", () => {
  it("works the general equation term by term", () => {
    const r = calculateSoilCapacity({ footing });
    const { Nq, Ng } = bearingFactors(30);
    const t = Math.tan(Math.PI / 6);
    const q = 18 * 1.5;
    const sq = 1 + t;
    const sg = 0.6;
    const dq = 1 + 2 * t * (1 - 0.5) ** 2 * 0.75;
    const qult = q * Nq * sq * dq + 0.5 * 18 * 2 * Ng * sg;
    expect(r.footing!.ultimateKPa).toBe(Math.round(qult));
    expect(r.footing!.allowableNetKPa).toBe(Math.round((qult - q) / 3));
    expect(r.footing!.allowableNetKPa).toBe(389);
    expect(r.footing!.appliedKPa).toBe(300);
    expect(r.checks[0]).toMatchObject({ label: "Footing bearing", pass: true });
  });

  it("reduces the width term for a water table at the base", () => {
    const dry = calculateSoilCapacity({ footing }).footing!;
    const wet = calculateSoilCapacity({ footing: { ...footing, waterTableM: 1.5 } }).footing!;
    const half = calculateSoilCapacity({ footing: { ...footing, waterTableM: 2.5 } }).footing!;
    expect(wet.ultimateKPa).toBeLessThan(half.ultimateKPa);
    expect(half.ultimateKPa).toBeLessThan(dry.ultimateKPa);
    const wetAbove = calculateSoilCapacity({ footing: { ...footing, waterTableM: 0.5 } }).footing!;
    expect(wetAbove.overburdenKPa).toBeCloseTo(18 * 0.5 + (18 - 9.81) * 1, 1);
  });

  it("gives the undrained strip value for φ = 0", () => {
    const r = calculateSoilCapacity({
      footing: { ...footing, lengthM: 100, depthM: 1, cohesionKPa: 50, frictionAngleDeg: 0, appliedLoadKN: undefined },
    });
    // 5.14 × 50 × (1 + 0.02 × 1/5.14) × (1 + 0.4 × 0.5) + 18
    expect(r.footing!.ultimateKPa).toBe(Math.round((Math.PI + 2) * 50 * (1 + 0.02 / (Math.PI + 2)) * 1.2 + 18));
    expect(r.footing!.ultimateKPa).toBe(328);
    expect(r.checks).toHaveLength(0);
  });

  it("names the field it cannot use", () => {
    expect(() => calculateSoilCapacity({ footing: { ...footing, frictionAngleDeg: Number.NaN } })).toThrow(/Friction angle/);
    expect(() => calculateSoilCapacity({ footing: { ...footing, lengthM: 1 } })).toThrow(/longer side/);
    expect(() => calculateSoilCapacity({})).toThrow(/footing, a pile or both/);
  });
});

describe("pile", () => {
  it("adds clay and sand shaft and a capped sand base", () => {
    const r = calculateSoilCapacity({ pile });
    const per = Math.PI * 0.6;
    const clay = 0.6 * 40 * per * 6;
    const sv = 18 * 2 + 8.19 * 4 + 9.19 * 4.5; // σ'v at 10.5 m
    const sand = 0.35 * sv * per * 9;
    expect(r.pile!.layers[0].unitShaftKPa).toBeCloseTo(24, 6);
    expect(r.pile!.layers[0].shaftKN).toBeCloseTo(clay, 1);
    expect(r.pile!.layers[1].unitShaftKPa).toBeCloseTo(0.35 * sv, 1);
    expect(r.pile!.shaftKN).toBe(Math.round(clay + sand));
    expect(r.pile!.shaftKN).toBe(925);
    // σ'v(15 m) = 18×2 + 8.19×4 + 9.19×9 = 151.5 kPa; 40 × 151.5 > 4000, so the cap governs.
    const base = 4000 * Math.PI * 0.09;
    expect(r.pile!.baseKN).toBe(Math.round(base));
    expect(r.pile!.allowableKN).toBe(822);
    expect(r.checks[0]).toMatchObject({ label: "Pile working load", pass: true });
    expect(r.warnings.some((w) => /capped at 4000/.test(w))).toBe(true);
  });

  it("takes the toe stress below the water table when the cap is high", () => {
    const r = calculateSoilCapacity({ pile: { ...pile, maxBaseKPa: 10000 } });
    const sv = 18 * 2 + 8.19 * 4 + 9.19 * 9;
    expect(r.pile!.baseKN).toBe(Math.round(40 * sv * Math.PI * 0.09));
  });

  it("averages the sand shaft stress exactly across a water table inside the layer", () => {
    const r = calculateSoilCapacity({
      pile: {
        ...pile,
        waterTableM: 9,
        layers: [
          { ...pile.layers[0] },
          { ...pile.layers[1] },
        ],
      },
    });
    // Sand from 6 to 15 m, water at 9 m: dry 6–9 m, submerged 9–15 m.
    const s6 = 18 * 6;
    const s9 = s6 + 19 * 3;
    const s15 = s9 + 9.19 * 6;
    const mean = (((s6 + s9) / 2) * 3 + ((s9 + s15) / 2) * 6) / 9;
    expect(r.pile!.layers[1].unitShaftKPa).toBeCloseTo(0.35 * mean, 1);
  });

  it("asks for the sand toe values from the soil report", () => {
    expect(() => calculateSoilCapacity({ pile: { ...pile, baseNq: undefined } })).toThrow(/Base bearing factor Nq/);
    expect(() => calculateSoilCapacity({ pile: { ...pile, maxBaseKPa: undefined } })).toThrow(/Base resistance limit/);
  });

  it("uses 9 cu for a toe in clay and needs no sand toe values", () => {
    const r = calculateSoilCapacity({ pile: { ...pile, lengthM: 5, baseNq: undefined, maxBaseKPa: undefined } });
    expect(r.pile!.baseKN).toBe(Math.round(9 * 40 * Math.PI * 0.09));
  });

  it("puts a toe on a boundary on the layer below", () => {
    expect(() => calculateSoilCapacity({ pile: { ...pile, lengthM: 6, baseNq: undefined } })).toThrow(/Nq/);
  });

  it("caps shaft friction at the limit entered", () => {
    const r = calculateSoilCapacity({ pile: { ...pile, maxShaftKPa: 20 } });
    expect(r.pile!.layers.every((l) => l.unitShaftKPa <= 20)).toBe(true);
    expect(r.warnings.some((w) => /Shaft friction/.test(w))).toBe(true);
  });

  it("warns when no water table is entered", () => {
    const r = calculateSoilCapacity({ pile: { ...pile, waterTableM: undefined } });
    expect(r.warnings.some((w) => /dry ground/.test(w))).toBe(true);
  });

  it("refuses a log that stops above the toe", () => {
    expect(() => calculateSoilCapacity({ pile: { ...pile, lengthM: 20 } })).toThrow(/Extend the log/);
    expect(() =>
      calculateSoilCapacity({ pile: { ...pile, layers: [{ ...pile.layers[0], cuKPa: undefined }, pile.layers[1]] } }),
    ).toThrow(/Layer 1 undrained strength/);
  });
});
