/**
 * Searches FRELUXTOOLS was not found for (keyword report, 2026-12-27), each
 * pinned to the page that answers it. A search engine or an AI assistant can
 * only match a query to a page whose title, description or crawler-readable
 * body names it, so these fail when a rewrite drops the phrase, when the page
 * leaves the sitemap, or when llms.txt stops pointing at it.
 *
 * Every phrase sits on a page that does what the phrase says. No city price
 * pages are claimed: the price tracker records prices by market, not by city.
 */
import { readFileSync } from "fs";
import { join } from "path";
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import { HOME_SEO_DESCRIPTION, HOME_SEO_TITLE } from "@/pages/Home";
import {
  toolSeoDescription,
  toolSeoTitle,
} from "../../../scripts/lib/tool-seo.mjs";
import { LISTING_COPY } from "../../../scripts/lib/listing-copy.mjs";
import {
  MARKET_TITLE_LIMIT,
  marketLandingTitle,
} from "../../../scripts/lib/market-description.mjs";
import { marketLandingRoutes } from "../../../scripts/market-landing-data.mjs";
import { seoContentMap } from "../../../scripts/seo-content-map.mjs";
import { legalPageContent } from "../../../scripts/lib/legal-page-content.mjs";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");
const llms = read("public/llms.txt");
const sitemap = read("public/sitemap.xml");
const SITE = "https://freluxtools.com";

const tool = (path: string) => {
  const t = CONSTRUCTION_TOOLS.find(
    (x) => String(x.to).replace(/(.)\/$/, "$1") === path,
  );
  if (!t) throw new Error(`no registry tool at ${path}`);
  return t;
};
const listing = (path: string) => ({
  title: toolSeoTitle(tool(path)) as string,
  description: toolSeoDescription(tool(path)) as string,
});

describe("missed searches land on a page that names them", () => {
  it.each([
    ["/reinforcement", /reinforcement bar calculator/i],
    ["/blueprint-takeoff", /quantity takeoff software/i],
    ["/external-scaffolding-calculator", /scaffolding cost calculator/i],
    ["/boq-generator", /bill of quantities/i],
    ["/material-prices", /building material prices/i],
  ])("%s title carries %s", (path, phrase) => {
    expect(listing(path).title).toMatch(phrase);
  });

  it.each([
    ["/build-to-roof-estimator", /building material cost estimator/i],
    ["/boq-generator", /create a bill of quantities/i],
    ["/electrical", /MEP/],
    ["/electrical", /spreadsheet/i],
    ["/blueprint-takeoff", /construction plans/i],
  ])("%s description carries %s", (path, phrase) => {
    expect(listing(path).description).toMatch(phrase);
  });

  it("the homepage names the material calculators and free estimating software", () => {
    // The title is brand-led since 2026-12-31; the description carries the phrase.
    expect(HOME_SEO_TITLE).toMatch(/^FRELUX: .*Calculators/);
    expect(HOME_SEO_DESCRIPTION).toMatch(/free construction calculators/i);
    expect(HOME_SEO_DESCRIPTION).toMatch(/building costs in Nigeria/i);
    expect(read("index.html")).toContain(`content="${HOME_SEO_DESCRIPTION}"`);
  });

  it("the tools directory names construction material calculators", () => {
    expect(LISTING_COPY["/construction-tools"].title).toMatch(
      /Construction Material Calculators/,
    );
  });

  it("the Nigeria hub carries 'concrete calculator Nigeria' and links to the tools", () => {
    expect(marketLandingTitle("Nigeria")).toMatch(/Concrete Calculator Nigeria/);
    const body = (seoContentMap as Record<string, string>)["/market/ng"];
    expect(body).toContain('href="/concrete-takeoff-calculator/"');
    expect(body).toContain('href="/external-scaffolding-calculator/"');
    expect(body).toContain('href="/material-prices/"');
    expect(body).toContain("50 kg cement bags");
  });
});

describe("copy stays inside a result and true to the tool", () => {
  it("every market hub title fits and names its own country", () => {
    for (const m of marketLandingRoutes) {
      const title = marketLandingTitle(m.countryName);
      expect(title.length, m.code).toBeLessThanOrEqual(MARKET_TITLE_LIMIT);
      expect(title, m.code).toContain(m.countryName);
    }
  });

  it.each([
    "/reinforcement",
    "/blueprint-takeoff",
    "/external-scaffolding-calculator",
    "/boq-generator",
    "/material-prices",
    "/electrical",
    "/build-to-roof-estimator",
  ])("%s listing is served whole, not cut off", (path) => {
    const { title, description } = listing(path);
    expect(title.length).toBeLessThanOrEqual(62);
    // The clamp cuts at a word and adds a full stop, so a sentence that ran
    // over would still end in "." - compare with the authored copy.
    const authored = String(tool(path).seoDescription ?? "");
    expect(authored.length).toBeLessThanOrEqual(158);
    expect(description).toBe(authored);
  });

  it("paid preview tools are not sold as free in their titles", () => {
    for (const path of ["/reinforcement", "/concrete-takeoff-calculator"]) {
      expect(listing(path).title, path).not.toMatch(/\bfree\b/i);
    }
  });

  it("the scaffolding listing names both price sources the page uses", () => {
    const page = read("src/pages/ExternalScaffoldingEstimator.tsx");
    expect(page).toContain("applyPriceBook(");
    expect(page).toContain("mergePriceOverrides(");
    expect(listing("/external-scaffolding-calculator").description).toMatch(
      /price book or rates you enter/,
    );
  });

  it("the electrical listing only promises the CSV export the page offers", () => {
    expect(read("src/pages/ElectricalEstimator.tsx")).toContain("downloadCsv(");
    expect(listing("/electrical").description).not.toMatch(/excel|xlsx/i);
  });
});

describe("crawler and answer-engine layers agree", () => {
  const pages = [
    "/construction-tools",
    "/build-to-roof-estimator",
    "/concrete-takeoff-calculator",
    "/market/ng",
    "/reinforcement",
    "/external-scaffolding-calculator",
    "/blueprint-takeoff",
    "/boq-generator",
    "/electrical",
    "/plumbing",
    "/material-prices",
  ];

  it.each(pages)("llms.txt points at %s/ in its served form", (path) => {
    expect(llms).toContain(`${SITE}${path}/`);
  });

  it.each(pages)("the sitemap lists %s/", (path) => {
    expect(sitemap).toContain(`<loc>${SITE}${path}/</loc>`);
  });

  it("llms.txt names every brand people ask an assistant about", () => {
    expect(llms).toMatch(/^# FRELUXTOOLS/);
    for (const name of ["FRELUXTOOLS", "FRELUX SMART CALC", "FRELUX"]) {
      expect(llms).toContain(name);
    }
  });

  it("llms.txt links only to served URLs, never to a redirect", () => {
    const urls = [...llms.matchAll(/https:\/\/freluxtools\.com[^\s)\]]*/g)].map(
      (m) => m[0],
    );
    expect(urls.length).toBeGreaterThan(20);
    for (const url of urls) {
      const path = url.slice(SITE.length);
      if (path === "") continue;
      const last = path.split("/").pop() ?? "";
      if (last.includes(".")) continue; // robots.txt, sitemap.xml, ads.txt
      expect(path.endsWith("/"), url).toBe(true);
    }
    // /calculators 301s to the tools directory.
    expect(llms).not.toContain(`${SITE}/calculators/`);
  });

  it("llms.txt does not claim the crawl is unrestricted", () => {
    expect(llms).not.toMatch(/no crawl restrictions/);
    expect(read("public/robots.txt")).toMatch(/Disallow: \/admin/);
  });

  it("the WebSite node carries the alternate names in both copies of the graph", () => {
    expect(read("index.html")).toContain(
      '"alternateName": ["FRELUXTOOLS", "FRELUX SMART CALC"]',
    );
    expect(read("src/lib/structured-data.ts")).toContain(
      'alternateName: ["FRELUXTOOLS", "FRELUX SMART CALC"]',
    );
  });

  it("the served About body says what FRELUXTOOLS is and does not overstate free use", () => {
    const about = (legalPageContent as Record<string, string>)["/about"];
    expect(about).toContain("FRELUXTOOLS, at freluxtools.com");
    expect(about).toContain("FRELUX SMART CALC");
    expect(about).toMatch(/Most calculators are free without an account/);
  });
});

describe("the static HTML keeps the title the visitor sees", () => {
  it("market hubs use the shared title in the prerender and the app", () => {
    expect(read("scripts/prerender.mjs")).toContain(
      "title: marketLandingTitle(m.countryName)",
    );
    expect(read("src/pages/MarketLanding.tsx")).toContain(
      "title: marketLandingTitle(bundle.masonry.countryName)",
    );
  });

  it("the tools directory sets the same title as its listing copy", () => {
    expect(read("src/pages/ConstructionTools.tsx")).toContain(
      `"${LISTING_COPY["/construction-tools"].title}"`,
    );
  });
});
