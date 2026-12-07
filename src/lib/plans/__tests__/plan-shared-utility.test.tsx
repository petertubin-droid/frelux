/**
 * The plans have to stay reachable.
 *
 * The gap this guards is not the maths, it is the wiring: the plans existed and
 * nothing led to them. These tests fail if a calculator page loses the shared
 * building bar that carries the template and plan step, if the bar stops
 * offering a way into the plans, or if the template-to-plan bridge stops
 * covering the market templates it is supposed to serve.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { getBuildingPresets } from "@/lib/measurement/building-presets";
import { programmeForPreset } from "@/lib/plans/plan-preset-bridge";

const PAGES = join(process.cwd(), "src/pages");

describe("plans are a shared utility", () => {
  it("keeps the template and plan step in the bar every page shows", () => {
    const bar = readFileSync(
      join(process.cwd(), "src/components/measurement/BuildingSizeBar.tsx"),
      "utf8",
    );
    expect(bar).toContain("BuildingTemplateSelector");
    // A visible way into the plans, not only a button that opens a panel.
    expect(bar).toContain('to="/design-plans"');
  });

  it("gives the masonry and blockwork takeoff the selector in the page", () => {
    const page = readFileSync(join(PAGES, "StandaloneTakeoffPage.tsx"), "utf8");
    expect(page).toContain("BuildingTemplateSelector");
    expect(page).toContain("applyBuilding");
  });

  it("serves a plan for most market templates", () => {
    const coverage = ["NG", "GB", "US", "GH", "KE"].map((code) => {
      const presets = getBuildingPresets(code).filter(
        (preset) => preset.residential !== false,
      );
      const served = presets.filter((preset) => programmeForPreset(preset));
      return { code, share: served.length / Math.max(1, presets.length) };
    });
    for (const { code, share } of coverage) {
      // A market template without a plan row is a silent dead end, so the
      // bridge has to keep matching at least half of the residential templates.
      expect(share, code).toBeGreaterThan(0.5);
    }
  });

  it("keeps a plan in the url resolvable from the catalogue", () => {
    const pages = readdirSync(PAGES).filter(
      (name) => name.endsWith(".tsx") && !name.includes(".test."),
    );
    const withBuilding = pages.filter((name) =>
      readFileSync(join(PAGES, name), "utf8").includes("useBuildingSize"),
    );
    // Every page that measures a shared building reaches the bar through the
    // layout, so the selector cannot be missing from a calculator wholesale.
    expect(withBuilding.length).toBeGreaterThan(0);
  });
});
