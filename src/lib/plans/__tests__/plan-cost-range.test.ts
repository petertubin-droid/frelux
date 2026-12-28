import { describe, expect, it } from "vitest";

import { planCostRange } from "@/lib/plans/plan-cost-range";
import type { PlanPrice } from "@/lib/plans/plan-pricing";

const naira = (total: number): { price: PlanPrice } => ({
  price: { total, perM2: 0, currency: "NGN", symbol: "₦", tier: "standard" },
});

describe("planCostRange", () => {
  it("states the cheapest and dearest plan, rounded to the naira", () => {
    const range = planCostRange([naira(41_832_650.4), naira(74_232_983.2), naira(50_000_000)]);
    expect(range).toMatchObject({ low: 41_832_650, high: 74_232_983, count: 3 });
    expect(range!.sentence("Nigeria")).toBe(
      "In Nigeria, the 3 plans on this page cost ₦41,832,650 to ₦74,232,983 to build, each priced stage by stage from the market price book.",
    );
  });

  it("leaves out plans the market could not price instead of reading them as free", () => {
    const range = planCostRange([{ price: null }, naira(0), naira(20_000_000), naira(30_000_000)]);
    expect(range).toMatchObject({ low: 20_000_000, high: 30_000_000, count: 2 });
  });

  it("names one figure when only one plan is priced", () => {
    expect(planCostRange([naira(9_000_000), { price: null }])!.sentence("Nigeria")).toBe(
      "In Nigeria, the plan on this page costs ₦9,000,000 to build, each priced stage by stage from the market price book.",
    );
  });

  it("says nothing when no plan is priced", () => {
    expect(planCostRange([{ price: null }])).toBeNull();
    expect(planCostRange([])).toBeNull();
  });
});
