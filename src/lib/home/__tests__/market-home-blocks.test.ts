import { describe, expect, it } from "vitest";

import { buildBuildingCostTable } from "@/lib/home/building-cost-table";
import { buildFullBuildingSample } from "@/lib/home/bungalow-sample";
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
    // Six structure cards plus the two ceiling materials a Nigerian buyer
    // asks for: POP cement by the bag and polystyrene board by the sheet.
    expect(strip.materials.length).toBe(8);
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
    const labels = strip.materials.map((material) => material.label);
    expect(labels).toContain("POP cement");
    expect(labels).toContain("Polystyrene ceiling board");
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
  const tiers = ["economy", "standard", "luxury"] as const;

  it("lists the house classes the reference market builds, the sample's house first", () => {
    expect(table.rows.map((row) => row.presetId)).toEqual([
      "wa-2br-bungalow",
      "wa-self-contained",
      "wa-2br-flat",
      "wa-3br-bungalow",
      "wa-3br-duplex",
      "wa-4br-bungalow",
      "wa-4br-duplex",
    ]);
    expect(table.currency).toBe("NGN");
  });

  it("prices every tier of every house, rising with the finish", () => {
    for (const row of table.rows) {
      for (const tier of tiers) {
        expect(row[tier]).not.toBeNull();
        expect(Number.isFinite(row[tier]!)).toBe(true);
        expect(row[tier]!).toBeGreaterThan(0);
      }
      expect(row.standard!).toBeGreaterThan(row.economy!);
      expect(row.luxury!).toBeGreaterThan(row.standard!);
    }
  });

  it("costs more for a bigger house of the same kind", () => {
    const row = (key: string) => table.rows.find((entry) => entry.key === key)!;
    for (const tier of tiers) {
      expect(row("3br-bungalow")[tier]!).toBeGreaterThan(
        row("2br-bungalow")[tier]!,
      );
      expect(row("2br-flat")[tier]!).toBeGreaterThan(row("1br-flat")[tier]!);
      expect(row("4br-bungalow")[tier]!).toBeGreaterThan(
        row("3br-bungalow")[tier]!,
      );
      expect(row("4br-duplex")[tier]!).toBeGreaterThan(
        row("3br-duplex")[tier]!,
      );
    }
  });

  it("prints the worked sample's own tier totals on its 2 bedroom bungalow row", () => {
    const full = buildFullBuildingSample("NG");
    const row = table.rows.find((entry) => entry.key === "2br-bungalow")!;
    expect(row.presetId).toBe(full.building.presetId);
    for (const tier of tiers) {
      const total = full.tiers.find((entry) => entry.key === tier)!.pricedTotal;
      expect(row[tier]).toBe(Math.round(total));
    }
  });

  it("prices the duplex over two storeys with its slab and stair included", () => {
    const duplex = table.rows.find((entry) => entry.key === "3br-duplex")!;
    const bungalow = table.rows.find((entry) => entry.key === "3br-bungalow")!;
    expect(duplex.storeys).toBe(2);
    expect(duplex.excludes).toEqual([]);
    expect(duplex.economy!).toBeGreaterThan(bungalow.economy!);
  });

  it("keeps a double-storey house out of the 4 bedroom bungalow row", () => {
    const za = buildBuildingCostTable("ZA");
    const row = za.rows.find((entry) => entry.key === "4br-bungalow")!;
    expect(row.presetId).toBe("sa-4br-bungalow");
    expect(row.storeys).toBe(1);
  });
});
