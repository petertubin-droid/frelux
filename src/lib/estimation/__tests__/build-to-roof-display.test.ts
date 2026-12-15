import { describe, expect, it } from "vitest";
import {
  rebarStockLabel,
  studioCurrencyFor,
} from "@/lib/estimation/build-to-roof-display";

describe("Build-to-Roof display rules", () => {
  it("labels rebar with the market's own stock length", () => {
    expect(rebarStockLabel("NG")).toBe("12 m");
    expect(rebarStockLabel("US")).toBe("6.1 m");
    expect(rebarStockLabel("AU")).toBe("6 m");
    // An unknown market falls back to the 12 m default.
    expect(rebarStockLabel("ZZ")).toBe("12 m");
  });

  it("sends the selected market's currency to the Document Studio", () => {
    expect(studioCurrencyFor({ currencyCode: "USD" })).toBe("USD");
    expect(studioCurrencyFor({ currencyCode: "gbp" })).toBe("GBP");
    expect(studioCurrencyFor({ currencyCode: "" })).toBe("NGN");
    expect(studioCurrencyFor({})).toBe("NGN");
  });
});

import { longSpanPricePerM2 } from "@/lib/estimation/build-to-roof-engine";

describe("long span price order", () => {
  it("takes the per-metre price first, over 0.9 m of cover", () => {
    expect(
      longSpanPricePerM2({
        roofing_sheet_per_piece: 9000,
        roofing_sheet_per_m2: 7000,
        roofing_long_span_per_m: 4500,
      }),
    ).toBeCloseTo(5000, 6);
  });

  it("falls back to the per-m² price when the per-metre price is empty", () => {
    expect(
      longSpanPricePerM2({
        roofing_sheet_per_piece: 9000,
        roofing_sheet_per_m2: 7000,
        roofing_long_span_per_m: 0,
      }),
    ).toBe(7000);
  });
});
