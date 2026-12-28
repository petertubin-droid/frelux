import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/**
 * End to end: read sitemap.xml from the built site the way a crawler does,
 * then open its pages. Every listed URL must answer 200 with prerendered HTML
 * that names itself as canonical and does not say noindex, and a sample opened
 * in a real browser must keep that after the app hydrates (client code can
 * add noindex or swap the canonical, which a raw fetch would not see).
 *
 * Runs against `npm run preview` (the prerendered dist). The preview server
 * does not apply Netlify's redirect and header rules; those are judged by
 * src/lib/__tests__/sitemap-indexability.behavior.test.ts.
 */
const SITE = "https://freluxtools.com";

/**
 * Pages the build prerendered. A build without database access (a laptop, a
 * fork's CI) keeps Learn and supplier URLs from the last sitemap but cannot
 * prerender them, and the preview server answers those with the SPA shell, so
 * only prerendered pages are judged on their served HTML here.
 * sitemap-inventory.test.ts pins that the sitemap and the manifest agree.
 */
const prerendered = (): Set<string> | null => {
  const file = join(process.cwd(), "dist/_prerender-manifest.json");
  if (!existsSync(file)) return null;
  const { paths } = JSON.parse(readFileSync(file, "utf8")) as {
    paths: string[];
  };
  return new Set(
    paths.map((p) => (p === "/" ? "/" : `${p.replace(/\/$/, "")}/`)),
  );
};

const locsOf = (xml: string) =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

const attr = (html: string, re: RegExp) => re.exec(html)?.[1] ?? null;
const canonicalOf = (html: string) =>
  attr(html, /<link[^>]+rel=["']canonical["'][^>]+href=["']([^"']+)/i) ??
  attr(html, /<link[^>]+href=["']([^"']+)["'][^>]+rel=["']canonical/i);
const robotsOf = (html: string) =>
  attr(html, /<meta[^>]+name=["']robots["'][^>]+content=["']([^"']+)/i);

// Pages people reach from high-intent searches, plus one of each family.
const BROWSER_SAMPLE = [
  "/",
  "/construction-tools/",
  "/fence-block-calculator/",
  "/masonry-calculator/",
  "/building-types/2br-bungalow/",
  "/building-types/3br-bungalow/",
  "/market/ng/",
  "/learn/",
  "/faq/",
];

test.describe("sitemap indexability", () => {
  // The browser checks hydrate the full app; run them one at a time so a slow
  // machine measures the page, not contention.
  test.describe.configure({ mode: "serial" });
  // eslint-disable-next-line no-empty-pattern -- Playwright needs the destructuring
  test.beforeEach(async ({}, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium",
      "server HTML is the same for every device",
    );
  });

  test("sitemap.xml is valid and lists only site URLs, once each", async ({
    request,
  }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
    const xml = await res.text();
    expect(xml.startsWith("<?xml")).toBe(true);
    expect(xml).toContain(
      'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"',
    );
    const locs = locsOf(xml);
    expect(locs.length).toBeGreaterThan(500);
    expect(locs.length).toBeLessThanOrEqual(50000);
    expect(new Set(locs).size).toBe(locs.length);
    for (const loc of locs) {
      expect(loc.startsWith(`${SITE}/`), loc).toBe(true);
      expect(loc, loc).not.toMatch(/[?#]/);
      expect(loc.endsWith("/"), loc).toBe(true);
      // A locale prefix is the first path segment; /market/de/ is a market.
      expect(loc.replace(SITE, ""), loc).not.toMatch(
        /^\/(es|fr|de|pt|ru|id|sw|ar|hi|zh|ja|nl)\//,
      );
    }
  });

  test("every sitemap URL serves indexable, self-canonical HTML without JavaScript", async ({
    request,
  }) => {
    test.setTimeout(600_000);
    const xml = await (await request.get("/sitemap.xml")).text();
    const built = prerendered();
    const paths = locsOf(xml)
      .map((l) => l.replace(SITE, ""))
      .filter((p) => !built || built.has(p));
    expect(paths.length).toBeGreaterThan(500);
    const problems: string[] = [];
    const titles = new Map<string, string>();
    const BATCH = 16;
    for (let i = 0; i < paths.length; i += BATCH) {
      await Promise.all(
        paths.slice(i, i + BATCH).map(async (path) => {
          const res = await request.get(path, { maxRedirects: 0 });
          if (res.status() !== 200) {
            problems.push(`${path}: status ${res.status()}`);
            return;
          }
          const html = await res.text();
          const robots = robotsOf(html) ?? "";
          if (/noindex/i.test(robots))
            problems.push(`${path}: robots ${robots}`);
          const canonical = canonicalOf(html);
          if (canonical !== `${SITE}${path}`)
            problems.push(`${path}: canonical ${canonical}`);
          const title =
            attr(html, /<title[^>]*>([^<]*)<\/title>/i)?.trim() ?? "";
          if (!title) problems.push(`${path}: no title`);
          else if (titles.has(title))
            problems.push(`${path}: same title as ${titles.get(title)}`);
          else titles.set(title, path);
          if ((html.match(/<h1[\s>]/gi) ?? []).length !== 1)
            problems.push(`${path}: h1 count is not 1`);
        }),
      );
    }
    expect(problems).toEqual([]);
  });

  for (const path of BROWSER_SAMPLE) {
    test(`${path} stays indexable after the app hydrates`, async ({
      page,
      request,
    }) => {
      const xml = await (await request.get("/sitemap.xml")).text();
      expect(locsOf(xml)).toContain(`${SITE}${path}`);
      test.setTimeout(90_000);
      const res = await page.goto(path, { waitUntil: "load", timeout: 60_000 });
      expect(res?.status()).toBe(200);
      await expect(page.locator("h1").first()).toBeVisible({ timeout: 45_000 });
      // Give the client head manager time to run.
      await page.waitForTimeout(1500);
      const robots = await page
        .locator('meta[name="robots"]')
        .evaluateAll((els) => els.map((e) => e.getAttribute("content") ?? ""));
      for (const r of robots) expect(r).not.toMatch(/noindex/i);
      const canon = await page
        .locator('link[rel="canonical"]')
        .evaluateAll((els) => els.map((e) => e.getAttribute("href")));
      expect(canon.length).toBeGreaterThan(0);
      for (const c of canon) expect(c).toBe(`${SITE}${path}`);
    });
  }
});
