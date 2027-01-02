/**
 * Behaviour tests for robots.txt and sitemap.xml read the way a crawler reads
 * them. Earlier suites check that particular lines exist; these evaluate the
 * rules with RFC 9309 semantics (group selection by user agent, longest match
 * wins, Allow wins a tie, `*` and `$` wildcards) and then ask the questions
 * Search Console asks: can Googlebot fetch every URL we advertise, are private
 * areas closed, and is the sitemap itself valid.
 */
import { readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const root = process.cwd();
const read = (p: string) => readFileSync(join(root, p), "utf8");
const HOST = "https://freluxtools.com";

type Rule = { allow: boolean; path: string };
type Group = { agents: string[]; rules: Rule[] };

/** Parse robots.txt into groups. Consecutive User-agent lines share a group. */
export function parseRobots(text: string): { groups: Group[]; sitemaps: string[] } {
  const groups: Group[] = [];
  const sitemaps: string[] = [];
  let current: Group | null = null;
  let lastWasAgent = false;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.replace(/#.*$/, "").trim();
    const idx = line.indexOf(":");
    if (!line || idx < 0) continue;
    const key = line.slice(0, idx).trim().toLowerCase();
    const value = line.slice(idx + 1).trim();
    if (key === "user-agent") {
      if (!lastWasAgent || !current) {
        current = { agents: [], rules: [] };
        groups.push(current);
      }
      current.agents.push(value.toLowerCase());
      lastWasAgent = true;
      continue;
    }
    lastWasAgent = false;
    if (key === "sitemap") sitemaps.push(value);
    else if ((key === "allow" || key === "disallow") && current) {
      current.rules.push({ allow: key === "allow", path: value });
    }
  }
  return { groups, sitemaps };
}

function toRegex(path: string): RegExp {
  const anchored = path.endsWith("$");
  const body = (anchored ? path.slice(0, -1) : path)
    .split("*")
    .map((s) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&"))
    .join(".*");
  return new RegExp(`^${body}${anchored ? "$" : ""}`);
}

/** RFC 9309: pick the most specific group, then the longest matching rule. */
export function isAllowed(text: string, agent: string, path: string): boolean {
  const { groups } = parseRobots(text);
  const ua = agent.toLowerCase();
  const own = groups.filter((g) => g.agents.includes(ua));
  const chosen = own.length ? own : groups.filter((g) => g.agents.includes("*"));
  let best: Rule | null = null;
  for (const rule of chosen.flatMap((g) => g.rules)) {
    if (!rule.path || !toRegex(rule.path).test(path)) continue;
    if (
      !best ||
      rule.path.length > best.path.length ||
      (rule.path.length === best.path.length && rule.allow)
    ) {
      best = rule;
    }
  }
  return best ? best.allow : true;
}

const robots = read("public/robots.txt");
const legacyRobots = read("public/legacy-robots.txt");
const sitemap = read("public/sitemap.xml");
const urlBlocks = [...sitemap.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]);
const locs = urlBlocks.map((b) => b.match(/<loc>(.*?)<\/loc>/)?.[1] ?? "");
const pathOf = (url: string) => url.replace(HOST, "") || "/";

describe("robots.txt matcher (RFC 9309 semantics)", () => {
  const sample = [
    "User-agent: *",
    "Allow: /",
    "Disallow: /admin",
    "Allow: /admin/help$",
    "Disallow: /*.pdf$",
    "",
    "User-agent: SpecialBot",
    "Disallow: /",
  ].join("\n");

  it("uses the longest matching rule and lets Allow win a tie", () => {
    expect(isAllowed(sample, "Googlebot", "/admin/users")).toBe(false);
    expect(isAllowed(sample, "Googlebot", "/admin/help")).toBe(true);
    expect(isAllowed(sample, "Googlebot", "/admin/help/more")).toBe(false);
    expect(isAllowed("User-agent: *\nAllow: /x\nDisallow: /x", "a", "/x")).toBe(true);
  });

  it("honours * and $ wildcards and lets a named group replace the * group", () => {
    expect(isAllowed(sample, "Googlebot", "/files/plan.pdf")).toBe(false);
    expect(isAllowed(sample, "Googlebot", "/files/plan.pdf?x=1")).toBe(true);
    expect(isAllowed(sample, "SpecialBot", "/paint-calculator/")).toBe(false);
  });
});

describe("live robots.txt, evaluated as crawlers evaluate it", () => {
  const crawlers = ["Googlebot", "Bingbot", "DuckDuckBot", "YandexBot"];

  it("lets search crawlers fetch every URL the sitemap advertises", () => {
    for (const crawler of crawlers) {
      const blocked = locs.filter((loc) => !isAllowed(robots, crawler, pathOf(loc)));
      expect(blocked, `${crawler} is blocked from sitemap URLs`).toEqual([]);
    }
  });

  it("closes private, account and admin areas to search crawlers", () => {
    const privatePaths = [
      "/admin/",
      "/admin/markets/",
      "/login/",
      "/dashboard/",
      "/profile/",
      "/my-projects/",
      "/estimate/abc123/",
      "/shared/abc123/",
      "/marketplace/orders/123/",
      "/pro-connect/dashboard/",
      "/messages/",
      "/onboarding/",
    ];
    for (const crawler of crawlers) {
      const open = privatePaths.filter((p) => isAllowed(robots, crawler, p));
      expect(open, `${crawler} can reach private paths`).toEqual([]);
    }
  });

  it("does not let a private prefix swallow public look-alike pages", () => {
    // "/estimate/" is private, "/estimate-refresh" is a public tool; the
    // trailing slash on the rule is what keeps them apart.
    for (const p of ["/estimate-refresh/", "/marketplace/", "/pro-connect/", "/material-prices/"]) {
      expect(isAllowed(robots, "Googlebot", p), p).toBe(true);
    }
  });

  it("keeps ads.txt, app-ads.txt and the sitemap fetchable for every crawler group", () => {
    const { groups } = parseRobots(robots);
    const agents = groups.flatMap((g) => g.agents).map((a) => (a === "*" ? "Googlebot" : a));
    for (const agent of agents) {
      for (const p of ["/ads.txt", "/app-ads.txt", "/sitemap.xml", "/robots.txt"]) {
        expect(isAllowed(robots, agent, p), `${agent} ${p}`).toBe(true);
      }
    }
  });

  it("lets the AdSense crawler read public pages so ads can be matched", () => {
    for (const p of ["/", "/paint-calculator/", "/construction-tools/"]) {
      expect(isAllowed(robots, "Mediapartners-Google", p)).toBe(true);
    }
  });

  it("gives every declared group at least one rule, so no agent falls into an empty group", () => {
    const empty = parseRobots(robots).groups.filter((g) => g.rules.length === 0);
    expect(empty.map((g) => g.agents.join(","))).toEqual([]);
  });

  it("declares the site and live marketplace sitemaps, absolute on the canonical host, and no crawl delay", () => {
    const { sitemaps } = parseRobots(robots);
    expect(sitemaps).toEqual([`${HOST}/sitemap.xml`, `${HOST}/marketplace-sitemap.xml`]);
    expect(robots).not.toMatch(/^\s*crawl-delay\s*:/im);
  });

  it("keeps the legacy host open to every crawler so 301s can be read", () => {
    for (const agent of ["Googlebot", "Bingbot", "Google-adstxt", "Mediapartners-Google"]) {
      for (const p of ["/", "/paint-calculator/", "/admin/", "/ads.txt"]) {
        expect(isAllowed(legacyRobots, agent, p), `${agent} ${p}`).toBe(true);
      }
    }
  });
});

describe("sitemap.xml validity", () => {
  it("is a well-formed urlset whose every <url> has exactly one <loc>", () => {
    expect(sitemap.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
    expect(sitemap).toMatch(/<urlset[^>]*xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9"/);
    expect(sitemap.trim().endsWith("</urlset>")).toBe(true);
    expect((sitemap.match(/<url>/g) ?? []).length).toBe((sitemap.match(/<\/url>/g) ?? []).length);
    for (const block of urlBlocks) expect((block.match(/<loc>/g) ?? []).length).toBe(1);
  });

  it("stays within the protocol limits of 50,000 URLs and 50 MB", () => {
    expect(locs.length).toBeGreaterThan(100);
    expect(locs.length).toBeLessThanOrEqual(50_000);
    expect(statSync(join(root, "public/sitemap.xml")).size).toBeLessThanOrEqual(50 * 1024 * 1024);
  });

  it("lists each URL once, on https on the canonical host, with no query, fragment or raw ampersand", () => {
    expect(new Set(locs).size).toBe(locs.length);
    const bad = locs.filter(
      (l) =>
        !l.startsWith(`${HOST}/`) ||
        /[?#]/.test(l) ||
        /&(?!amp;|lt;|gt;|quot;|apos;)/.test(l) ||
        /\s/.test(l) ||
        pathOf(l).includes("//"),
    );
    expect(bad).toEqual([]);
  });

  it("uses the trailing-slash form Netlify serves, so no advertised URL is a redirect", () => {
    const redirecting = locs.filter((l) => !l.endsWith("/") && !/\.[a-z0-9]+$/i.test(pathOf(l)));
    expect(redirecting).toEqual([]);
  });

  it("gives every URL a valid lastmod that is not in the future, and a priority in 0..1", () => {
    const today = new Date().toISOString().slice(0, 10);
    for (const block of urlBlocks) {
      const lastmod = block.match(/<lastmod>(.*?)<\/lastmod>/)?.[1];
      expect(lastmod, block).toMatch(/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:\d{2}))?$/);
      expect(Number.isNaN(Date.parse(lastmod!))).toBe(false);
      expect(lastmod!.slice(0, 10) <= today, `future lastmod ${lastmod}`).toBe(true);
      const priority = block.match(/<priority>(.*?)<\/priority>/)?.[1];
      if (priority !== undefined) {
        expect(Number(priority)).toBeGreaterThanOrEqual(0);
        expect(Number(priority)).toBeLessThanOrEqual(1);
      }
    }
  });

  it("advertises no locale-prefixed clone that serves noindex", () => {
    const localeClone = /^\/(es|fr|de|pt|ru|id|sw|ar|hi|zh|ja|nl)\//;
    const advertisedLocale = locs.map(pathOf).filter((p) => localeClone.test(p));
    // Locale URLs may appear only as reviewed translations, which carry an
    // hreflang set pointing back at the English page.
    for (const p of advertisedLocale) {
      const block = urlBlocks[locs.indexOf(`${HOST}${p}`)];
      expect(block, p).toMatch(/hreflang="en"/);
    }
  });

  it("keeps hreflang sets self-referencing, reciprocal and pointing at listed URLs", () => {
    const alternates = new Map<string, Map<string, string>>();
    urlBlocks.forEach((block, i) => {
      const set = new Map<string, string>();
      for (const m of block.matchAll(/<xhtml:link[^>]*hreflang="([^"]+)"[^>]*href="([^"]+)"/g)) {
        set.set(m[1], m[2]);
      }
      if (set.size) alternates.set(locs[i], set);
    });
    const listed = new Set(locs);
    for (const [loc, set] of alternates) {
      const hrefs = [...set.values()];
      expect(hrefs, `${loc} does not list itself`).toContain(loc);
      expect(set.has("x-default"), `${loc} has no x-default`).toBe(true);
      for (const href of hrefs) {
        expect(listed.has(href), `${loc} -> unlisted ${href}`).toBe(true);
        const back = alternates.get(href);
        expect(back && [...back.values()].includes(loc), `${href} does not point back to ${loc}`).toBe(true);
      }
    }
  });

  it("never advertises a URL robots.txt disallows for the default group", () => {
    const disallowed = locs.filter((l) => !isAllowed(robots, "*", pathOf(l)));
    expect(disallowed).toEqual([]);
  });
});
