/**
 * The sitemap must not shrink because a build lacked the price book.
 *
 * Commit 3bf0a897 regenerated public/sitemap.xml on a machine without the
 * Supabase env vars and published 1,439 URLs in place of 2,344: every
 * /market/ page the site still serves vanished from the sitemap. The generator
 * now keeps what the committed file already advertises, and this pins the
 * parsing that makes that possible.
 */
import { describe, expect, it } from "vitest";
import { marketPathsFromSitemap } from "../../../scripts/lib/sitemap-market-fallback.mjs";

const entry = (path: string, extra = "") => `  <url>
    <loc>https://freluxtools.com${path}</loc>
    <lastmod>2026-12-14</lastmod>
    <changefreq>monthly</changefreq>
    <priority>0.6</priority>${extra}
  </url>`;

describe("marketPathsFromSitemap", () => {
  it("reads market URLs with their metadata", () => {
    const xml = `<?xml version="1.0" encoding="UTF-8"?><urlset>
${entry("/market/ng/")}
${entry("/market/ng/templates/standard-living-room-painting")}
${entry("/steel-framing-calculator/")}
</urlset>`;
    const kept = marketPathsFromSitemap(xml);
    expect(kept.map((r) => r.path)).toEqual([
      "/market/ng",
      "/market/ng/templates/standard-living-room-painting",
    ]);
    expect(kept[0]).toMatchObject({
      priority: "0.6",
      changefreq: "monthly",
      lastmod: "2026-12-14",
    });
  });

  it("keeps nothing but market pages, and nothing twice", () => {
    const xml = `<urlset>${entry("/market/us/")}${entry("/market/us/")}${entry("/paint-calculator/")}${entry("/faq/steel-framing/")}</urlset>`;
    expect(marketPathsFromSitemap(xml).map((r) => r.path)).toEqual([
      "/market/us",
    ]);
  });

  it("survives an empty or malformed sitemap", () => {
    expect(marketPathsFromSitemap("")).toEqual([]);
    expect(marketPathsFromSitemap("<urlset></urlset>")).toEqual([]);
    expect(marketPathsFromSitemap(null)).toEqual([]);
    expect(
      marketPathsFromSitemap(
        "<url><loc>https://elsewhere.example/market/ng</loc></url>",
      ),
    ).toEqual([]);
  });
});
