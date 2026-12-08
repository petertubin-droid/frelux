/**
 * The plans must reach a crawler, not just a browser.
 *
 * The building type payload is generated ahead of the build, so this test reads
 * the committed payload the prerenderer actually imports and holds it to the
 * catalogue: six articles per type, a drawing each, and the metadata that names
 * them.
 */

import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { buildingTypeRoutes } from "../../../../scripts/generated/building-types.mjs";

interface Route {
  path: string;
  content: string;
  keywords?: string;
  description: string;
}

const routes = buildingTypeRoutes as Route[];

describe("prerendered design plans", () => {
  it("carries six plan articles and six drawings on every building type page", () => {
    for (const type of BUILDING_TYPE_CATALOGUE) {
      const route = routes.find(
        (r) => r.path === `/building-types/${type.key}`,
      );
      expect(route, type.key).toBeTruthy();
      const articles = route!.content.match(/<article id="plan-/g) ?? [];
      expect(articles.length, type.key).toBe(6);
      const drawings = route!.content.match(/<svg/g) ?? [];
      expect(drawings.length, type.key).toBeGreaterThanOrEqual(6);
      expect(route!.content).toContain("Six design plans");
    }
  });

  it("prints a whole-building price and the room schedule for each plan", () => {
    const type = BUILDING_TYPE_CATALOGUE.find((t) => t.key === "2br-bungalow")!;
    const route = routes.find((r) => r.path === `/building-types/${type.key}`)!;
    const prices =
      route.content.match(/Whole building, priced stage by stage: [^<]+/g) ??
      [];
    expect(prices.length).toBe(6);
    const plans = buildPlanSpecifications(type, "NG");
    for (const plan of plans) {
      expect(route.content).toContain(plan.name);
      expect(route.content).toContain(`${plan.floorAreaM2} m² of floor`);
      expect(route.content).toContain("Openings:");
    }
  });

  it("names the plans in the page metadata and keywords", () => {
    const type = BUILDING_TYPE_CATALOGUE.find((t) => t.key === "2br-bungalow")!;
    const route = routes.find((r) => r.path === `/building-types/${type.key}`)!;
    expect(route.keywords ?? "").toContain("design plans");
    expect(route.description.length).toBeGreaterThan(80);
  });
});
