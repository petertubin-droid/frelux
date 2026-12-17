import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchEstimationMaterials = vi.fn();
const fetchMarketPriceBook = vi.fn();
vi.mock("@/lib/estimation/queries", () => ({
  fetchEstimationMaterials: (...a: unknown[]) => fetchEstimationMaterials(...a),
  fetchMarketPriceBook: (...a: unknown[]) => fetchMarketPriceBook(...a),
}));

import {
  BUILD_TO_ROOF_PRICE_SLUGS,
  resolveBuildToRoofBookPrices,
} from "@/lib/estimation/build-to-roof-price-book";
import { DEFAULT_PRICES } from "@/lib/estimation/build-to-roof-engine";
import { FALLBACK_PRICES } from "@/lib/estimation/price-scanner";

function book(entries: Record<string, number>, fromReference: string[] = []) {
  const slugs = Object.keys(entries);
  fetchEstimationMaterials.mockResolvedValue({
    data: slugs.map((slug) => ({ id: `id-${slug}`, slug })),
    error: null,
  });
  fetchMarketPriceBook.mockResolvedValue({
    byRef: new Map(slugs.map((s) => [`id-${s}`, entries[s]])),
    fromReference: new Set(fromReference.map((s) => `id-${s}`)),
  });
}

describe("Build-to-Roof prices come from the price book", () => {
  beforeEach(() => vi.clearAllMocks());

  it("maps every numeric Build-to-Roof price to a price-book slug", () => {
    const numericKeys = Object.entries(DEFAULT_PRICES)
      .filter(([, v]) => typeof v === "number")
      .map(([k]) => k)
      .sort();
    expect(Object.keys(BUILD_TO_ROOF_PRICE_SLUGS).sort()).toEqual(numericKeys);
  });

  it("uses the same slugs the admin price updater writes", () => {
    for (const [key, entry] of Object.entries(FALLBACK_PRICES)) {
      const slug = (BUILD_TO_ROOF_PRICE_SLUGS as Record<string, string>)[key];
      if (slug) expect(slug).toBe((entry as { slug: string }).slug);
    }
  });

  it("takes the NG cement price from the book: NGN 13,000 per bag", async () => {
    book({ "cement-per-bag": 13000, "block-per-piece": 850 });
    const res = await resolveBuildToRoofBookPrices("NG");
    expect(fetchMarketPriceBook).toHaveBeenCalledWith("NG");
    expect(res.prices.cement_per_bag).toBe(13000);
    expect(res.prices.block_per_piece).toBe(850);
  });

  it("names the materials the book does not price instead of inventing them", async () => {
    book({ "cement-per-bag": 13000 });
    const res = await resolveBuildToRoofBookPrices("NG");
    expect(res.missing).toContain("granite_per_m3");
    expect(res.missing).not.toContain("cement_per_bag");
    expect(res.prices.granite_per_m3).toBeUndefined();
  });

  it("ignores zero prices and prices borrowed from another market's book", async () => {
    book({ "cement-per-bag": 13000, "sand-per-m3": 0 }, ["cement-per-bag"]);
    const res = await resolveBuildToRoofBookPrices("GH");
    expect(res.prices.cement_per_bag).toBeUndefined();
    expect(res.prices.sand_per_m3).toBeUndefined();
    expect(res.missing).toEqual(expect.arrayContaining(["cement_per_bag", "sand_per_m3"]));
  });

  it("keeps the pre-load reference figure in step with the book", () => {
    expect(DEFAULT_PRICES.cement_per_bag).toBe(13000);
    expect(FALLBACK_PRICES.cement_per_bag.price).toBe(13000);
  });
});
