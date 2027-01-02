import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  evaluateAutonomousPriceUpdate,
  medianOf,
} from "./autonomous-policy";

const REPO_ROOT = path.resolve(__dirname, "../../..");

describe("autonomous price updater policy", () => {
  it("computes medians across odd, even, unsorted, and invalid values", () => {
    expect(medianOf([120, 100, 110])).toBe(110);
    expect(medianOf([10, 40, 20, 30])).toBe(25);
    expect(medianOf([0, -5, Number.NaN, Number.POSITIVE_INFINITY])).toBeNull();
    expect(medianOf([42, -1, 0, Number.NaN])).toBe(42);
  });

  it("applies a single valid positive matching-currency observation without approval", () => {
    const decision = evaluateAutonomousPriceUpdate([
      {
        market: "US",
        materialSlug: "porcelain-tile",
        price: 24.5,
        currency: "usd",
        expectedCurrency: "USD",
        confidence: "low",
        retailer: "Tile Club",
      },
    ]);
    expect(decision.apply).toBe(true);
    expect(decision.medianPrice).toBe(24.5);
    expect(decision.acceptedCount).toBe(1);
    expect(decision.rejectedReason).toBeNull();
  });

  it("computes median across multiple sources and ignores invalid outliers", () => {
    const decision = evaluateAutonomousPriceUpdate([
      {
        market: "GB",
        materialSlug: "plywood-18mm",
        price: 42,
        currency: "GBP",
        expectedCurrency: "GBP",
      },
      {
        market: "GB",
        materialSlug: "plywood-18mm",
        price: 48,
        currency: "GBP",
        expectedCurrency: "GBP",
      },
      {
        market: "GB",
        materialSlug: "plywood-18mm",
        price: -10,
        currency: "GBP",
        expectedCurrency: "GBP",
      },
      {
        market: "GB",
        materialSlug: "plywood-18mm",
        price: 55,
        currency: "USD",
        expectedCurrency: "GBP",
      },
    ]);
    expect(decision.apply).toBe(true);
    expect(decision.medianPrice).toBe(45);
    expect(decision.acceptedCount).toBe(2);
  });

  it("refuses to publish when observation audit write failed", () => {
    const decision = evaluateAutonomousPriceUpdate(
      [
        {
          market: "AU",
          materialSlug: "tapware",
          price: 199,
          currency: "AUD",
          expectedCurrency: "AUD",
        },
      ],
      { observationWriteError: "disk full" },
    );
    expect(decision.apply).toBe(false);
    expect(decision.medianPrice).toBeNull();
    expect(decision.rejectedReason).toContain("observation write failed");
  });

  it("refuses zero, negative, non-finite, or wrong-currency prices", () => {
    const decision = evaluateAutonomousPriceUpdate([
      {
        market: "CA",
        materialSlug: "hardwood",
        price: 0,
        currency: "CAD",
        expectedCurrency: "CAD",
      },
      {
        market: "CA",
        materialSlug: "hardwood",
        price: -12,
        currency: "CAD",
        expectedCurrency: "CAD",
      },
      {
        market: "CA",
        materialSlug: "hardwood",
        price: Number.NaN,
        currency: "CAD",
        expectedCurrency: "CAD",
      },
      {
        market: "CA",
        materialSlug: "hardwood",
        price: 75,
        currency: "EUR",
        expectedCurrency: "CAD",
      },
    ]);
    expect(decision.apply).toBe(false);
    expect(decision.acceptedCount).toBe(0);
    expect(decision.medianPrice).toBeNull();
  });
});

describe("verified scan sources and autonomous scanner wiring", () => {
  it("lists 21 unique HTTPS JSON building-material catalogues with no CN or tools-only stores", () => {
    const verified = JSON.parse(
      fs.readFileSync(
        path.join(REPO_ROOT, "scripts/price-scan/verified-sources.json"),
        "utf8",
      ),
    ) as {
      sources: Array<{
        market: string;
        retailer: string;
        catalogue_url: string;
        building_products: number;
      }>;
      rejected: Array<{ market: string; reason: string }>;
    };
    const active = JSON.parse(
      fs.readFileSync(
        path.join(REPO_ROOT, "scripts/price-scan/sources.json"),
        "utf8",
      ),
    ) as {
      catalogues: Array<{
        market: string;
        retailer: string;
        url: string;
        currency: string;
        platform: string;
      }>;
    };

    expect(verified.sources).toHaveLength(21);
    expect(active.catalogues).toHaveLength(21);

    const urls = new Set(verified.sources.map((s) => s.catalogue_url));
    expect(urls.size).toBe(21);
    expect(new Set(active.catalogues.map((s) => s.url))).toEqual(urls);

    const markets = new Set(verified.sources.map((s) => s.market));
    for (const m of ["US", "GB", "AU", "CA", "IE", "NL", "MX", "ZA", "AE", "KE"]) {
      expect(markets.has(m)).toBe(true);
    }
    expect(markets.has("CN")).toBe(false);

    const banned = ["paintaccess.com.au", "toolstation.com", "screwfix.com"];
    for (const s of verified.sources) {
      expect(s.catalogue_url.startsWith("https://")).toBe(true);
      expect(s.building_products).toBeGreaterThanOrEqual(10);
      for (const host of banned) {
        expect(s.catalogue_url.includes(host)).toBe(false);
      }
    }

    for (const r of verified.rejected) {
      expect(r.market).toMatch(/^[A-Z]{2}$/);
      expect(r.reason.length).toBeGreaterThan(20);
    }
  });

  it("ships verified search links, fixes Takealot ZA, and flags dead OBI URLs", () => {
    const retailers = JSON.parse(
      fs.readFileSync(
        path.join(REPO_ROOT, "data/price-scan/retailers.json"),
        "utf8",
      ),
    ) as Array<{
      market: string;
      retailer: string;
      url_pattern: string;
      health?: string;
    }>;

    const byName = (name: string, market?: string) =>
      retailers.find(
        (r) => r.retailer === name && (!market || r.market === market),
      );

    for (const [name, market] of [
      ["Toolstation", "GB"],
      ["Toom", "DE"],
      ["Woodies", "IE"],
      ["ACE UAE", "AE"],
      ["Byggmax", "SE"],
    ]) {
      const row = byName(name, market);
      expect(row, `${name} (${market}) missing`).toBeDefined();
      expect(row?.url_pattern).toContain("https://");
      expect(row?.url_pattern).toContain("%s");
      expect(row?.health).toBe("ok");
    }

    expect(byName("Takealot", "ZA")?.url_pattern).toBe(
      "https://www.takealot.com/all?qsearch=%s",
    );

    for (const [name, market] of [
      ["OBI", "DE"],
      ["OBI CH", "CH"],
      ["OBI PL", "PL"],
    ]) {
      const row = byName(name, market);
      expect(row, `${name} (${market}) missing`).toBeDefined();
      expect(row?.health, `${name} (${market}) should be marked broken_url`).toBe(
        "broken_url",
      );
    }
  });

  it("configures migration SQL with exact schema columns, autonomous rules, and service_role-only grants", () => {
    const sql = fs.readFileSync(
      path.join(
        REPO_ROOT,
        "supabase/migrations/20270102100000_autonomous_scanner_sources_and_rules.sql",
      ),
      "utf8",
    );

    // Registers all 14 new catalogues
    for (const host of [
      "tileclub.com",
      "riadtile.com",
      "tilemart.com",
      "builddirect.com",
      "ukbuildingsupplies.co.uk",
      
      "directtilewarehouse.com",
      "buildmat.com.au",
      "highgrovebathrooms.com.au",
      "flooringonline.com",
      "kjpselecthardwoods.com",
      "timbertown.ca",
      "tilestyle.ie",
      "houtdirect.nl",
    ]) {
      expect(sql).toContain(host);
    }

    // Relaxes CHECK constraints before inserting 'low' / 1
    expect(sql).toContain("check (min_confidence in ('low', 'medium', 'high'))");
    expect(sql).toContain("check (min_agreeing_observations >= 1)");

    // Uses real market_material_prices column names and CHECK statuses
    expect(sql).toContain("a.verification_status in ('verified', 'unverified')");
    expect(sql).toContain("grp.observations_count");
    expect(sql).toContain("grp.source_url");
    expect(sql).not.toContain("grp.observation_count");
    expect(sql).not.toContain("grp.last_source_url");

    // No manual-origin block or approval gate
    expect(sql).not.toContain("current_row.origin = 'manual'");
    expect(sql).toContain("estimation_price_history");
    expect(sql).toContain("security definer");
    expect(sql).toContain("set search_path to 'public'");
    expect(sql).toContain(
      "revoke all on function public.apply_market_material_prices(text)",
    );
    expect(sql).toContain("to service_role");
  });

  it("wires price-intel-scan edge function to autonomous approval-free mode with integrity guards", () => {
    const fn = fs.readFileSync(
      path.join(REPO_ROOT, "supabase/functions/price-intel-scan/index.ts"),
      "utf8",
    );

    expect(fn).toContain(
      "const autonomousMode = parsedBody.require_approval !== true;",
    );
    expect(fn).toContain("if (observationsError)");
    expect(fn).toContain("if (!Number.isFinite(price) || price <= 0) return false;");
    expect(fn).toContain("if (expectedCurrency && actual !== expectedCurrency) return false;");
    expect(fn).toContain("if (!autonomousMode && rule)");
    expect(fn).toContain("autonomous: autonomousMode,");
    const closeSection = fn.slice(
      fn.indexOf('.from("price_scan_runs")'),
      fn.indexOf("return new Response("),
    );
    expect(closeSection).not.toContain("autonomous: autonomousMode");
    const responseSection = fn.slice(fn.indexOf("return new Response("));
    expect(responseSection).toContain("autonomous: autonomousMode,");
    expect(fn).toContain('estimation_price_history');
  });
});
