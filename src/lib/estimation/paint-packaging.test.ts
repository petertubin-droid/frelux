import { describe, expect, it } from "vitest";
import {
  LITRES_PER_US_GALLON,
  US_FIVE_GALLON_LITRES,
  US_QUART_LITRES,
  marketSellsPaintByGallon,
  paintPackLabel,
  paintPackNoun,
  resolvePaintPackLitres,
  resolvePaintPacks,
} from "@/lib/estimation/paint-packaging";
import {
  getPackSizeLitres,
  getSourcePackSizeLitres,
} from "@/lib/estimation/paint-engine";
import type { EstimationCalcRule, EstimationProduct } from "@/types/estimation";

const bucketRule: EstimationCalcRule = {
  id: "r1",
  calculator_type: "painting",
  rule_key: "pack_size_bucket_litres",
  rule_value: { litres: 20 },
  description: null,
  is_active: true,
  created_at: "2026-01-01",
  updated_at: "2026-01-01",
} as unknown as EstimationCalcRule;

describe("paint packaging by market", () => {
  it("buys metric markets in 20 L buckets", () => {
    // GB is no longer in this list: its shelf is litre tins of 5 L.
    for (const market of ["NG", "CA", "AU", "ZA", null, undefined]) {
      expect(marketSellsPaintByGallon(market)).toBe(false);
      expect(resolvePaintPackLitres(market)).toBe(20);
    }
  });

  it("buys US markets by the gallon", () => {
    expect(marketSellsPaintByGallon("US")).toBe(true);
    // The default purchase container is the can on the shelf, not the
    // contractor pail. The ladder below still knows about the pail.
    expect(resolvePaintPackLitres("US")).toBeCloseTo(LITRES_PER_US_GALLON, 6);
    const packs = resolvePaintPacks("US");
    expect(packs.map((p) => p.label)).toEqual(["1 qt", "1 gal", "5 gal"]);
    // the ladder must be real volumes, not round numbers
    expect(packs[0].litres).toBeCloseTo(US_QUART_LITRES, 6);
    expect(packs[1].litres).toBeCloseTo(LITRES_PER_US_GALLON, 6);
    expect(packs[2].litres).toBeCloseTo(18.927, 3);
  });

  it("names containers the way the market names them", () => {
    expect(paintPackLabel(18.92705892, "US")).toBe("5 gal");
    expect(paintPackLabel(3.785411784, "US")).toBe("1 gal");
    expect(paintPackLabel(20, "US")).toBe("20 L");
    expect(paintPackLabel(20, "NG")).toBe("20 L");
    expect(paintPackNoun(18.92705892, "US")).toBe("drum");
    expect(paintPackNoun(3.785411784, "US")).toBe("can");
    expect(paintPackNoun(20, "NG")).toBe("bucket");
  });

  it("never invents a container name for an unusual volume", () => {
    expect(paintPackLabel(7.5, "US")).toBe("7.5 L");
    expect(paintPackNoun(7.5, "US")).toBe("container");
    expect(paintPackLabel(0, "US")).toBe("");
  });
});

describe("engine pack size resolution", () => {
  it("keeps the 20 L rule for metric markets", () => {
    expect(getPackSizeLitres(null, bucketRule, "NG")).toBe(20);
    // GB sells 5 L tins, so the global rule does not reach it.
    expect(getSourcePackSizeLitres(null, null, "GB")).toBe(5);
    expect(getPackSizeLitres(null, null, "GB")).toBe(20);
  });

  it("refuses to quote a 20 L bucket in a gallon market", () => {
    expect(getPackSizeLitres(null, bucketRule, "US")).toBe(20);
    const litres = getSourcePackSizeLitres(null, bucketRule, "US");
    expect(litres).toBeCloseTo(LITRES_PER_US_GALLON, 6);
    expect(litres).not.toBe(20);
    expect(litres).not.toBeCloseTo(US_FIVE_GALLON_LITRES, 3);
  });

  it("still lets a product row declare its own container", () => {
    const product = {
      standard_pack_size: 3.785411784,
    } as unknown as EstimationProduct;
    expect(getPackSizeLitres(product, bucketRule, "US")).toBe(20);
    expect(getSourcePackSizeLitres(product, bucketRule, "US")).toBeCloseTo(
      LITRES_PER_US_GALLON,
      6,
    );
  });

  it("does not change behaviour when no market is supplied", () => {
    expect(getPackSizeLitres(null, bucketRule)).toBe(20);
    expect(getPackSizeLitres(null, null)).toBe(20);
  });
});

describe("paint packaging, UK shelf", () => {
  it("sells a UK customer litre tins, not a 20 litre bucket", () => {
    // Dulux Trade Vinyl Matt is listed in 2.5 L and 5 L; a 20 L bucket of wall
    // emulsion is not a UK shelf product, and every non-US market used to be
    // quoted one.
    expect(resolvePaintPackLitres("GB")).toBe(5);
    expect(resolvePaintPacks("GB").map((p) => p.label)).toEqual([
      "1 L",
      "2.5 L",
      "5 L",
    ]);
    expect(paintPackLabel(5, "GB")).toBe("5 L");
    expect(paintPackNoun(5, "GB")).toBe("tin");
  });

  it("leaves metric and US markets as they were", () => {
    expect(resolvePaintPackLitres("NG")).toBe(20);
    expect(resolvePaintPackLitres("US")).toBeCloseTo(3.785411784, 9);
    expect(resolvePaintPacks("NG").map((p) => p.label)).toEqual([
      "1 L",
      "4 L",
      "20 L",
    ]);
  });

  it("lets a verified shelf beat the global 20 litre rule", () => {
    // The bucket rule is one global row written as 20 litres.
    const globalRule = {
      id: "r1",
      rule_key: "pack_size_bucket_litres",
      calculator_type: "paint",
      rule_value: { litres: 20 },
      rule_status: "verified_frelux",
      description: null,
      is_active: true,
      created_at: "2026-01-01",
      updated_at: "2026-01-01",
    } as never;
    expect(getSourcePackSizeLitres(null, globalRule, "GB")).toBe(5);
    expect(getPackSizeLitres(null, globalRule, "GB")).toBe(20);
    expect(getPackSizeLitres(null, globalRule, "NG")).toBe(20);
  });
});
