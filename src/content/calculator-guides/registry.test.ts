import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import {
  CALCULATOR_GUIDES_BY_PATH,
  guideForPath,
} from "@/content/calculator-guides/registry";

/** Which page file owns each registered path, so the test can check it. */
const PAGE_FOR_PATH: Record<string, string> = {
  "/tile-cost-estimator": "TileCostEstimator",
  "/screeding-cost-estimator": "ScreedingCostEstimator",
  "/pop-ceiling-cost-estimator": "PopCeilingCostEstimator",
  "/roof-covering-estimator": "RoofCoveringCalculator",
  "/roof-covering-calculator": "RoofCoveringCalculator",
  "/suspended-slab-stair-calculator": "SuspendedSlabStairCalculator",
  "/timber-frame-estimator": "TimberFrameEstimator",
  "/finish-estimator": "FinishEstimator",
  "/stormwater-soakaway": "StormwaterSoakaway",
  "/cladding": "CladdingSheets",
  "/decking": "DeckingTakeoff",
  "/water-tank": "WaterTankSizing",
  "/steel-weight": "SteelWeight",
  "/steel-framing-calculator": "SteelFramingCalculator",
  "/air-conditioning-load-calculator": "AirConditioningLoad",
  "/drywall-calculator": "StandaloneTakeoffPage",
  "/drainage-calculator": "StandaloneTakeoffPage",
  "/septic-sizing-calculator": "StandaloneTakeoffPage",
  "/temporary-works-calculator": "StandaloneTakeoffPage",
  "/concrete-takeoff-calculator": "ConcreteTakeoffPage",
  "/us-framing-drywall": "UsFramingTakeoff",
  "/joinery-metalwork": "JoineryMetalworkEstimator",
  "/excavation": "Excavation",
  "/site-clearance": "SiteClearance",
  "/scaffolding": "Scaffolding",
};

const words = (text: string) => (text.match(/[A-Za-z0-9']+/g) ?? []).length;

describe("calculator guide registry", () => {
  it("registers every path with a leading slash", () => {
    for (const path of Object.keys(CALCULATOR_GUIDES_BY_PATH)) {
      expect(path.startsWith("/")).toBe(true);
      expect(path).not.toMatch(/\/$/);
    }
  });

  it("finds a guide with or without a trailing slash", () => {
    expect(guideForPath("/tile-cost-estimator")).not.toBeNull();
    expect(guideForPath("/tile-cost-estimator/")).not.toBeNull();
    expect(guideForPath("/nothing-here")).toBeNull();
    expect(guideForPath("/")).toBeNull();
  });

  it("never renders twice: a registered page must not mount the block inline", () => {
    // The mount in the layout renders whatever the registry names. If the page
    // also rendered the block itself, a visitor would read the same guide twice.
    const checked = new Set<string>();
    for (const page of Object.values(PAGE_FOR_PATH)) {
      if (checked.has(page)) continue;
      checked.add(page);
      const source = readFileSync(
        join(process.cwd(), "src/pages", `${page}.tsx`),
        "utf8",
      );
      expect(source, `${page} mounts the block inline`).not.toContain(
        "CalculatorGuideBlock",
      );
    }
  });

  it("gives every registered guide at least 500 words of real text", () => {
    for (const [path, guide] of Object.entries(CALCULATOR_GUIDES_BY_PATH)) {
      const text = [
        guide.heading,
        ...guide.howItWorks,
        guide.workedExample.intro,
        ...guide.workedExample.steps.flatMap((s) => [s.label, s.value]),
        guide.workedExample.result,
        guide.workedExample.note ?? "",
        guide.ratioTable.caption,
        ...guide.ratioTable.rows.flat(),
        ...guide.faqs.flatMap((f) => [f.question, f.answer]),
        guide.limits ?? "",
      ]
        .filter(Boolean)
        .join(" ");
      expect(words(text), path).toBeGreaterThanOrEqual(500);
      expect(text).not.toContain("\u2014");
    }
  });
});
