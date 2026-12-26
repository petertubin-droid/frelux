// Spanish pages are withdrawn from the sitemap and from every hreflang set.
//
// netlify.toml force-serves each /es/* URL as the English page, with noindex
// and a canonical pointing back to English. While that is true, any /es/ entry
// in the sitemap, or any hreflang="es" link on an English page, tells Google a
// Spanish version exists that the server then disowns, which shows up in Search
// Console as pages excluded by noindex. These tests fail if either half comes
// back before the edge serves real Spanish pages.
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  INDEXABLE_LOCALES,
  isLocaleLaunched,
  isLocalePathIndexable,
  registerIndexableLocalePath,
  __clearIndexableLocalePaths,
} from "@/lib/translation-index";

const ROOT = process.cwd();
const SITEMAP = resolve(ROOT, "public/sitemap.xml");
const GEN = resolve(ROOT, "scripts/generate-sitemap.mjs");
const PRERENDER = resolve(ROOT, "scripts/prerender.mjs");

const read = (p: string) => readFileSync(p, "utf8");

describe("spanish pages withdrawn", () => {
  it("launches no locale in prerender, sitemap or the app", () => {
    expect(read(PRERENDER)).toMatch(/const INDEXABLE_LOCALES = \[\];/);
    expect(read(GEN)).toMatch(/const INDEXABLE_LOCALE_CODES = \[\];/);
    expect(INDEXABLE_LOCALES).toEqual([]);
    expect(isLocaleLaunched("es")).toBe(false);
  });

  it("lists no /es/ address in the sitemap", () => {
    if (!existsSync(SITEMAP)) return;
    const locs = [...read(SITEMAP).matchAll(/<loc>([^<]+)<\/loc>/g)].map(
      (m) => m[1],
    );
    expect(locs.length).toBeGreaterThan(0);
    expect(locs.filter((u) => u.startsWith("https://freluxtools.com/es/")))
      .toEqual([]);
    // Spain's market pages are not language pages and stay listed.
    expect(locs).toContain("https://freluxtools.com/market/es/");
  });

  it("points no English page at a Spanish alternate", () => {
    if (!existsSync(SITEMAP)) return;
    const xml = read(SITEMAP);
    expect(xml).not.toContain('hreflang="es"');
    expect(xml).not.toContain('href="https://freluxtools.com/es/');
  });

  it("keeps Spanish article pages noindex in the browser too", () => {
    __clearIndexableLocalePaths();
    registerIndexableLocalePath(
      "es",
      "/es/learn/how-to-calculate-screeding-material-quantities/",
    );
    expect(
      isLocalePathIndexable(
        "es",
        "/es/learn/how-to-calculate-screeding-material-quantities/",
      ),
    ).toBe(false);
    expect(isLocalePathIndexable("en", "/learn/anything/")).toBe(true);
  });
});
