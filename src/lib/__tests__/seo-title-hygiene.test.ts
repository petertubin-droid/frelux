import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { loadToolRegistry } from "../../../scripts/lib/tool-registry.mjs";
import { FLOOR_PLAN_OCR_KEYWORDS } from "@/content/floor-plan-ocr";
import { PLAN_STUDIO_KEYWORDS } from "@/content/plan-studio";
import { listingCopyFor } from "../../../scripts/lib/listing-copy.mjs";

const ROOT = join(__dirname, "..", "..", "..");
const read = (rel: string) => readFileSync(join(ROOT, rel), "utf8");

describe("SEO title and metadata hygiene", () => {
  it("keeps critical head tags near the top of index.html with a trailing-slash root canonical", () => {
    const html = read("index.html");
    const bytes = Buffer.from(html, "utf8");

    const titleByte = bytes.indexOf("<title>");
    const descByte = bytes.indexOf('name="description"');
    const canonicalByte = bytes.indexOf('rel="canonical"');
    const ogTitleByte = bytes.indexOf('property="og:title"');

    expect(titleByte).toBeGreaterThan(0);
    expect(titleByte).toBeLessThan(3000);
    expect(descByte).toBeGreaterThan(0);
    expect(descByte).toBeLessThan(3000);
    expect(canonicalByte).toBeGreaterThan(0);
    expect(canonicalByte).toBeLessThan(3000);
    expect(ogTitleByte).toBeGreaterThan(0);
    expect(ogTitleByte).toBeLessThan(3000);

    expect(html).toContain('<link rel="canonical" href="https://freluxtools.com/" />');
    expect(html).toContain('<meta property="og:url" content="https://freluxtools.com/" />');
    expect(html).not.toContain('name="keywords"');
  });

  it("removes the retired FRELUX SMART CALC suffix from titles and useSeo", () => {
    const seoTs = read("src/lib/seo.ts");
    const prerender = read("scripts/prerender.mjs");
    const marketLanding = read("src/pages/MarketLanding.tsx");
    const priceIndex = read("src/pages/MaterialPriceIndex.tsx");

    expect(seoTs).not.toContain(": FRELUX SMART CALC");
    expect(marketLanding).not.toContain("| FRELUX SMART CALC");
    expect(priceIndex).not.toContain("| FRELUX SMART CALC");

    const titles = [...prerender.matchAll(/title:\s*(["'])(.*?)\1/g)].map(
      (m) => m[2],
    );
    expect(titles.length).toBeGreaterThan(100);
    expect(titles.filter((t) => /FRELUX SMART CALC/i.test(t))).toEqual([]);
    expect(prerender).not.toContain("<title>Page Not Found | FRELUX SMART CALC</title>");
    expect(prerender).toContain("listingCopyFor");
  });

  it("removes deprecated inline HowTo blocks from prerender and Plan pages", () => {
    expect(read("scripts/prerender.mjs")).not.toContain('"@type": "HowTo"');
    expect(read("src/pages/FloorPlanOcr.tsx")).not.toContain('"@type": "HowTo"');
    expect(read("src/pages/MathematicalPlanElevation.tsx")).not.toContain(
      '"@type": "HowTo"',
    );
  });

  it("keeps shared listing-copy titles and descriptions inside SERP limits", () => {
    const src = read("scripts/lib/listing-copy.mjs");
    const paths = [...src.matchAll(/^\s*"(\/[^"]*)":\s*\{/gm)].map((m) => m[1]);
    expect(paths.length).toBeGreaterThan(20);
    for (const p of paths) {
      const entry = listingCopyFor(p);
      expect(entry, p).toBeTruthy();
      expect(entry!.title.length, `${p} title`).toBeLessThanOrEqual(60);
      expect(entry!.title.length, `${p} title`).toBeGreaterThanOrEqual(25);
      expect(entry!.description.length, `${p} description`).toBeLessThanOrEqual(160);
      expect(entry!.description.length, `${p} description`).toBeGreaterThanOrEqual(120);
      expect(entry!.title, `${p} title`).not.toMatch(/FRELUX SMART CALC/i);
    }
  });

  it("keeps robots.txt, llms.txt, _redirects and _headers clean for crawling", () => {
    const robots = read("public/robots.txt");
    expect(robots).toContain("Allow: /plan-studio");
    expect(robots).toContain("Allow: /floor-plan-ocr");
    expect(robots).toContain("Allow: /design-plans");

    const llms = read("public/llms.txt");
    expect(llms).toContain("https://freluxtools.com/plan-studio/");
    expect(llms).toContain("https://freluxtools.com/floor-plan-ocr/");
    expect(llms).toContain("https://freluxtools.com/design-plans/");
    expect(llms).toMatch(/angled rooms/i);
    expect(llms).toMatch(/curved wall/i);

    const redirects = read("public/_redirects");
    expect(redirects).toContain("/roadmap /user-guide/ 301");
    expect(redirects).toContain("/roadmap/ /user-guide/ 301");

    const headers = read("public/_headers");
    expect(headers).not.toContain("X-XSS-Protection");
  });

  it("ships tailored 1200x630 social preview cards for top hubs and wires og:image:alt", () => {
    const prerender = read("scripts/prerender.mjs");
    const seoTs = read("src/lib/seo.ts");
    const faqGen = read("scripts/generate-faq-prerender.ts");
    const faqBuilt = read("scripts/generated/faq-prerender.mjs");
    const seoMap = read("scripts/seo-content-map.mjs");
    const indexHtml = read("index.html");

    for (const file of [
      "public/og/plan-studio.png",
      "public/og/floor-plan-ocr.png",
      "public/og/boq-generator.png",
      "public/og/build-to-roof-estimator.png",
      "public/og/material-price-index.png",
      "public/og/colors.png",
    ]) {
      const buf = readFileSync(join(ROOT, file));
      expect(buf.subarray(0, 8).toString("hex"), file).toBe("89504e470d0a1a0a");
      expect(buf.readUInt32BE(16), `${file} width`).toBe(1200);
      expect(buf.readUInt32BE(20), `${file} height`).toBe(630);
    }

    expect(prerender).toContain("og:image:alt");
    expect(prerender).toContain("twitter:image:alt");
    expect(prerender).toContain("route.ogImage || routeOg?.image");
    expect(seoTs).toContain("HUB_OG_IMAGES");
    expect(faqGen).not.toContain("FRELUX SMART CALC");
    expect(faqBuilt).not.toContain("FRELUX SMART CALC");
    expect(indexHtml).toContain('"url": "https://freluxtools.com/"');
    expect(indexHtml).toContain("https://www.youtube.com/@freluxtools");
    expect(indexHtml).not.toContain("?si=");
    expect(seoMap).toContain('href="/plan-studio/"');
    expect(seoMap).toContain('href="/floor-plan-ocr/"');
    expect(seoMap).toContain('href="/material-prices/"');
  });

  it("keeps Organization.knowsAbout, hub schemas and full tool descriptions clean", () => {
    const indexHtml = read("index.html");
    const editorial = read("src/lib/editorial.ts");
    const prerender = read("scripts/prerender.mjs");
    expect(indexHtml).toContain('"knowsAbout":');
    expect(editorial).toContain("knowsAbout: [...PUBLISHER.knowsAbout]");
    expect(prerender).toContain("photo to floor plan converter online");
    expect(prerender).toContain(JSON.stringify(FLOOR_PLAN_OCR_KEYWORDS));
    expect(prerender.split(JSON.stringify(PLAN_STUDIO_KEYWORDS)).length - 1).toBe(2);

    for (const [hubPath, expectedType] of [
      ["/boq-generator", '"@type": "SoftwareApplication"'],
      ["/construction-tools", '"@type": "CollectionPage"'],
      ["/global-markets", '"@type": "CollectionPage"'],
      ["/material-price-index", '"@type": "CollectionPage"'],
      ["/planning-approvals", '"@type": "CollectionPage"'],
      ["/templates", '"@type": "CollectionPage"'],
      ["/colors", '"@type": "CollectionPage"'],
    ] as const) {
      const start = prerender.indexOf(`path: "${hubPath}"`);
      expect(start, `${hubPath} start`).toBeGreaterThan(-1);
      const slice = prerender.slice(start, start + 2200);
      expect(slice, `${hubPath} ${expectedType}`).toContain(expectedType);
    }

    const tools = loadToolRegistry() as Array<{
      slug: string;
      seoTitle?: string;
      seoDescription?: string;
    }>;
    for (const t of tools) {
      if (t.seoDescription) {
        expect(
          t.seoDescription.length,
          `${t.slug} seoDescription raw length`,
        ).toBeLessThanOrEqual(158);
        expect(t.seoDescription, `${t.slug} dash`).not.toMatch(/[–—]/);
      }
      if (t.seoTitle) {
        expect(t.seoTitle, `${t.slug} title dash`).not.toMatch(/[–—]/);
      }
    }
  });
});
