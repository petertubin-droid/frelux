/**
 * The prerendered drywall page and the engine must describe the same packs.
 *
 * scripts/lib/drywall-page.mjs writes the market pack table a crawler reads.
 * src/lib/estimation/drywall-sku.ts decides what the calculator orders. If the
 * two drift, the page promises a 4.5 gal pail to a market the engine serves in
 * 20 kg bags, which is exactly the kind of quiet error a static page hides.
 */
import { describe, expect, it } from "vitest";
import { DRYWALL_SKU_PROFILES } from "@/lib/estimation/drywall-sku";
import {
  PACK_ROWS,
  renderDrywallPage,
} from "../../../../scripts/lib/drywall-page.mjs";

const ROW_MARKET: Record<string, string> = {
  "United States": "US",
  Canada: "CA",
  "United Kingdom": "GB",
  Mexico: "MX",
  "United Arab Emirates": "AE",
  China: "CN",
  Nigeria: "NG",
};

describe("drywall page copy matches the engine", () => {
  it("lists every market the engine carries a profile for", () => {
    const pageMarkets = PACK_ROWS.map((row) => ROW_MARKET[row.market]).sort();
    expect(pageMarkets).toEqual(Object.keys(DRYWALL_SKU_PROFILES).sort());
  });

  it("names the same board and jointing pack the engine orders", () => {
    for (const row of PACK_ROWS) {
      const profile = DRYWALL_SKU_PROFILES[ROW_MARKET[row.market]];
      expect(profile, row.market).toBeDefined();
      expect(row.board).toBe(profile.board.unitLabel);
      expect(row.jointing).toBe(profile.compound.unitLabel);
      expect(row.fixings).toBe(profile.screw.unitLabel);
    }
  });

  it("carries the rate-pending rule in the static HTML", () => {
    const html = renderDrywallPage();
    expect(html).toContain("Rate pending");
    expect(html).toContain("furring channel");
    expect(html).toContain("ceiling");
    // The editorial standard: no em or en dashes in FRELUX copy.
    expect(html).not.toContain("\u2014");
    expect(html).not.toContain("\u2013");
  });
});
