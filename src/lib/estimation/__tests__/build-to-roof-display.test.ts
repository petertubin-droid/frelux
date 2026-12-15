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
