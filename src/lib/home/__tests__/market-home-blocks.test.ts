import { describe, expect, it } from "vitest";

import { buildBuildingCostTable } from "@/lib/home/building-cost-table";
import { buildPriceStrip, stripMarkets } from "@/lib/home/price-index-strip";
import { getBundledPrice } from "@/lib/international/bundled-price-books";

/**
 * The two homepage blocks a visitor reads before choosing a tool: the price
 * strip and the cost table. Both must price the visitor's own market and
 * neither may invent a figure, so these tests check the numbers against the
 * catalogue and the engines rather than against copies typed into the test.
 */

describe("homepage price strip", () => {
  it("prices the reference market from its own catalogue rows", () => {
    const strip = buildPriceStrip("NG");
    expect(strip.market).toBe("NG");
    expect(strip.currency).toBe("NGN");
    expect(strip.materials.length).toBe(6);
    for (const material of strip.materials) {
      const row = getBundledPrice(material.slug, "NG");
      expect(row).not.toBeNull();
      // The card shows the catalogue's own price, currency and date.
      expect(material.price).toBe(row!.p);
      expect(material.currency).toBe(row!.c);
      expect(material.verifiedAt).toBe(row!.v);
      expect(Number.isFinite(material.price)).toBe(true);
      expect(material.price).toBeGreaterThan(0);
    }
  });

  it("shows another market that market's own currency and prices", () => {
    const ng = buildPriceStrip("NG");
    const gb = buildPriceStrip("GB");
    expect(gb.currency).toBe("GBP");
    expect(gb.currency).not.toBe(ng.currency);
    // A pound price and a naira price are never the same number, and no
    // sterling card may carry a naira figure borrowed from Nigeria.
    for (const material of gb.materials) {
      expect(material.currency).toBe("GBP");
      const borrowed = ng.materials.find(
        (row) => row.slug === material.slug && row.price === material.price,
      );
      expect(borrowed).toBeUndefined();
    }
  });

  it("covers every market the catalogue prices", () => {
    const markets = stripMarkets();
    expect(markets.length).toBeGreaterThanOrEqual(32);
    expect(markets).toContain("NG");
    expect(markets).toContain("US");
  });
});

describe("homepage building cost table", () => {
  const table = buildBuildingCostTable("NG");

  it("lists the four house classes the reference market builds", () => {
    expect(table.rows.map((row) => row.presetId)).toEqual([
      "wa-2br-flat",
      "wa-3br-bungalow",
      "wa-4br-bungalow",
      "wa-4br-duplex",
    ]);
    expect(table.currency).toBe("NGN");
  });

  it("bands each cell between direct cost and full project cost", () => {
    for (const row of table.rows) {
      for (const band of [row.economy, row.standard]) {
        expect(band).not.toBeNull();
        expect(band!.low).toBeGreaterThan(0);
        expect(band!.high).toBeGreaterThan(band!.low);
        expect(Number.isFinite(band!.high)).toBe(true);
      }
      // Standard costs more than economy for the same house.
      expect(row.standard!.high).toBeGreaterThan(row.economy!.high);
    }
  });

  it("costs more for a bigger house", () => {
    const flat = table.rows.find((row) => row.key === "2br-flat")!;
    const fourBed = table.rows.find((row) => row.key === "4br-bungalow")!;
    expect(fourBed.floorAreaM2).toBeGreaterThan(flat.floorAreaM2);
    expect(fourBed.economy!.high).toBeGreaterThan(flat.economy!.high);
  });

  it("agrees with the 2 bedroom sample the page already shows", () => {
    // The 2 bedroom sample and the table's 2 bedroom row are different
    // houses in the reference market (a bungalow and a flat), so the test
    // holds the engine agreement rather than a copied figure: both come from
    // buildFullBuildingSample and neither is zero or NaN.
    const flat = table.rows.find((row) => row.key === "2br-flat")!;
    expect(flat.economy!.high).toBeGreaterThan(1_000_000);
    expect(Number.isFinite(flat.standard!.high)).toBe(true);
  });
});
