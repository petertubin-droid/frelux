import { describe, it, expect } from "vitest";
import {
  FALLBACK_PRICES,
  US_REFERENCE_PRICES,
  GB_REFERENCE_PRICES,
  DE_REFERENCE_PRICES,
  AU_REFERENCE_PRICES,
  CA_REFERENCE_PRICES,
  IN_REFERENCE_PRICES,
  AE_REFERENCE_PRICES,
  SA_REFERENCE_PRICES,
  JP_REFERENCE_PRICES,
  FR_REFERENCE_PRICES,
  BR_REFERENCE_PRICES,
  MARKET_CATALOGS,
  MARKET_DEFAULTS,
  scanMaterialPrices,
  type ReferenceMarket,
} from "./price-scanner";

describe("estimation/price-scanner", () => {
  it("FALLBACK_PRICES has cement, block, sand, granite", () => {
    expect(FALLBACK_PRICES.cement_per_bag).toBeTruthy();
    expect(FALLBACK_PRICES.cement_per_bag.price).toBe(13000);
    expect(FALLBACK_PRICES.block_per_piece.price).toBe(800);
    expect(FALLBACK_PRICES.sand_per_m3).toBeTruthy();
    expect(FALLBACK_PRICES.granite_per_m3).toBeTruthy();
  });

  it("FALLBACK_PRICES has rebar entries", () => {
    expect(FALLBACK_PRICES.rebar_12mm_per_length.price).toBe(10500);
    expect(FALLBACK_PRICES.rebar_16mm_per_length.price).toBe(17000);
    expect(FALLBACK_PRICES.rebar_20mm_per_length.price).toBe(26000);
    expect(FALLBACK_PRICES.rebar_25mm_per_length.price).toBe(45000);
  });

  it("every catalog entry has a unit, a name and a material slug", () => {
    for (const [_key, val] of Object.entries(FALLBACK_PRICES)) {
      expect(val.unit.length).toBeGreaterThan(0);
      expect(val.name.length).toBeGreaterThan(0);
      expect(val.slug.length).toBeGreaterThan(0);
      // price is a positive reference OR null (no reference - admin must enter)
      if (val.price !== null) expect(val.price).toBeGreaterThan(0);
    }
  });

  it("catalog entries without a live price stay null, while synced electrical entries carry live values", () => {
    expect(FALLBACK_PRICES.plumb_pipe_hot.price).toBeNull();
    expect(FALLBACK_PRICES.window_aluminium.price).toBeNull();
    expect(FALLBACK_PRICES.elec_cable_lighting.price).toBeGreaterThan(0);
    expect(FALLBACK_PRICES.elec_breaker.price).toBeGreaterThan(0);
    expect(FALLBACK_PRICES.elec_cable_lighting.slug).toBe(
      "elec-cable-lighting",
    );
  });

  it("scanMaterialPrices returns a deterministic report of every entry", async () => {
    const report = await scanMaterialPrices({}, { market: "NG" });
    expect(report.materials_scanned).toBe(Object.keys(FALLBACK_PRICES).length);
    expect(report.results.length).toBe(Object.keys(FALLBACK_PRICES).length);
    expect(report.currency).toBe("NGN");
    expect(report.market_region).toBe("Nigeria");
    expect(report.materials_failed).toBe(0);
  });

  it("is deterministic: the same inputs produce the identical report twice", async () => {
    const a = await scanMaterialPrices(
      { "cement-per-bag": 9000 },
      { market: "NG" },
    );
    const b = await scanMaterialPrices(
      { "cement-per-bag": 9000 },
      { market: "NG" },
    );
    expect(
      a.results.map((r) => [
        r.material_key,
        r.configured_price,
        r.reference_price,
        r.change_percent,
      ]),
    ).toEqual(
      b.results.map((r) => [
        r.material_key,
        r.configured_price,
        r.reference_price,
        r.change_percent,
      ]),
    );
  });

  it("compares configured prices (keyed by slug) against the reference", async () => {
    const report = await scanMaterialPrices(
      { "cement-per-bag": 8000 },
      { market: "NG" },
    );
    const cement = report.results.find(
      (r) => r.material_key === "cement_per_bag",
    );
    expect(cement).toBeTruthy();
    expect(cement!.configured_price).toBe(8000);
    expect(cement!.reference_price).toBe(13000);
    // (13000 − 8000) / 8000 = +62.5%
    expect(cement!.change_percent).toBe(62.5);
  });

  it("unconfigured materials are reported as NOT CONFIGURED, never priced", async () => {
    const report = await scanMaterialPrices({}, { market: "NG" });
    const cement = report.results.find(
      (r) => r.material_key === "cement_per_bag",
    );
    expect(cement!.configured_price).toBeNull();
    expect(cement!.change_percent).toBeNull();
    expect(report.materials_unconfigured).toBeGreaterThan(0);
    // the reference is still shown for the admin to verify - not applied silently
    expect(cement!.reference_price).toBe(13000);
  });

  it("an entry with no reference reports low confidence and asks for admin entry", async () => {
    const report = await scanMaterialPrices({}, { market: "NG" });
    const unpriced = report.results.find(
      (r) => r.material_key === "plumb_pipe_hot",
    );
    expect(unpriced!.reference_price).toBeNull();
    expect(unpriced!.confidence).toBe("low");
  });
});

describe("estimation/price-scanner US catalog", () => {
  it("US_REFERENCE_PRICES covers the real US product set with slugs", async () => {
    const { US_REFERENCE_PRICES } =
      await import("@/lib/estimation/price-scanner");
    expect(Object.keys(US_REFERENCE_PRICES).length).toBeGreaterThanOrEqual(14);
    for (const entry of Object.values(US_REFERENCE_PRICES)) {
      expect(entry.slug).toBeTruthy();
      expect(entry.unit).toBeTruthy();
      expect(entry.name).toBeTruthy();
    }
  });

  it("US catalog prices are the verified retail values, never guesses", async () => {
    const { US_REFERENCE_PRICES } =
      await import("@/lib/estimation/price-scanner");
    expect(US_REFERENCE_PRICES.us_concrete_mix_bag.price).toBe(7.97);
    expect(US_REFERENCE_PRICES.us_behr_interior_gal.price).toBe(39.2);
    expect(US_REFERENCE_PRICES.us_zinsser_123_quart.price).toBe(16.97);
    expect(US_REFERENCE_PRICES.us_rmr86_gal.price).toBe(32.99);
  });

  it("the four formerly-unpriced US entries now carry verified retail prices", async () => {
    const { US_REFERENCE_PRICES } =
      await import("@/lib/estimation/price-scanner");
    expect(US_REFERENCE_PRICES.us_sand_50lb.price).toBe(8.99);
    expect(US_REFERENCE_PRICES.us_concrobium_gal.price).toBe(39.96);
    expect(US_REFERENCE_PRICES.us_kilz2_gal.price).toBe(24.99);
    expect(US_REFERENCE_PRICES.us_dap_amp_caulk.price).toBe(10.79);
    expect(US_REFERENCE_PRICES.us_sand_50lb.price_source).toContain(
      "Ace Hardware",
    );
  });

  it("scanMaterialPrices reviews the US catalog when market is US", async () => {
    const { scanMaterialPrices } =
      await import("@/lib/estimation/price-scanner");
    const report = await scanMaterialPrices({}, { market: "US" });
    expect(report.currency).toBe("USD");
    expect(report.market_region).toBe("United States");
    expect(
      report.results.some(
        (r) => r.material_slug === "us-quikrete-concrete-80lb",
      ),
    ).toBe(true);
    expect(report.results.every((r) => r.source.includes("US retail"))).toBe(
      true,
    );
  });

  it("refuses to scan without a market instead of assuming Nigeria", async () => {
    const { scanMaterialPrices } =
      await import("@/lib/estimation/price-scanner");
    const report = await scanMaterialPrices({}, {});
    expect(report.results).toEqual([]);
    expect(report.error).toContain("No market was supplied");
  });

  it("reviews the NG catalog when the market is named", async () => {
    const { scanMaterialPrices } =
      await import("@/lib/estimation/price-scanner");
    const report = await scanMaterialPrices({}, { market: "NG" });
    expect(report.currency).toBe("NGN");
    expect(
      report.results.some((r) => r.material_slug === "cement-per-bag"),
    ).toBe(true);
  });

  it("has reference catalogs only where market-priced references exist", () => {
    for (const [market, catalog] of Object.entries(MARKET_CATALOGS)) {
      if (
        market === "AE" ||
        market === "JP" ||
        market === "FR" ||
        market === "BR" ||
        market === "SA"
      ) {
        expect(Object.keys(catalog)).toHaveLength(0);
      } else {
        expect(Object.keys(catalog).length).toBeGreaterThan(0);
      }
      expect(MARKET_DEFAULTS[market as ReferenceMarket].currency).toBeTruthy();
    }
    // spot-check surveyed values (2026-10-10 web survey)
    expect(US_REFERENCE_PRICES.us_ice_water_shield.price).toBe(199);
    expect(GB_REFERENCE_PRICES.gb_thistle_multifinish.price).toBe(11.25);
    expect(DE_REFERENCE_PRICES.de_mp75.price).toBe(13.88);
    expect(AU_REFERENCE_PRICES.au_base_coat_45.price).toBe(52.9);
    expect(CA_REFERENCE_PRICES.ca_synko_tape.price).toBe(9.84);
    expect(IN_REFERENCE_PRICES.in_tractor_emulsion.price).toBe(2600);
  });

  it("Brazil scan never re-labels Mexican references as Brazilian prices", async () => {
    expect(BR_REFERENCE_PRICES).toEqual({});
    const report = await scanMaterialPrices({}, { market: "BR" });
    expect(report.currency).toBe("BRL");
    expect(report.market_region).toBe("Brazil");
    expect(report.materials_scanned).toBe(0);
    expect(report.results).toEqual([]);
  });

  it("France scan never re-labels German references as French prices", async () => {
    expect(FR_REFERENCE_PRICES).toEqual({});
    const report = await scanMaterialPrices({}, { market: "FR" });
    expect(report.currency).toBe("EUR");
    expect(report.market_region).toBe("France");
    expect(report.materials_scanned).toBe(0);
    expect(report.results).toEqual([]);
  });

  it("Japan scan never re-labels Canadian references as JPY", async () => {
    expect(JP_REFERENCE_PRICES).toEqual({});
    const report = await scanMaterialPrices({}, { market: "JP" });
    expect(report.currency).toBe("JPY");
    expect(report.market_region).toBe("Japan");
    expect(report.materials_scanned).toBe(0);
    expect(report.results).toEqual([]);
  });

  it("Saudi scan never re-labels US retail references as SAR", async () => {
    expect(SA_REFERENCE_PRICES).toEqual({});
    const report = await scanMaterialPrices({}, { market: "SA" });
    expect(report.currency).toBe("SAR");
    expect(report.market_region).toBe("Saudi Arabia");
    expect(report.materials_scanned).toBe(0);
    expect(report.results).toEqual([]);
  });

  it("UAE scan never re-labels US retail references as AED", async () => {
    expect(AE_REFERENCE_PRICES).toEqual({});
    const report = await scanMaterialPrices({}, { market: "AE" });
    expect(report.currency).toBe("AED");
    expect(report.market_region).toBe("United Arab Emirates");
    expect(report.materials_scanned).toBe(0);
    expect(report.results).toEqual([]);
  });

  it("scanMaterialPrices uses the per-market catalog, region and currency", async () => {
    const report = await scanMaterialPrices({}, { market: "GB" });
    expect(report.currency).toBe("GBP");
    expect(report.market_region).toBe("United Kingdom");
    const multifinish = report.results.find(
      (r) => r.material_key === "gb_thistle_multifinish",
    );
    expect(multifinish!.reference_price).toBe(11.25);
  });
});
