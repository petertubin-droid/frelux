import { describe, expect, it } from "vitest";
import { preliminaries } from "./preliminaries";

/**
 * Hand arithmetic, 25,000,000 of works over 24 weeks, 2 site staff at 180,000
 * a week, 45,000 a week facilities, no plant standing, 0.5 per cent insurance,
 * no bond, 250,000 handover:
 *
 *   staff         = 2 x 180,000 x 24 = 8,640,000   time-related
 *   facilities    = 45,000 x 24      = 1,080,000   time-related
 *   insurance     = 0.5% of works    =   125,000   percentage
 *   handover      =                     250,000   fixed
 *   total         = 10,095,000, which is 40.38% of the measured works
 */
const INPUT = {
  measured_works_total: 25_000_000,
  weeks: 24,
  staff_count: 2,
  staff_rate_per_week: 180_000,
  facilities_per_week: 45_000,
  insurance_pct: 0.5,
  handover_allowance: 250_000,
};

describe("preliminaries", () => {
  it("matches the hand arithmetic and groups the items", () => {
    const r = preliminaries(INPUT);
    expect(r.time_related_total).toBeCloseTo(9_720_000, 6);
    expect(r.percentage_total).toBeCloseTo(125_000, 6);
    expect(r.fixed_total).toBeCloseTo(250_000, 6);
    expect(r.total).toBeCloseTo(10_095_000, 6);
    expect(r.percent_of_works).toBeCloseTo(0.4038, 4);
  });

  it("separates time-related from fixed, because only one moves with the programme", () => {
    const short = preliminaries({ ...INPUT, weeks: 12 });
    // Half the weeks halves the staff and facilities, and leaves insurance and
    // handover alone.
    expect(short.time_related_total).toBeCloseTo(4_860_000, 6);
    expect(short.percentage_total).toBeCloseTo(125_000, 6);
    expect(short.fixed_total).toBeCloseTo(250_000, 6);
  });

  it("adds plant standing only when there is plant standing", () => {
    const without = preliminaries(INPUT);
    expect(without.items.some((item) => item.label === "Plant standing")).toBe(false);
    const with_ = preliminaries({ ...INPUT, plant_standing_per_week: 30_000 });
    expect(with_.items.some((item) => item.label === "Plant standing")).toBe(true);
    expect(with_.time_related_total).toBeCloseTo(9_720_000 + 30_000 * 24, 6);
  });

  it("charges the bond on the works, not on the preliminaries", () => {
    const r = preliminaries({ ...INPUT, bond_pct: 1 });
    expect(r.percentage_total).toBeCloseTo(125_000 + 250_000, 6);
  });

  it("lists every item with the basis it was costed on", () => {
    const r = preliminaries({ ...INPUT, plant_standing_per_week: 10_000 });
    for (const item of r.items) {
      expect(item.basis.length).toBeGreaterThan(0);
      expect(item.amount).toBeGreaterThan(0);
    }
  });

  it("rejects a non-positive measured works total", () => {
    expect(() => preliminaries({ ...INPUT, measured_works_total: 0 })).toThrow(
      /Measured works/,
    );
  });
});
