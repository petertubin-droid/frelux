/**
 * Every URL in sitemap.xml must be one Google can index: answered 200 by the
 * host, with no X-Robots-Tag noindex, no redirect and no unlaunched locale
 * prefix. Production on 2026-12-28 failed all three: 150 /es/ clones and
 * /document-studio and /compliance/data-residency answered X-Robots-Tag
 * noindex, and two renamed Learn articles answered 301.
 *
 * These tests read netlify.toml, public/_redirects and public/_headers the way
 * the host applies them, and judge both synthetic cases and the committed
 * sitemap.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  isAllowedLocalePath,
  matchingRule,
  noindexHeaderPatterns,
  normalizePath,
  partitionSitemapPaths,
  patternToRegExp,
  redirectRules,
} from "../../../scripts/lib/sitemap-exclusions.mjs";
import {
  decideLastmod,
  FINGERPRINT_VERSION,
  pageContentFingerprint,
} from "../../../scripts/lib/sitemap-lastmod.mjs";
import { LOCALE_PREFIXES } from "../../../scripts/lib/locale-paths.mjs";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");

const HOST = "https://freluxtools.com";
const sitemapPaths = (xml: string) =>
  [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(HOST, ""));

const realRules = () => ({
  redirects: redirectRules(read("netlify.toml"), read("public/_redirects")),
  noindex: noindexHeaderPatterns(read("netlify.toml"), read("public/_headers")),
  localePrefixes: LOCALE_PREFIXES,
  indexableLocales: [] as string[],
});

describe("Netlify path patterns", () => {
  it("match with or without the trailing slash", () => {
    const re = patternToRegExp("/document-studio");
    expect(re.test(normalizePath("/document-studio/"))).toBe(true);
    expect(re.test(normalizePath("/document-studio"))).toBe(true);
    expect(re.test(normalizePath("/document-studio-pro/"))).toBe(false);
  });

  it("treat /x/* as the folder itself and everything under it", () => {
    const re = patternToRegExp("/es/*");
    expect(re.test("/es")).toBe(true);
    expect(re.test("/es/learn/a")).toBe(true);
    expect(re.test("/estimate-refresh")).toBe(false);
  });

  it("read :name as exactly one segment", () => {
    const re = patternToRegExp("/market/:code/old");
    expect(re.test("/market/ng/old")).toBe(true);
    expect(re.test("/market/ng/x/old")).toBe(false);
  });
});

describe("redirect rules", () => {
  const toml = `
[[redirects]]
  from = "/old-page"
  to = "/new-page/"
  status = 301
  force = true

[[redirects]]
  from = "/learn"
  query = { page = ":p" }
  to = "/learn/library?page=:p"
  status = 301

[[redirects]]
  from = "/app/*"
  to = "/index.html"
  status = 200

[[redirects]]
  from = "/geo"
  to = "/geo/ng/"
  status = 302
  [redirects.conditions]
    Country = ["NG"]

[[redirects]]
  from = "/slash"
  to = "/slash/"
  status = 301
`;
  const file = `
/legacy /modern/ 301
/learn page=:p /learn/library?page=:p 301
/spa/* /index.html 200
/moved /there/ 301!
`;
  const rules = redirectRules(toml, file);
  const moved = (p: string) => Boolean(matchingRule(rules, p));

  it("drops URLs the host sends elsewhere with a 3xx", () => {
    expect(moved("/old-page/")).toBe(true);
    expect(moved("/legacy/")).toBe(true);
    expect(moved("/moved/")).toBe(true);
  });

  it("keeps URLs only rewritten, query-matched, conditional or slash-normalised", () => {
    expect(moved("/learn/")).toBe(false);
    expect(moved("/app/anything/")).toBe(false);
    expect(moved("/spa/x/")).toBe(false);
    expect(moved("/geo/")).toBe(false);
    expect(moved("/slash/")).toBe(false);
  });
});

describe("noindex header patterns", () => {
  const toml = `
[[headers]]
  for = "/private"
  [headers.values]
    X-Robots-Tag = "noindex, nofollow"

[[headers]]
  for = "/open"
  [headers.values]
    X-Robots-Tag = "all"
`;
  const headers = `
/es/*
  X-Robots-Tag: noindex, nofollow
/es/learn/*
  ! X-Robots-Tag
/assets/*
  Cache-Control: public
`;
  const n = noindexHeaderPatterns(toml, headers);
  const blocked = (p: string) => Boolean(matchingRule(n, p));

  it("finds noindex in both header files", () => {
    expect(blocked("/private/")).toBe(true);
    expect(blocked("/es/learn/article/")).toBe(true);
  });

  it("ignores headers that allow indexing or say nothing about robots", () => {
    expect(blocked("/open/")).toBe(false);
    expect(blocked("/assets/x.js")).toBe(false);
  });
});

describe("locale prefixes", () => {
  it("drop a locale page until that locale is cleared for the index", () => {
    expect(isAllowedLocalePath("/es/learn/a/", ["es", "fr"], [])).toBe(false);
    expect(isAllowedLocalePath("/es/learn/a/", ["es", "fr"], ["es"])).toBe(
      true,
    );
    expect(isAllowedLocalePath("/estimate-refresh/", ["es"], [])).toBe(true);
  });
});

describe("the real host configuration", () => {
  it("drops exactly the URLs production served as noindex or 301 on 2026-12-28", () => {
    const { keep, dropped } = partitionSitemapPaths(
      [
        "/",
        "/learn/",
        "/paint-calculator/",
        "/building-types/2br-bungalow/",
        "/document-studio/",
        "/compliance/data-residency/",
        "/es/learn/building-in-the-rainy-season/",
        "/learn/nigerian-building-regulations-what-you-need-to-know/",
        "/learn/how-to-estimate-screeding-costs-nigeria/",
      ],
      realRules(),
    );
    expect(keep).toEqual([
      "/",
      "/learn/",
      "/paint-calculator/",
      "/building-types/2br-bungalow/",
    ]);
    expect(Object.fromEntries(dropped.map((d) => [d.path, d.reason]))).toEqual({
      "/document-studio/": "noindex-header",
      "/compliance/data-residency/": "noindex-header",
      "/es/learn/building-in-the-rainy-season/": "locale",
      "/learn/nigerian-building-regulations-what-you-need-to-know/": "redirect",
      "/learn/how-to-estimate-screeding-costs-nigeria/": "redirect",
    });
  });

  it("committed sitemap lists no URL the host redirects, noindexes or hides behind a locale", () => {
    const paths = sitemapPaths(read("public/sitemap.xml"));
    expect(paths.length).toBeGreaterThan(500);
    const { dropped } = partitionSitemapPaths(paths, realRules());
    expect(dropped).toEqual([]);
  });

  it("committed sitemap lists each URL once, on the site host, with a trailing slash", () => {
    const paths = sitemapPaths(read("public/sitemap.xml"));
    expect(new Set(paths).size).toBe(paths.length);
    const xml = read("public/sitemap.xml");
    for (const m of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
      expect(m[1].startsWith(`${HOST}/`)).toBe(true);
      expect(m[1]).not.toContain("?");
      expect(m[1].endsWith("/")).toBe(true);
    }
  });

  it("every robots.txt Disallow keeps its URLs out of the committed sitemap", () => {
    const disallow = read("public/robots.txt")
      .split(/\r?\n/)
      .map((l) => /^Disallow:\s*(\S+)/i.exec(l)?.[1])
      .filter((x): x is string => Boolean(x));
    const paths = sitemapPaths(read("public/sitemap.xml"));
    const hit = paths.filter((p) =>
      disallow.some(
        (d) =>
          p === d ||
          p.startsWith(d.endsWith("/") ? d : `${d}/`) ||
          p === `${d}/`,
      ),
    );
    expect(hit).toEqual([]);
  });
});

describe("lastmod", () => {
  const page = (main: string, chrome = "nav v1") =>
    `<html><head><title>t</title><script src="/assets/app-AbCdEf12.js"></script></head><body><header>${chrome}</header><nav>${chrome}</nav><main>${main}</main><footer>${chrome}</footer></body></html>`;

  it("does not move when only the shared header, nav, footer or bundle hash change", () => {
    const a = pageContentFingerprint(page("How many blocks"));
    const b = pageContentFingerprint(
      page("How many blocks", "nav v2").replace("AbCdEf12", "ZyXwVu98"),
    );
    expect(a).toBe(b);
    expect(pageContentFingerprint(page("How many bags"))).not.toBe(a);
  });

  it("keeps the recorded date for unchanged content", () => {
    const fp = pageContentFingerprint(page("x"));
    const d = decideLastmod({
      previous: { lastmod: "2026-12-05", hash: fp, v: FINGERPRINT_VERSION },
      fingerprint: fp,
      today: "2026-12-28",
      canPersist: false,
    });
    expect(d.lastmod).toBe("2026-12-05");
  });

  it("carries a date across the hash-format change instead of re-dating the page", () => {
    const d = decideLastmod({
      previous: { lastmod: "2026-12-13", hash: "oldwholepage" },
      fingerprint: "newcontent",
      today: "2026-12-28",
      canPersist: false,
    });
    expect(d.lastmod).toBe("2026-12-13");
    expect(d.record).toEqual({
      lastmod: "2026-12-13",
      hash: "newcontent",
      v: FINGERPRINT_VERSION,
    });
  });

  it("leaves a changed page undated in CI and dates it today in a committing build", () => {
    const previous = {
      lastmod: "2026-12-05",
      hash: "a",
      v: FINGERPRINT_VERSION,
    };
    expect(
      decideLastmod({
        previous,
        fingerprint: "b",
        today: "2026-12-28",
        canPersist: false,
      }).lastmod,
    ).toBeNull();
    expect(
      decideLastmod({
        previous,
        fingerprint: "b",
        today: "2026-12-28",
        canPersist: true,
      }).lastmod,
    ).toBe("2026-12-28");
  });

  it("prefers a stated publication date", () => {
    expect(
      decideLastmod({
        stated: "2026-11-02T10:00:00Z",
        fingerprint: "x",
        today: "2026-12-28",
        canPersist: false,
      }).lastmod,
    ).toBe("2026-11-02");
  });

  it("committed sitemap does not stamp one date on every URL", () => {
    const dates = [
      ...read("public/sitemap.xml").matchAll(/<lastmod>([^<]+)<\/lastmod>/g),
    ].map((m) => m[1]);
    for (const d of dates) expect(d).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    if (dates.length > 100) expect(new Set(dates).size).toBeGreaterThan(1);
  });
});
