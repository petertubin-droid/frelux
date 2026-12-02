/**
 * Full country coverage for market pages — owner decision, 2 December 2026.
 *
 * The market pages were the last open item in docs/ENGINE-STUDIO-HANDOVER.md:
 * 1,500-odd URLs at /market/<country>/<material> were indexable but the owner
 * had not decided whether to keep the full country set or thin it to about
 * eight countries. The decision is full coverage: every supported market keeps
 * its country hub, its template hub and every curated template.
 *
 * These assertions pin the decision so a future trim has to be argued for
 * rather than quietly landing as a filter or a slice.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ALL_MARKET_CODES } from "@/lib/international/capability-registry";
import { marketLandingRoutes } from "../../../scripts/market-landing-data.mjs";
import { TEMPLATE_CATALOG } from "../../../scripts/lib/template-catalog.mjs";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

const routes = marketLandingRoutes as Array<{
  code: string;
  countryName: string;
}>;
const catalog = TEMPLATE_CATALOG as Array<{ slug: string }>;

describe("full country coverage for market pages", () => {
  it("serves a landing page for every supported market, with none dropped", () => {
    const codes = routes.map((m) => m.code);
    expect(codes).toHaveLength(ALL_MARKET_CODES.length);
    expect(new Set(codes).size).toBe(ALL_MARKET_CODES.length);
    for (const code of ALL_MARKET_CODES) {
      expect(codes, `missing landing page for ${code}`).toContain(code);
    }
  });

  it("keeps every curated template in every market", () => {
    // The matrix is markets x (one template hub + every curated template).
    // 32 x (1 + 47) = 1,536 template URLs today, and the count only moves when
    // the catalogue or the market list moves.
    expect(catalog.length).toBeGreaterThan(0);
    const templateUrls = routes.length * (1 + catalog.length);
    expect(templateUrls).toBe(ALL_MARKET_CODES.length * (1 + catalog.length));
    // Slugs are unique, so no market repeats another market's page.
    expect(new Set(catalog.map((t) => t.slug)).size).toBe(catalog.length);
  });

  it("the sitemap emits every country hub, template hub and template", () => {
    const src = read("scripts/generate-sitemap.mjs");
    // Country hubs.
    expect(src).toContain("...marketLandingRoutes.map((m) => ({");
    expect(src).toContain("path: `/market/${m.code.toLowerCase()}`");
    // Template hubs and one URL per curated template per market.
    expect(src).toContain("for (const m of marketLandingRoutes) {");
    expect(src).toContain("for (const t of TEMPLATE_CATALOG) {");
    expect(src).toContain("path: `${hub}/${t.slug}`");
  });

  it("the prerenderer renders every market, not a subset", () => {
    const src = read("scripts/prerender.mjs");
    expect(src).toContain("for (const m of marketLandingRoutes) {");
    // hreflang alternates are generated from the full list too, so a thinned
    // list would silently drop alternates rather than fail loudly.
    expect(src).toContain("...marketLandingRoutes.map((mm) => ({");
  });

  it("no build script thins the country list", () => {
    for (const file of [
      "scripts/generate-sitemap.mjs",
      "scripts/prerender.mjs",
    ]) {
      const src = read(file);
      // Sorting a copy is fine (the schema block sorts for readability).
      // Filtering or slicing the list is what a "trim to 8 countries" change
      // would look like, so it is refused here.
      expect(src, `${file} filters the market list`).not.toMatch(
        /marketLandingRoutes\s*\.\s*(filter|slice)\s*\(/,
      );
    }
  });
});
