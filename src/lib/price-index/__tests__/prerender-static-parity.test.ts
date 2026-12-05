/**
 * The prerendered price index and the live page must agree.
 *
 * scripts/lib/price-index-static.mjs bakes the medians into static HTML at
 * build time, and src/lib/price-index/stats.ts computes them in the browser.
 * Two implementations of one rule drift unless something pins them together:
 * this compares them on the same fixture, and checks the page size the static
 * writer assumes.
 */
import { describe, expect, it } from "vitest";
import { computeStats } from "@/lib/price-index/stats";
import { toSamples } from "@/lib/price-index/resolver";
import { PRICE_INDEX_PAGE_SIZE } from "@/lib/price-index/pagination";
import {
  PRICE_INDEX_PAGE_SIZE as STATIC_PAGE_SIZE,
  indexRows,
  paginateRows,
  pagePath,
} from "../../../../scripts/lib/price-index-static.mjs";

const listing = (over: Record<string, unknown>) => ({
  material_id: "m-1",
  name: "Material",
  slug: "material",
  category: "cement",
  sale_unit: "50 kg bag",
  price: 50000,
  currency: "NGN",
  price_kind: "retail",
  market: "NG",
  city_slug: "lagos",
  supplier_name: "Depot A",
  source_url: null,
  price_source: "supplier price list",
  effective_date: "2026-10-28",
  verified_at: null,
  verification_status: "reported",
  supporting_submissions: 1,
  is_active: true,
  price_type: "material",
  ...over,
});

const MATERIALS = [
  { id: "m-1", name: "Cement", slug: "cement", category: "cement" },
  { id: "m-2", name: "Sharp sand", slug: "sharp-sand", category: "sand" },
];

describe("prerendered price index parity", () => {
  it("assumes the same page size as the live page", () => {
    expect(STATIC_PAGE_SIZE).toBe(PRICE_INDEX_PAGE_SIZE);
  });

  it("publishes the same median and sample count as the live statistics", () => {
    const prices = [
      listing({ ref_id: "m-1", price: 50000, supplier_name: "Depot A" }),
      listing({ ref_id: "m-1", price: 51000, supplier_name: "Depot B" }),
      listing({ ref_id: "m-1", price: 52000, supplier_name: "Depot C" }),
      // One source only: published as an estimate, never as a market figure.
      listing({ ref_id: "m-2", price: 30000, supplier_name: "Depot A" }),
    ];

    const staticRows = indexRows(prices, MATERIALS);
    const cement = staticRows.find((row) => row.materialId === "m-1")!;
    const sand = staticRows.find((row) => row.materialId === "m-2")!;

    const live = computeStats(toSamples(prices as never), {
      allowEstimatedRange: true,
    });
    if (live.status !== "ok") throw new Error("fixture must produce a figure");
    expect(cement.median).toBe(live.median);
    expect(cement.count).toBe(live.counted ?? live.count);
    // Both are listed: a promoted price is usable. Only the one with three
    // independent sources is called a market figure.
    expect(cement.marketFigure).toBe(true);
    expect(cement.evidenceLabel).toContain("independent sources");
    expect(sand.marketFigure).toBe(false);
    expect(sand.evidenceLabel).toContain("Estimate");
  });

  it("collapses repeat quotes from one source, as the live page does", () => {
    const prices = [
      listing({ ref_id: "m-1", price: 50000, supplier_name: "Depot A" }),
      listing({
        ref_id: "m-1",
        price: 99000,
        supplier_name: "Depot A",
        effective_date: "2026-11-01",
      }),
      listing({ ref_id: "m-1", price: 51000, supplier_name: "Depot B" }),
      listing({ ref_id: "m-1", price: 52000, supplier_name: "Depot C" }),
    ];
    const row = indexRows(prices, MATERIALS)[0];
    const live = computeStats(toSamples(prices as never), {
      allowEstimatedRange: true,
    });
    if (live.status !== "ok") throw new Error("fixture must produce a figure");
    expect(row.median).toBe(live.median);
    expect(row.independentSources).toBe(3);
    expect(row.marketFigure).toBe(true);
  });

  it("builds page one at the bare path and later pages at their own", () => {
    expect(pagePath(1)).toBe("/material-price-index");
    expect(pagePath(3)).toBe("/material-price-index/page/3");
    const paged = paginateRows(new Array(13).fill(0), 2, 12);
    expect(paged.pageCount).toBe(2);
    expect(paged.rows).toHaveLength(1);
  });
});
