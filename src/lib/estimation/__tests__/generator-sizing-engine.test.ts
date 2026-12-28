/**
 * Generator sizing, worked by hand.
 *
 * A set is sold by kVA and a house is described in watts of appliances, so the
 * conversion has to be right or the buyer either wastes money on a set that
 * idles at a quarter load or burns a pump's start current into a set too small
 * to take it.
 */
import { describe, expect, it } from "vitest";
import {
  bracketForKva,
  calculateGeneratorSizing,
  GENERATOR_KVA_LADDER,
  SURGE_MULTIPLE,
} from "../generator-sizing-engine";

const flat = {
  loads: [
    { name: "Lights", watts: 20, quantity: 20, startFactor: 1 }, // 400 W
    { name: "Fans", watts: 70, quantity: 4, startFactor: 1 }, // 280 W
    { name: "Fridge", watts: 200, quantity: 1, startFactor: 3 }, // 200 W
    { name: "Television", watts: 120, quantity: 2, startFactor: 1 }, // 240 W
    { name: "Pumping machine", watts: 750, quantity: 1, startFactor: 3 }, // 750 W
  ],
};

describe("generator sizing from a load list", () => {
  it("adds the running load and converts it to kVA at the power factor", () => {
    const r = calculateGeneratorSizing({
      ...flat,
      powerFactor: 0.8,
      marginPercent: 20,
    });
    // 400 + 280 + 200 + 240 + 750 = 1,870 W
    expect(r.runningW).toBe(1870);
    expect(r.runningKw).toBe(1.87);
    // 1,870 ÷ 0.8 ÷ 1,000 = 2.3375 kVA
    expect(r.runningKva).toBeCloseTo(2.34, 2);
    // with a 20% margin: 2.805 kVA
    expect(r.requiredKva).toBeCloseTo(2.81, 2);
  });

  it("takes the surge from the largest motor only, not from every motor at once", () => {
    const r = calculateGeneratorSizing(flat);
    // Pump 750 W at 3× adds 1,500 W; the fridge's 200 W extra is smaller.
    expect(r.surgeW).toBe(1870 + 1500);
    expect(r.requiredSurgeKva).toBeCloseTo((3.37 / 0.8) * 1.2, 1);
  });

  it("picks the smallest standard set that covers the surge", () => {
    const r = calculateGeneratorSizing(flat);
    // 5.06 kVA at start needs 1.5 × size ≥ 5.06, so the 3.5 kVA set
    // (5.25 kVA momentary) is the smallest that covers both figures.
    expect(r.requiredSurgeKva).toBeCloseTo(5.06, 1);
    expect(r.recommendedKva).toBe(3.5);
    expect(r.checks.every((c) => c.pass)).toBe(true);
  });

  it("says when the starting surge is what decides the size", () => {
    const pumpOnly = calculateGeneratorSizing({
      loads: [
        { name: "Borehole pump", watts: 2200, quantity: 1, startFactor: 3 },
      ],
      marginPercent: 20,
    });
    // 2.2 kW runs, 6.6 kW starts: 8.25 kVA running, 9.9 kVA at start.
    expect(pumpOnly.requiredKva).toBeCloseTo(3.3, 2);
    expect(pumpOnly.recommendedKva).toBe(7.5);
    expect(
      pumpOnly.warnings.some((w) =>
        /starting surge, not the running load/.test(w),
      ),
    ).toBe(true);
  });

  it("gives the running current for the stated supply", () => {
    const single = calculateGeneratorSizing({
      ...flat,
      voltage: 230,
      phases: 1,
    });
    const three = calculateGeneratorSizing({
      ...flat,
      voltage: 400,
      phases: 3,
    });
    expect(single.amps).toBeCloseTo(1870 / (0.8 * 230), 1);
    expect(three.amps).toBeCloseTo(1870 / (0.8 * 400 * Math.sqrt(3)), 1);
    expect(three.amps).toBeLessThan(single.amps);
  });

  it("refuses an empty list and a bad row, naming the row", () => {
    expect(calculateGeneratorSizing({ loads: [] }).errors[0]).toMatch(
      /at least one appliance/,
    );
    const bad = calculateGeneratorSizing({
      loads: [{ name: "Press", watts: 0, quantity: 1, startFactor: 3 }],
    });
    expect(bad.ok).toBe(false);
    expect(bad.errors.join(" ")).toMatch(/Press/);
  });

  it("keeps the recommendation on the ladder and never below the running load", () => {
    for (const watts of [100, 900, 3000, 9000, 40000, 250000]) {
      const r = calculateGeneratorSizing({
        loads: [{ name: "Load", watts, quantity: 1, startFactor: 1 }],
      });
      expect(GENERATOR_KVA_LADDER).toContain(r.recommendedKva);
      expect(r.recommendedKva).toBeGreaterThanOrEqual(r.requiredKva);
      expect(SURGE_MULTIPLE * r.recommendedKva).toBeGreaterThanOrEqual(
        r.requiredSurgeKva,
      );
    }
  });

  it("maps a recommendation onto the four brackets the estimator prices", () => {
    expect(bracketForKva(4)).toBe(10);
    expect(bracketForKva(10)).toBe(10);
    expect(bracketForKva(12.5)).toBe(20);
    expect(bracketForKva(25)).toBe(30);
    expect(bracketForKva(45)).toBe(50);
    expect(bracketForKva(400)).toBe(50);
  });
});
