import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * The 2026-12-28 SEO audit named the addresses Nigerian visitors search and
 * link for. Each one must permanently redirect to a page the site already
 * serves and lists in its sitemap, never to a 404 or a page Google cannot find.
 */
const ROOT = join(__dirname, "..", "..", "..");
const redirects = readFileSync(join(ROOT, "public/_redirects"), "utf8")
  .split("\n")
  .map((line) => line.trim())
  .filter((line) => line && !line.startsWith("#"))
  .map((line) => line.split(/\s+/));
const sitemap = readFileSync(join(ROOT, "public/sitemap.xml"), "utf8");

const AUDIT_ADDRESSES: Record<string, string> = {
  "/cost-of-building-2-bedroom-bungalow-nigeria": "/building-types/2br-bungalow/",
  "/cost-of-building-3-bedroom-bungalow-nigeria": "/building-types/3br-bungalow/",
  "/cost-of-building-4-bedroom-bungalow-nigeria": "/building-types/4br-bungalow/",
  "/cost-of-building-3-bedroom-duplex-nigeria": "/building-types/3br-duplex/",
  "/building-cost-nigeria": "/market/ng/",
  "/building-cost-in-nigeria": "/market/ng/",
  "/building-material-prices-nigeria": "/material-prices/",
  "/cement-price-in-nigeria-today": "/material-prices/",
};

const ruleFor = (from: string) => redirects.find(([source]) => source === from);

describe("SEO audit addresses", () => {
  it.each(Object.entries(AUDIT_ADDRESSES))(
    "%s sends visitors and crawlers to %s for good",
    (from, to) => {
      for (const variant of [from, `${from}/`]) {
        const rule = ruleFor(variant);
        expect(rule, `${variant} has no redirect`).toBeTruthy();
        expect(rule![1]).toBe(to);
        expect(rule![2], `${variant} must be a permanent 301`).toBe("301");
      }
    },
  );

  it.each([...new Set(Object.values(AUDIT_ADDRESSES))])(
    "%s is a real page listed in the sitemap",
    (to) => {
      expect(sitemap).toContain(`<loc>https://freluxtools.com${to}</loc>`);
    },
  );

  it("never redirects to another redirect, which Google treats as a chain", () => {
    const sources = new Set(redirects.map(([source]) => source));
    for (const to of Object.values(AUDIT_ADDRESSES)) {
      expect(sources.has(to), `${to} is itself redirected`).toBe(false);
      expect(sources.has(to.replace(/\/$/, "")), `${to} is itself redirected`).toBe(false);
    }
  });

  it("declares each source once, so the first match is the intended one", () => {
    const sources = redirects.map(([source]) => source);
    expect(new Set(sources).size).toBe(sources.length);
  });
});
