import { describe, it, expect } from "vitest";
import {
  marketHreflang,
  RENDERED_LANGUAGES,
} from "../../../scripts/lib/market-hreflang.mjs";

describe("market hreflang", () => {
  it("declares the language the page is actually written in", () => {
    // Market pages render in English for a crawler (the interface language
    // comes from a /{lang}/ prefix or a saved choice, never the market), so
    // the hreflang names English and the market's region.
    expect(marketHreflang("DE")).toBe("en-DE");
    expect(marketHreflang("BR")).toBe("en-BR");
    expect(marketHreflang("AE")).toBe("en-AE");
    expect(marketHreflang("JP")).toBe("en-JP");
    expect(marketHreflang("TH")).toBe("en-TH");
    expect(marketHreflang("IT")).toBe("en-IT");
    expect(marketHreflang("KR")).toBe("en-KR");
  });

  it("never emits a bare country code", () => {
    for (const code of ["US", "GB", "NG", "JP", "SA"]) {
      expect(marketHreflang(code)).toMatch(/^[a-z]{2}-[A-Z]{2}$/);
    }
  });

  it("only declares languages the interface renders", () => {
    for (const code of [
      "DE",
      "BR",
      "IT",
      "KR",
      "TH",
      "TR",
      "SE",
      "PL",
      "DK",
      "FI",
      "NO",
    ]) {
      const lang = marketHreflang(code).split("-")[0];
      expect(RENDERED_LANGUAGES.has(lang)).toBe(true);
    }
  });
});
