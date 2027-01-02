/**
 * Every place the site states how many calculators it has must state the
 * catalogue's number (CONSTRUCTION_TOOLS). Before 2027-01-02 the same page said
 * 100+, 114 and 116 in different places; the home page's crawler copy, the
 * app manifest and llms.txt had each been typed once and left behind.
 *
 * Typed figures that cannot import the registry (static HTML, JSON, the
 * translated strings, build scripts) are read here as text.
 */
import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";
import {
  HOME_SEO_DESCRIPTION,
  HOME_SEO_TITLE,
} from "../../../scripts/lib/home-seo.mjs";

const COUNT = CONSTRUCTION_TOOLS.length;

const FILES = [
  "index.html",
  "public/manifest.json",
  "public/llms.txt",
  "scripts/seo-content-map.mjs",
  "scripts/lib/home-seo.mjs",
  "scripts/generated/faq-schema.mjs",
  "src/pages/Home.tsx",
  "src/config/home-faqs.ts",
  "src/lib/onboarding.ts",
  ...readdirSync("src/lib/i18n/curated")
    .filter((f) => f.endsWith(".json"))
    .map((f) => `src/lib/i18n/curated/${f}`),
];

/** "116+ free construction calculators", "116 calculators", "116+ Calculators"... */
const STATED =
  /\b(\d{2,3})\+?\s+(?:free\s+)?(?:construction\s+|calibrated\s+|engineering, structural, MEP and finishing\s+)?(?:calculators|Calculators)\b/g;

describe("the calculator count", () => {
  it("is the catalogue's number everywhere it is typed", () => {
    const wrong: string[] = [];
    let seen = 0;
    for (const file of FILES) {
      const text = readFileSync(file, "utf8");
      for (const m of text.matchAll(STATED)) {
        seen++;
        if (Number(m[1]) !== COUNT) wrong.push(`${file}: "${m[0]}"`);
      }
    }
    expect(wrong).toEqual([]);
    expect(seen).toBeGreaterThan(20);
  });

  it("is the catalogue's number in the translated hero call to action", () => {
    for (const f of readdirSync("src/lib/i18n/curated").filter((f) =>
      f.endsWith(".json"),
    )) {
      const json = JSON.parse(
        readFileSync(`src/lib/i18n/curated/${f}`, "utf8"),
      );
      const key = `Explore All ${COUNT}+ Calculators`;
      expect(json[key], `${f} is missing "${key}"`).toBeTruthy();
      expect(String(json[key]), f).toContain(String(COUNT));
    }
  });

  it("is in the home title and description search engines read", () => {
    expect(HOME_SEO_TITLE).toContain(`${COUNT}+`);
    expect(HOME_SEO_DESCRIPTION).toContain(`${COUNT}+`);
  });
});
