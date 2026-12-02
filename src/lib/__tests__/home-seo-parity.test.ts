import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import {
  HOME_SEO_DESCRIPTION as SHARED_DESCRIPTION,
  HOME_SEO_TITLE as SHARED_TITLE,
} from "../../../scripts/lib/home-seo.mjs";
import { seoContentMap } from "../../../scripts/seo-content-map.mjs";
import { HOME_SEO_DESCRIPTION, HOME_SEO_TITLE } from "@/pages/Home";
import { PREMIUM_ENGINES } from "@/config/premium-engines";

/**
 * The homepage is the most visited URL and it used to carry two titles: the app
 * set one, the prerender served crawlers another. These checks keep both sides
 * saying the same thing, keep the copy inside what a result page will show, and
 * keep the claims in the crawler body true to the product.
 */

const ROOT = join(__dirname, "..", "..", "..");
const home = seoContentMap["/"] as string;
const text = home.replace(/<[^>]+>/g, " ");

describe("homepage title and description", () => {
  it("are identical in the app and in the prerender", () => {
    expect(HOME_SEO_TITLE).toBe(SHARED_TITLE);
    expect(HOME_SEO_DESCRIPTION).toBe(SHARED_DESCRIPTION);
  });

  it("are the values the prerender actually writes", () => {
    const prerender = readFileSync(join(ROOT, "scripts/prerender.mjs"), "utf8");
    expect(prerender).toContain("title: HOME_SEO_TITLE");
    expect(prerender).toContain("description: HOME_SEO_DESCRIPTION");
    expect(prerender).not.toContain("Calculate Materials & Estimate");
    expect(prerender).toContain("ogDescription: HOME_SEO_DESCRIPTION");
    expect(prerender).not.toContain("Blockchain - verified");
  });

  it("fit in a search result without being cut off", () => {
    // 62 is the limit scripts/prerender.mjs enforces: past it the prerender
    // strips the brand, and the app and the static HTML would disagree again.
    expect(HOME_SEO_TITLE.length).toBeLessThanOrEqual(62);
    expect(HOME_SEO_DESCRIPTION.length).toBeLessThanOrEqual(160);
    expect(HOME_SEO_DESCRIPTION.length).toBeGreaterThanOrEqual(120);
  });

  it("lead with what a visitor searches for and end on a call to action", () => {
    expect(HOME_SEO_TITLE).toMatch(/^Construction Materials Calculator/);
    expect(HOME_SEO_TITLE).toMatch(/BOQ/);
    expect(HOME_SEO_TITLE.endsWith("| FRELUX")).toBe(true);
    expect(HOME_SEO_DESCRIPTION).toMatch(/Try one free\.$/);
  });

  it("carry no dashes in the copy", () => {
    expect(HOME_SEO_TITLE).not.toMatch(/[\u2013\u2014]/);
    expect(HOME_SEO_DESCRIPTION).not.toMatch(/[\u2013\u2014]/);
    expect(HOME_SEO_DESCRIPTION).not.toMatch(/\w-\w/);
  });
});

describe("homepage crawler content", () => {
  it("opens with a single H1 that matches the title", () => {
    const h1s = home.match(/<h1>/g) ?? [];
    expect(h1s).toHaveLength(1);
    const h1 = home.match(/<h1>(.*?)<\/h1>/)![1];
    expect(HOME_SEO_TITLE.startsWith(h1)).toBe(true);
  });

  it("has enough real content to answer the questions it is found for", () => {
    const words = text.split(/\s+/).filter(Boolean).length;
    expect(words).toBeGreaterThanOrEqual(700);
    expect(words).toBeLessThanOrEqual(1500);
  });

  it("explains every feature the description sells", () => {
    expect(home).toMatch(/<h2>What a FRELUX Bill of Quantities Contains<\/h2>/);
    expect(home).toMatch(/<h2>Regional Pricing in Your Currency<\/h2>/);
    expect(home).toMatch(/<h2>Verified Quotes with a QR Code<\/h2>/);
    expect(home).toMatch(/<h2>Plans and Payment<\/h2>/);
    expect(text).toMatch(/Bitcoin/);
    expect(text).toMatch(/QR/);
  });

  it("offers a clear way in", () => {
    expect(home).toContain('href="/construction-tools/"');
    expect(home).toContain('href="/templates/"');
    expect(home).toContain('href="/boq-generator/"');
    expect(home).toContain('href="/verify/"');
    expect(home).toContain('href="/pricing/"');
  });

  it("links only to routes the app serves", () => {
    const app = readFileSync(join(ROOT, "src/App.tsx"), "utf8");
    const links = [
      ...new Set(
        [...home.matchAll(/href="([^"?#]+)/g)].map((m) =>
          m[1].replace(/\/$/, ""),
        ),
      ),
    ];
    const unresolved = links.filter((link) => {
      if (link === "") return false;
      if (link.startsWith("/templates/")) return false;
      return !app.includes(`path="${link}"`);
    });
    expect(unresolved).toEqual([]);
  });

  it("has no em or en dashes", () => {
    expect(home).not.toMatch(/[\u2013\u2014]/);
  });
});

describe("homepage claims stay true to the product", () => {
  it("does not say every calculator is free, because eleven engines are gated", () => {
    expect(PREMIUM_ENGINES.length).toBeGreaterThan(0);
    expect(text).not.toMatch(/all calculators.{0,40}free/i);
    expect(text).not.toMatch(/no sign-?up required/i);
  });

  it("states the number of gated engines as it really is", () => {
    const stated = text.match(/(\w+) heavier engineering tools/i);
    expect(stated).not.toBeNull();
    const words: Record<string, number> = {
      eight: 8,
      nine: 9,
      ten: 10,
      eleven: 11,
      twelve: 12,
      thirteen: 13,
    };
    expect(words[stated![1].toLowerCase()]).toBe(PREMIUM_ENGINES.length);
  });

  it("only names gated tools under the engineering heading", () => {
    const gated = new Set(PREMIUM_ENGINES.map((engine) => engine.route));
    const section = home
      .split("<h3>Construction and Engineering</h3>")[1]!
      .split("<h3>")[0];
    expect(section).toMatch(/full result needs a paid plan/);
    const links = [...section.matchAll(/href="([^"?#]+)/g)].map((m) =>
      m[1].replace(/\/$/, ""),
    );
    // A tool in this group may be free or gated; what must never happen is a
    // gated tool sitting in a group that claims everything is free.
    expect(links.length).toBeGreaterThan(0);
    expect(links.some((link) => gated.has(link))).toBe(true);
  });

  it("does not invent a template count", () => {
    expect(text).not.toMatch(/all \d+ (calculator )?templates/i);
  });
});
