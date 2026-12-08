import { describe, expect, it } from "vitest";

import { buildPlanPresetsBlock } from "@/lib/home/plan-presets-strip";
import {
  BUILDING_TYPE_CATALOGUE,
  buildingTypeFloorAreaM2,
} from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import {
  HOME_PLAN_PRESETS,
  HOME_PLAN_PRESETS_HTML,
} from "../../../../scripts/lib/home-samples.mjs";

/**
 * The homepage plan block and the prerendered copy read one selector. These
 * tests pin the figures to the plan specifications the estimators use, so a
 * card can never advertise a floor area or room count the takeoff disagrees
 * with, and pin the prerender to the same selection.
 */
describe("homepage building plans", () => {
  const block = buildPlanPresetsBlock("NG");

  it("shows residential plans, each with its own measured figures", () => {
    expect(block.plans.length).toBeGreaterThanOrEqual(3);
    for (const plan of block.plans) {
      const type = BUILDING_TYPE_CATALOGUE.find((t) => t.key === plan.typeKey)!;
      expect(type.residential).toBe(true);
      // The card quotes the plan's measured floor, which is the building the
      // estimator prices, not the catalogue's reference schedule.
      const spec = buildPlanSpecifications(type, "NG").find(
        (s) => s.id === plan.id,
      )!;
      expect(plan.floorAreaM2).toBeCloseTo(spec.floorAreaM2, 2);
      expect(plan.floorAreaM2).toBeGreaterThan(buildingTypeFloorAreaM2(type));
      expect(spec).toBeTruthy();
      expect(plan.roomCount).toBe(spec.roomCount);
      expect(plan.storeys).toBe(spec.storeys);
      expect(plan.name).toBe(spec.name);
    }
  });

  it("links every card into the estimator with the plan loaded", () => {
    for (const plan of block.plans) {
      expect(plan.href).toBe(
        `/build-to-roof-estimator?plan=${encodeURIComponent(plan.id)}&type=${encodeURIComponent(plan.typeKey)}`,
      );
    }
    expect(block.allPlansHref).toBe("/design-plans");
    expect(block.studioHref).toBe("/plan-studio");
  });

  it("is deterministic, so the page and the prerender agree", () => {
    expect(buildPlanPresetsBlock("NG").plans).toEqual(block.plans);
  });

  it("ships the same plans in the prerendered homepage", () => {
    expect(HOME_PLAN_PRESETS.length).toBe(block.plans.length);
    for (const plan of block.plans) {
      expect(HOME_PLAN_PRESETS_HTML).toContain(plan.typeLabel);
      // The href is escaped in HTML, so compare on the query that carries the plan.
      expect(HOME_PLAN_PRESETS_HTML).toContain(
        `plan=${plan.id}&amp;type=${plan.typeKey}`,
      );
    }
    expect(HOME_PLAN_PRESETS_HTML).toContain('href="/design-plans/"');
    expect(HOME_PLAN_PRESETS_HTML).toContain('href="/plan-studio/"');
  });
});
