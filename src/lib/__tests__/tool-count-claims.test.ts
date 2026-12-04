import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";

/**
 * Every "N+ calculators" claim a crawler or a visitor reads must be backed by
 * the tool registry: never more tools than the library holds, and never so far
 * behind it that the page undersells the library (a stale "77+" sat in the
 * source while 104 tools shipped). Static HTML, social cards, the homepage
 * prerender and the homepage FAQ are all checked.
 */
const FILES = [
  "index.html",
  "scripts/lib/home-seo.mjs",
  "scripts/seo-content-map.mjs",
  "src/config/home-faqs.ts",
  "src/components/home/CommunityProof.tsx",
  "src/components/home/ToolsSection.tsx",
  "src/components/home/HeroSection.tsx",
  "src/pages/Home.tsx",
];

const CLAIM = /\b(\d{2,3})\+\s*(?:free\s+)?(?:construction\s+|calibrated\s+|engineering,?\s+)?(?:calculators|tools)\b/gi;

describe("tool count claims", () => {
  const total = CONSTRUCTION_TOOLS.length;

  for (const file of FILES) {
    it(`${file} claims no count the registry does not back`, () => {
      let text = "";
      try {
        text = readFileSync(resolve(process.cwd(), file), "utf8");
      } catch {
        return; // file not present in this build
      }
      for (const m of text.matchAll(CLAIM)) {
        const claimed = Number(m[1]);
        expect(claimed, `${file}: "${m[0]}"`).toBeLessThanOrEqual(total);
        expect(total - claimed, `${file}: "${m[0]}" is stale`).toBeLessThan(10);
      }
    });
  }
});
