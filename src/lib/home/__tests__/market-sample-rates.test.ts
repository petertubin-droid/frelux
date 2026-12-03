import { describe, expect, it, vi } from "vitest";
import {
  fetchMarketSampleRates,
  marketSampleResolver,
} from "@/lib/home/market-sample-rates";

const rows = [
  {
    material_slug: "cement-per-bag",
    currency: "USD",
    current_price: "8.13",
    median_price: "8.13",
    supplier_price: null,
    local_estimate: null,
    verification_status: "unverified",
    last_verified_at: null,
    brand: "",
    specification: "",
    unit: "",
  },
  {
    material_slug: "sand-per-m3",
    currency: "USD",
    current_price: null,
    median_price: null,
    supplier_price: 13.65,
    local_estimate: null,
    verification_status: "verified",
    last_verified_at: "2026-12-01T00:00:00Z",
    brand: "",
    specification: "",
    unit: "",
  },
  {
    // A branded row is a different product and must not price the material.
    material_slug: "granite-per-m3",
    currency: "USD",
    current_price: "99.00",
    median_price: "99.00",
    supplier_price: null,
    local_estimate: null,
    verification_status: "verified",
    last_verified_at: "2026-12-01T00:00:00Z",
    brand: "Quarry Direct",
    specification: "",
    unit: "",
  },
  {
    material_slug: "block-per-piece",
    currency: "USD",
    current_price: "0.00",
    median_price: null,
    supplier_price: null,
    local_estimate: null,
    verification_status: "no_data",
    last_verified_at: null,
    brand: "",
    specification: "",
    unit: "",
  },
];

vi.mock("@/lib/supabase-lazy", () => ({
  getSupabase: async () => ({
    from: () => ({
      select: () => ({
        eq: () => ({
          limit: async () => ({ data: rows }),
        }),
      }),
    }),
  }),
}));

describe("market sample rates", () => {
  it("reads numeric strings, skips branded rows and rejects zero", async () => {
    const rates = await fetchMarketSampleRates("US");
    // Postgres numeric arrives as a string: 8.13 must be a number, not ignored.
    expect(rates["cement-per-bag"].p).toBe(8.13);
    expect(rates["cement-per-bag"].c).toBe("USD");
    expect(rates["sand-per-m3"].p).toBe(13.65);
    expect(rates["sand-per-m3"].s).toContain("verified");
    expect(rates["granite-per-m3"]).toBeUndefined();
    expect(rates["block-per-piece"]).toBeUndefined();
  });

  it("answers a resolver that the builder can use", async () => {
    const resolver = await marketSampleResolver("GB");
    expect(resolver).not.toBeNull();
    expect(resolver?.("cement-per-bag")?.p).toBe(8.13);
    expect(resolver?.("nothing-recorded")).toBeNull();
  });
});
