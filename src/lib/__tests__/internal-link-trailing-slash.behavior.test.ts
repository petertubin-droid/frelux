import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import {
  canonicalHref,
  canonicaliseAnchorHrefs,
  repairInternalLinks,
} from "../../../scripts/lib/internal-link-repair.mjs";

// Search Console (90 days to 2026-12-30) reported both
// /learn/what-is-mineral-stone-paint and /learn/what-is-mineral-stone-paint/
// with impressions: one guide split across two addresses because page bodies
// linked the slash-less form, which only answers with a 301. These tests pin
// the behaviour a crawler sees in the built HTML.

const built = new Set(["/learn/what-is-mineral-stone-paint", "/learn", "/paint-calculator"]);
const isBuilt = (p: string) => built.has(p);

describe("canonicalHref", () => {
  it("adds the served trailing slash to a built route", () => {
    expect(canonicalHref("/learn/what-is-mineral-stone-paint", isBuilt)).toBe(
      "/learn/what-is-mineral-stone-paint/",
    );
  });
  it("keeps a fragment or query after the slash", () => {
    expect(canonicalHref("/paint-calculator#faq", isBuilt)).toBe("/paint-calculator/#faq");
    expect(canonicalHref("/learn?tag=paint", isBuilt)).toBe("/learn/?tag=paint");
  });
  it("canonicalises absolute links to the site, www included", () => {
    expect(canonicalHref("https://www.freluxtools.com/learn", isBuilt)).toBe(
      "https://freluxtools.com/learn/",
    );
  });
  it("leaves files, unbuilt app routes, other sites and slashed links alone", () => {
    for (const href of [
      "/sitemap.xml",
      "/auth",
      "https://example.com/learn",
      "//cdn.example.com/x",
      "/learn/",
      "/",
      "#top",
      "mailto:hello@freluxtools.com",
    ]) {
      expect(canonicalHref(href, isBuilt)).toBe(href);
    }
  });
});

describe("canonicaliseAnchorHrefs", () => {
  it("rewrites anchors only, never canonical or hreflang link tags", () => {
    const html =
      '<link rel="canonical" href="/learn"><a class="x" href="/learn">Learn</a><a href="/auth">Sign in</a>';
    const { html: out, changed } = canonicaliseAnchorHrefs(html, isBuilt);
    expect(changed).toBe(1);
    expect(out).toContain('<link rel="canonical" href="/learn">');
    expect(out).toContain('<a class="x" href="/learn/">Learn</a>');
    expect(out).toContain('<a href="/auth">Sign in</a>');
  });
});

describe("built site: internal links point at the served address", () => {
  let root: string;
  const write = (route: string, body: string) => {
    const dir = join(root, route);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "index.html"), `<!doctype html><html><body>${body}</body></html>`);
  };
  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "frelux-slash-"));
  });
  afterEach(() => rmSync(root, { recursive: true, force: true }));

  it("a guide that links a sibling guide without a slash ships the slashed link", () => {
    write("learn/what-is-mineral-stone-paint", "<h1>What Is Mineral Stone Paint</h1>");
    write(
      "learn/mineral-stone-paint-vs-emulsion",
      '<h1>Versus</h1><p>Read <a href="/learn/what-is-mineral-stone-paint">what it is</a>.</p>',
    );
    const stats = repairInternalLinks(root, { quiet: true });
    const html = readFileSync(join(root, "learn/mineral-stone-paint-vs-emulsion/index.html"), "utf8");
    expect(html).toContain('href="/learn/what-is-mineral-stone-paint/"');
    expect(html).not.toMatch(/href="\/learn\/what-is-mineral-stone-paint"/);
    expect(stats.slashed).toBe(1);
  });

  it("a second run changes nothing", () => {
    write("learn", '<a href="/learn">Learn</a>');
    repairInternalLinks(root, { quiet: true });
    const again = repairInternalLinks(root, { quiet: true });
    expect(again.slashed).toBe(0);
    expect(again.files).toBe(0);
  });
});
