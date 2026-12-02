import { describe, expect, it } from "vitest";
import { mobilise } from "./mobilisation";

/**
 * Hand arithmetic, 25,000,000 contract, 45 km one way, 6 round trips at 2,500
 * per km, 2.5 per cent establishment, no floor:
 *
 *   transport     = 45 x 2 x 6 x 2,500 = 1,350,000
 *   establishment = max(0, 25,000,000 x 0.025) = 625,000
 *   total         = 1,975,000, which is 7.90% of the contract
 */
describe("mobilisation", () => {
  it("matches the hand arithmetic", () => {
    const r = mobilise({
      contract_sum: 25_000_000,
      distance_km: 45,
      trips: 6,
      cost_per_km: 2500,
      establishment_pct: 0.025,
      minimum_fee: 0,
    });
    expect(r.transport_cost).toBeCloseTo(1_350_000, 6);
    expect(r.establishment_cost).toBeCloseTo(625_000, 6);
    expect(r.total_cost).toBeCloseTo(1_975_000, 6);
    expect(r.percent_of_contract).toBeCloseTo(0.079, 10);
  });

  it("charges the round trip, not the one-way distance", () => {
    const there = mobilise({ contract_sum: 1000, distance_km: 10, trips: 1, cost_per_km: 100, establishment_pct: 0 });
    expect(there.transport_cost).toBeCloseTo(2000, 10);
  });

  it("holds the floor when the percentage would pay less", () => {
    const r = mobilise({
      contract_sum: 1_000_000,
      establishment_pct: 0.01,
      minimum_fee: 50_000,
    });
    expect(r.establishment_cost).toBe(50_000);
  });

  it("costs nothing but the establishment when there is no haulage", () => {
    const r = mobilise({ contract_sum: 2_000_000, establishment_pct: 0.02 });
    expect(r.transport_cost).toBe(0);
    expect(r.establishment_cost).toBeCloseTo(40_000, 6);
    expect(r.total_cost).toBeCloseTo(40_000, 6);
  });

  it("rejects a non-positive contract sum", () => {
    expect(() => mobilise({ contract_sum: 0 })).toThrow(/Contract sum/);
  });
});
