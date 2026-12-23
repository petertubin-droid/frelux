/**
 * The Merchant API page stays in the footer and sitemap until retailers are
 * connected (Owner decision, 2026-12-23). While it is indexed, the copy search
 * engines receive must say what the page itself says: a preview with sample
 * data and a planned endpoint, not live partner inventory.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { seoContentMap } from "../../../scripts/seo-content-map.mjs";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const PATH = "/developers/merchant-webhooks";

function prerenderEntry(): string {
  const src = read("scripts/prerender.mjs");
  const start = src.indexOf(`path: "${PATH}"`);
  expect(start).toBeGreaterThan(-1);
  return src.slice(start, src.indexOf("structuredData", start));
}

describe("Merchant API page: indexed copy matches the preview page", () => {
  it("stays linked from the footer and listed in the sitemap", () => {
    expect(read("src/components/layout/Footer.tsx")).toContain(
      `path: "${PATH}"`,
    );
    expect(read("public/sitemap.xml")).toContain(
      `https://freluxtools.com${PATH}/`,
    );
  });

  it("prerendered body says sample data, no retailer connected, endpoint not live", () => {
    const html = (seoContentMap as Record<string, string>)[PATH];
    expect(html).toMatch(/sample data/i);
    expect(html).toMatch(/No retailer is connected/);
    expect(html).toMatch(/planned, not live/);
    expect(html).not.toMatch(/api\.frelux\.com/);
    expect(html).not.toMatch(
      /Live inventory|Direct checkout|becomes an order/i,
    );
    expect(html).not.toMatch(/\bverified\b(?! nothing)/i);
  });

  it("search title and description do not claim live inventory or real supplier data", () => {
    const entry = prerenderEntry();
    expect(entry).toMatch(/Preview/);
    expect(entry).toMatch(/No retailer is connected yet/);
    expect(entry).not.toMatch(/Live Inventory|real supplier data/);
  });
});
