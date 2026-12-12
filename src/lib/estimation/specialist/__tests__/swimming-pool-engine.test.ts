import { describe, expect, it } from "vitest";
import { calculateSwimmingPool } from "../swimming-pool-engine";

const base = {
  lengthM: 10,
  widthM: 5,
  shallowDepthM: 1,
  deepDepthM: 2,
  turnoverHours: 6,
  filtrationRateM3PerHrM2: 35,
};
const q = (r: ReturnType<typeof calculateSwimmingPool>, key: string) =>
  r.lines.find((l) => l.key === key)!.quantity;

describe("calculateSwimmingPool", () => {
  it("measures the worked 10 × 5 m pool", () => {
    const r = calculateSwimmingPool(base);
    expect(r.volumeM3).toBe(75);
    expect(q(r, "excavation")).toBeCloseTo(11.6 * 6.6 * 1.9, 2);
    expect(q(r, "shell-walls")).toBeCloseTo(30.8 * 1.65 * 0.2, 2);
    expect(q(r, "shell-floor")).toBeCloseTo(
      5.4 * Math.sqrt(10.4 ** 2 + 1) * 0.2,
      2,
    );
    expect(q(r, "waterproofing")).toBeCloseTo(5 * Math.sqrt(101) + 49.5, 2);
    expect(q(r, "tiles")).toBeCloseTo((5 * Math.sqrt(101) + 49.5) * 1.1, 2);
    expect(q(r, "coping")).toBeCloseTo(31.2, 2);
    expect(q(r, "backfill")).toBeCloseTo(145.464 - 103.896 - 3.828, 2);
  });

  it("sizes the circulation from turnover, filtration rate and velocity", () => {
    const r = calculateSwimmingPool(base);
    expect(r.pumpFlowM3h).toBe(12.5);
    expect(r.filterAreaM2).toBeCloseTo(12.5 / 35, 2);
    expect(r.suctionBoreMm).toBe(65); // 50 mm would run at 1.77 m/s
    expect(r.returnBoreMm).toBe(50);
    expect(r.checks.every((c) => c.pass)).toBe(true);
  });

  it("fails the pipe check when no listed bore is big enough", () => {
    const r = calculateSwimmingPool({ ...base, pipeBoresMm: [40] });
    expect(r.suctionBoreMm).toBeNull();
    expect(r.checks[0].pass).toBe(false);
  });

  it("warns about diving depth and rejects a deep end shallower than the shallow end", () => {
    expect(
      calculateSwimmingPool({ ...base, deepDepthM: 1.5 }).warnings.join(" "),
    ).toMatch(/no diving/);
    expect(calculateSwimmingPool(base).warnings.join(" ")).not.toMatch(
      /no diving/,
    );
    expect(() => calculateSwimmingPool({ ...base, deepDepthM: 0.8 })).toThrow(
      /deep end/,
    );
    expect(() =>
      calculateSwimmingPool({ ...base, turnoverHours: Number.NaN }),
    ).toThrow(/Turnover time/);
  });
});
