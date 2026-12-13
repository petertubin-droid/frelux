import { describe, expect, it } from "vitest";
import { calculateLiftTraffic, flightTime } from "../lift-traffic-engine";

const base = {
  floorsAboveEntrance: 10,
  floorHeightM: 3.5,
  populationPerFloor: 80,
  arrivalRatePercent: 12,
  targetIntervalS: 30,
  lifts: 4,
  carCapacityPersons: 13,
  ratedSpeedMs: 1.6,
};

describe("calculateLiftTraffic", () => {
  it("works the CIBSE round trip time term by term", () => {
    const r = calculateLiftTraffic(base);
    const P = 10.4;
    const S = 10 * (1 - 0.9 ** P);
    let sum = 0;
    for (let i = 1; i < 10; i++) sum += (i / 10) ** P;
    const H = 10 - sum;
    const tv = 3.5 / 1.6;
    const ts = 3.5 / 1.6 + 1.6 / 0.8 - tv + 3 + 2; // 7.0 s
    const rtt = 2 * H * tv + (S + 1) * ts + 2 * P * 1.2;
    expect(r.passengersPerTrip).toBe(10.4);
    expect(r.probableStops).toBeCloseTo(S, 2);
    expect(r.highestReversal).toBeCloseTo(H, 2);
    expect(r.scenario.rttS).toBeCloseTo(rtt, 1);
    expect(r.scenario.rttS).toBeCloseTo(120.3, 1);
    expect(r.scenario.intervalS).toBeCloseTo(30.1, 1);
    expect(r.scenario.handlingCapacity5Min).toBeCloseTo((300 * P * 4) / rtt, 1);
  });

  it("finds the number of lifts that meets both targets", () => {
    const r = calculateLiftTraffic(base);
    expect(r.checks.map((c) => c.pass)).toEqual([true, false]);
    expect(r.liftsNeeded).toBe(5);
    expect(
      calculateLiftTraffic({ ...base, lifts: 5 }).checks.every((c) => c.pass),
    ).toBe(true);
  });

  it("reports when no group meets the targets", () => {
    const r = calculateLiftTraffic({
      ...base,
      targetIntervalS: 5,
      maxLifts: 6,
    });
    expect(r.liftsNeeded).toBeNull();
    expect(r.warnings.join(" ")).toMatch(/No group/);
  });

  it("uses a short flight when the lift cannot reach rated speed", () => {
    expect(flightTime(3, 2.5, 0.8)).toBeCloseTo(2 * Math.sqrt(3 / 0.8), 6);
    expect(flightTime(3.5, 1.6, 0.8)).toBeCloseTo(3.5 / 1.6 + 2, 6);
  });

  it("rejects missing inputs", () => {
    expect(() =>
      calculateLiftTraffic({ ...base, arrivalRatePercent: Number.NaN }),
    ).toThrow(/Arrival rate/);
  });

  it("lists every group size with the same pass rule as the search", () => {
    const r = calculateLiftTraffic(base);
    expect(r.scenarios.map((s) => s.lifts)).toEqual(
      Array.from({ length: 12 }, (_, i) => i + 1),
    );
    for (const s of r.scenarios) {
      expect(s.pass).toBe(s.handlingPercent >= 12 && s.intervalS <= 30);
      expect(s.intervalS).toBeCloseTo(r.scenario.rttS / s.lifts, 0);
    }
    expect(r.scenarios.find((s) => s.pass)?.lifts).toBe(r.liftsNeeded);
    expect(r.scenarios[3]).toMatchObject({ lifts: 4, pass: false });
    expect(r.scenarios[4]).toMatchObject({ lifts: 5, pass: true });
    expect(
      calculateLiftTraffic({ ...base, lifts: 15 }).scenarios,
    ).toHaveLength(15);
  });
});
