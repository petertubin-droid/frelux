/**
 * One number for "how many tools" everywhere a visitor reads it (owner report
 * 2026-12-24: the band under the hero said 110+, the tools menu 103 and the hero
 * copy 114+). Every public statement of the count must be the registry's count,
 * and the tools menu must list every tool in the registry.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import { NAV_TOOL_GROUPS } from "@/config/tool-index";
import { navWorkspaces } from "@/config/site";
import { calibratedCalculatorLabel } from "@/config/tool-count";
import { DEFAULT_HERO_CONTENT } from "@/lib/useHeroContent";
import { HOME_SEO_TITLE } from "@/pages/Home";
import { HOME_FAQS } from "@/config/home-faqs";
import { TOUR_STEPS } from "@/lib/onboarding";

const N = CONSTRUCTION_TOOLS.length;
const read = (p: string) => readFileSync(resolve(process.cwd(), p), "utf8");
const counts = (text: string) =>
  [...text.matchAll(/(\d{2,3})\+ (?:Free )?(?:construction |engineering|Calibrated |Calculators|calculators)/gi)].map(
    (m) => Number(m[1]),
  );

describe("every public tool count is the registry's count", () => {
  it("the tools menu lists every registry tool, once", () => {
    const menu = NAV_TOOL_GROUPS.flatMap((g) => g.tools.map((t) => t.to));
    expect(menu).toHaveLength(N);
    expect(new Set(menu).size).toBe(N);
    const ws = navWorkspaces.find((w) => w.path === "/construction-tools");
    expect(ws?.children).toHaveLength(N);
  });

  it("the band under the hero, the hero copy and its button", () => {
    expect(calibratedCalculatorLabel()).toBe(`${N}+ Calibrated Calculators`);
    expect(counts(DEFAULT_HERO_CONTENT.subheadline)).toEqual([N]);
    expect(DEFAULT_HERO_CONTENT.ctaPrimaryLabel).toBe(`Explore All ${N}+ Calculators`);
  });

  it("the page title, the static HTML, the FAQ and the tour", () => {
    expect(counts(HOME_SEO_TITLE)).toEqual([N]);
    expect(counts(read("scripts/lib/home-seo.mjs")).length).toBeGreaterThan(0);
    expect(new Set(counts(read("scripts/lib/home-seo.mjs")))).toEqual(new Set([N]));
    // The homepage listing entry now reads HOME_SEO_TITLE from home-seo.mjs
    // instead of restating it, so the file may carry no count at all; any
    // count it does carry must still be the registry's.
    const listing = new Set(counts(read("scripts/lib/listing-copy.mjs")));
    expect([...listing].every((n) => n === N)).toBe(true);
    expect(read("scripts/lib/listing-copy.mjs")).toContain("title: HOME_SEO_TITLE");
    expect(new Set(counts(read("scripts/generated/faq-schema.mjs")))).toEqual(new Set([N]));
    const html = counts(read("index.html"));
    expect(html.length).toBeGreaterThan(0);
    expect(new Set(html)).toEqual(new Set([N]));
    const faq = HOME_FAQS.flatMap((f: { answer: string }) => counts(f.answer));
    expect(new Set(faq)).toEqual(new Set([N]));
    expect(counts(TOUR_STEPS[0].description)).toEqual([N]);
  });
});
