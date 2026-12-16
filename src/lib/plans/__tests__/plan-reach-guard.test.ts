/**
 * Nothing may quietly drop the plan selector, or the plan bridge.
 *
 * The seven reported gaps included the ones a unit test could not see: a page
 * that measures a building lost its plan selector, or a market's template
 * stopped reaching a plan. Both are regressions of wiring rather than of logic,
 * so this guard reads the pages themselves and fails the build when a
 * building-aware page stops offering the plans, or when the shared bar stops
 * being mounted, or when the estimator stops reading the query.
 */

import { describe, expect, it } from "vitest";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const PAGES = join(process.cwd(), "src/pages");

/**
 * Pages split into a component folder: the page keeps state, the step
 * components hold the fields, so the guard reads them together.
 */
const PAGE_PARTS: Record<string, string> = {
  "BuildToRoofEstimator.tsx": "src/components/build-to-roof",
};

const read = (file: string) => {
  const source = readFileSync(join(PAGES, file), "utf8");
  const dir = PAGE_PARTS[file];
  if (!dir) return source;
  const parts = readdirSync(join(process.cwd(), dir))
    .filter((f) => f.endsWith(".tsx") && !f.endsWith(".test.tsx"))
    .map((f) => readFileSync(join(process.cwd(), dir, f), "utf8"));
  return [source, ...parts].join("\n");
};

/** Pages that measure a building the visitor has already sized. */
const BUILDING_AWARE = [
  "BuildToRoofEstimator.tsx",
  "FoundationCalculator.tsx",
  "StructuralCalculator.tsx",
  "RoofFramingEstimator.tsx",
  "SoffitGutterEstimator.tsx",
  "ConfigurableFinishCalculator.tsx",
  "StandaloneTakeoffPage.tsx",
];

describe("the plan reaches every building-aware page", () => {
  it.each(BUILDING_AWARE)("%s offers the plan picker", (file) => {
    const source = read(file);
    expect(source).toMatch(/BuildingTemplateSelector|InlinePlanPicker/);
  });

  it.each(BUILDING_AWARE)("%s can push the plan into its own inputs", (file) => {
    const source = read(file);
    // Either the shared hook, or the page's own apply routine handed to the
    // selector. Rendering the selector without consuming the choice is the
    // failure this catches: the plan would appear and change nothing.
    expect(source).toMatch(
      /useAutoApplyBuilding|onBuildingApplied|onApplyMeasuredBuilding|applyMeasuredBuilding|applyBuilding\(/,
    );
  });

  it("keeps the shared bar in the layout, so no page can lose it", () => {
    const layout = readFileSync(
      join(process.cwd(), "src/components/layout/Layout.tsx"),
      "utf8",
    );
    expect(layout).toContain("BuildingSizeBar");
  });

  it("keeps the estimator reading the plan from the router", () => {
    const source = read("BuildToRoofEstimator.tsx");
    // window.location is not reactive and a MemoryRouter test cannot see it;
    // reading the query through the router is what made the deep link work.
    expect(source).toContain("useSearchParams");
    expect(source).toMatch(/planSeedFromSearch|planFromSearch/);
    expect(source).not.toMatch(/planSeedFromQuery\(\)/);
  });

  it("keeps every design plan card pointing at the estimator", () => {
    const source = read("DesignPlans.tsx");
    expect(source).toMatch(
      /\/build-to-roof-estimator\?plan=\$\{plan\.id\}&type=\$\{type\.key\}/,
    );
  });
});

describe("the plans are reachable from the design plans page", () => {
  it("lists a plan for every catalogue building type", () => {
    const source = read("DesignPlans.tsx");
    expect(source).toContain("BUILDING_TYPE_CATALOGUE");
    // The catalogue plans, plus any an admin published, through one helper
    // that still starts from the catalogue builder.
    expect(source).toContain("plansForProgramme");
    expect(
      readFileSync(join(process.cwd(), "src/lib/plans/published-presets.ts"), "utf8"),
    ).toContain("buildPlanSpecifications(programme, marketCode)");
    // No page-level filter may drop commercial or multi-unit types.
    expect(source).not.toMatch(/\.filter\([^)]*residential/);
  });

  it("mounts the picker component only through one implementation", () => {
    const components = readdirSync(join(process.cwd(), "src/components/measurement"));
    expect(components).toContain("InlinePlanPicker.tsx");
    const picker = readFileSync(
      join(process.cwd(), "src/components/measurement/InlinePlanPicker.tsx"),
      "utf8",
    );
    // One picker, two placements: the bar and the page both wrap the same control.
    expect(picker).toContain("BuildingTemplateSelector");
  });
});
