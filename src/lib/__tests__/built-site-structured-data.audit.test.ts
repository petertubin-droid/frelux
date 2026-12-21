/**
 * Audit of the built site: every prerendered page in dist/ as Googlebot first
 * receives it. Runs only after `npm run build` (dist/ exists then); without a
 * build there is nothing to read and the suite reports itself skipped.
 */
import { describe, it, expect } from "vitest";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const dist = join(root, "dist");
const built = existsSync(join(dist, "_prerender-manifest.json"));
const ORG_ID = "https://freluxtools.com/#organization";

function pages(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) {
      if (name !== "assets") pages(p, out);
    } else if (name === "index.html") out.push(p);
  }
  return out;
}

type Node = Record<string, unknown>;
function nodesOf(html: string): {
  blocks: Node[];
  all: Node[];
  error?: string;
} {
  const blocks: Node[] = [];
  const all: Node[] = [];
  const walk = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(walk);
    else if (v && typeof v === "object") {
      all.push(v as Node);
      Object.values(v).forEach(walk);
    }
  };
  for (const m of html.matchAll(
    /<script type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g,
  )) {
    try {
      const data = JSON.parse(m[1]);
      const list = Array.isArray(data?.["@graph"]) ? data["@graph"] : [data];
      blocks.push(...list);
      walk(data);
    } catch (e) {
      return { blocks, all, error: String(e) };
    }
  }
  return { blocks, all };
}
const typesOf = (n: Node) =>
  ([] as unknown[]).concat(n["@type"] ?? []) as string[];

describe.skipIf(!built)("built site structured data", () => {
  const files = built ? pages(dist) : [];
  const parsed = files.map((f) => {
    const html = readFileSync(f, "utf-8");
    return { file: f.slice(dist.length) || "/", html, ...nodesOf(html) };
  });

  it("prerendered at least one page", () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it("every JSON-LD block parses", () => {
    expect(
      parsed.filter((p) => p.error).map((p) => `${p.file}: ${p.error}`),
    ).toEqual([]);
  });

  it("no page carries a retired or misleading type", () => {
    const bad = parsed.flatMap((p) =>
      p.all
        .filter((n) =>
          typesOf(n).some((t) =>
            ["HowTo", "SpecialAnnouncement", "SearchAction"].includes(t),
          ),
        )
        .map((n) => `${p.file}: ${typesOf(n).join(",")}`),
    );
    expect(bad).toEqual([]);
  });

  it("every page has exactly one site Organization and at most one FAQPage", () => {
    const bad = parsed.flatMap((p) => {
      const orgs = p.blocks.filter(
        (n) => typesOf(n).includes("Organization") && n["@id"] === ORG_ID,
      ).length;
      const faqs = p.blocks.filter((n) =>
        typesOf(n).includes("FAQPage"),
      ).length;
      const out: string[] = [];
      if (orgs !== 1) out.push(`${p.file}: ${orgs} site organizations`);
      if (faqs > 1) out.push(`${p.file}: ${faqs} FAQPages`);
      return out;
    });
    expect(bad).toEqual([]);
  });

  it("every @id reference points at a node on the same page", () => {
    const bad = parsed.flatMap((p) => {
      const ids = new Set(
        p.all
          .filter(
            (n) => Object.keys(n).length > 1 && typeof n["@id"] === "string",
          )
          .map((n) => n["@id"]),
      );
      return p.all
        .filter(
          (n) => Object.keys(n).length === 1 && typeof n["@id"] === "string",
        )
        .filter((n) => !ids.has(n["@id"]))
        .map((n) => `${p.file}: ${String(n["@id"])}`);
    });
    expect([...new Set(bad)].slice(0, 20)).toEqual([]);
  });

  it("site entity ids are fragments of the home URL, as the app writes them", () => {
    const bad = parsed
      .filter((p) => /freluxtools\.com\/#[a-z]+\//.test(p.html))
      .map((p) => p.file);
    expect(bad).toEqual([]);
  });

  it("every Offer with a price states its currency", () => {
    const bad = parsed.flatMap((p) =>
      p.all
        .filter((n) =>
          typesOf(n).some((t) => t === "Offer" || t === "AggregateOffer"),
        )
        .filter(
          (n) => (n.price ?? n.lowPrice) !== undefined && !n.priceCurrency,
        )
        .map(
          (n) =>
            `${p.file}: price ${String(n.price ?? n.lowPrice)} without currency`,
        ),
    );
    expect(bad).toEqual([]);
  });

  it("no priceless Offer appears on pages that sell nothing", () => {
    const bad = parsed.flatMap((p) =>
      p.all
        .filter(
          (n) =>
            typesOf(n).includes("Offer") &&
            n.price === undefined &&
            n.lowPrice === undefined &&
            !n.priceSpecification,
        )
        .map(() => p.file),
    );
    expect([...new Set(bad)]).toEqual([]);
  });

  it("every indexable page describes itself as a page", () => {
    const pageTypes = [
      "WebPage",
      "CollectionPage",
      "AboutPage",
      "ContactPage",
      "ItemPage",
      "ProfilePage",
      "QAPage",
      "CheckoutPage",
      "SearchResultsPage",
    ];
    const bad = parsed
      .filter((p) => !/<meta name="robots" content="noindex/.test(p.html))
      .filter(
        (p) =>
          !p.all.some((n) => typesOf(n).some((t) => pageTypes.includes(t))),
      )
      .map((p) => p.file);
    expect(bad).toEqual([]);
  });

  it("market hreflang names the language the page is written in", () => {
    const bad = parsed.flatMap((p) => {
      const lang = /<html[^>]*lang="([a-z]+)/.exec(p.html)?.[1] ?? "en";
      return [
        ...p.html.matchAll(
          /<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"/g,
        ),
      ]
        .filter(
          ([, h, href]) =>
            href.includes("/market/") &&
            h !== "x-default" &&
            !h.startsWith(`${lang}-`),
        )
        .map(([, h, href]) => `${p.file}: ${h} -> ${href}`);
    });
    expect(bad).toEqual([]);
  });

  it("hreflang only joins indexable, self-canonical pages that link back", () => {
    const SITE = "https://freluxtools.com";
    const byUrl = new Map(
      parsed.map((p) => [`${SITE}${p.file.replace(/index\.html$/, "")}`, p]),
    );
    const indexable = (p: (typeof parsed)[number]) => {
      if (/<meta name="robots" content="noindex/.test(p.html)) return false;
      const c = /<link rel="canonical" href="([^"]+)"/.exec(p.html)?.[1];
      return !c || c === `${SITE}${p.file.replace(/index\.html$/, "")}`;
    };
    const alts = (p: (typeof parsed)[number]) =>
      [
        ...p.html.matchAll(
          /<link rel="alternate" hreflang="[^"]+" href="([^"]+)"/g,
        ),
      ].map((m) => m[1]);
    const bad: string[] = [];
    for (const p of parsed) {
      const self = `${SITE}${p.file.replace(/index\.html$/, "")}`;
      for (const href of alts(p)) {
        if (href === self) continue;
        const t = byUrl.get(href);
        if (!t) bad.push(`${p.file} -> ${href}: not built`);
        else if (!indexable(t)) bad.push(`${p.file} -> ${href}: not indexable`);
        else if (!alts(t).includes(self))
          bad.push(`${p.file} -> ${href}: no return link`);
      }
    }
    expect(bad.slice(0, 20)).toEqual([]);
  });

  it("the sitemap lists only indexable, self-canonical pages that were built", () => {
    const sitemap = join(dist, "sitemap.xml");
    if (!existsSync(sitemap)) return;
    const locs = [
      ...readFileSync(sitemap, "utf-8").matchAll(/<loc>([^<]+)<\/loc>/g),
    ].map((m) => m[1]);
    const dupes = locs.filter((l, i) => locs.indexOf(l) !== i);
    const bad: string[] = [];
    for (const d of new Set(dupes)) bad.push(`${d}: listed more than once`);
    for (const loc of locs) {
      const path = new URL(loc).pathname;
      const file = join(dist, path, "index.html");
      if (!existsSync(file)) continue; // database pages are not built locally
      const html = readFileSync(file, "utf-8");
      if (/<meta name="robots" content="noindex/.test(html))
        bad.push(`${path}: noindex`);
      const canonical = /<link rel="canonical" href="([^"]+)"/.exec(html)?.[1];
      if (canonical && canonical.replace(/\/$/, "") !== loc.replace(/\/$/, ""))
        bad.push(`${path}: canonical ${canonical}`);
    }
    expect(bad).toEqual([]);
  });
});
