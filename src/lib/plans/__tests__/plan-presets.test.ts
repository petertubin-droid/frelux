/**
 * The six design plans, held to the catalogue and to the engines.
 *
 * A plan is only real if it measures: the areas must be distinct, the schedule
 * must carry walls and openings, and the price must come back from the same
 * engines the estimator runs. These tests fail if a plan drifts into decoration.
 */

import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications, PLAN_TIERS } from "@/lib/plans/plan-presets";
import { planSvg } from "@/lib/plans/plan-svg";
import { planPrice } from "@/lib/plans/plan-pricing";
import { resolvePlanFromQuery } from "@/lib/plans/plan-handoff";

describe("design plans", () => {
  it("gives every building type six plans, two per tier", () => {
    for (const type of BUILDING_TYPE_CATALOGUE) {
      const plans = buildPlanSpecifications(type);
      expect(plans, type.key).toHaveLength(6);
      for (const tier of PLAN_TIERS) {
        expect(plans.filter((plan) => plan.tier === tier)).toHaveLength(2);
      }
    }
  });

  it("keeps the six floor areas distinct and the tiers ordered", () => {
    for (const type of BUILDING_TYPE_CATALOGUE) {
      const plans = buildPlanSpecifications(type);
      const areas = new Set(plans.map((plan) => plan.floorAreaM2));
      expect(areas.size, type.key).toBe(6);
      const economy = plans
        .filter((plan) => plan.tier === "economy")
        .map((plan) => plan.floorAreaM2);
      const luxury = plans
        .filter((plan) => plan.tier === "luxury")
        .map((plan) => plan.floorAreaM2);
      expect(Math.max(...economy)).toBeLessThan(Math.min(...luxury));
    }
  });

  it("carries rooms, walls and an opening schedule on every plan", () => {
    for (const type of BUILDING_TYPE_CATALOGUE) {
      for (const plan of buildPlanSpecifications(type)) {
        expect(plan.rooms.length, plan.id).toBeGreaterThan(0);
        expect(plan.walls.some((wall) => wall.kind === "external")).toBe(true);
        expect(plan.openings.length, plan.id).toBeGreaterThan(0);
        expect(plan.openings.every((o) => o.quantity > 0)).toBe(true);
        // floorAreaM2 is net floor: every room's own area times its count.
        const roomArea = plan.rooms.reduce(
          (total, room) => total + room.lengthM * room.widthM * room.quantity,
          0,
        );
        expect(plan.floorAreaM2).toBeCloseTo(roomArea, 0);
      }
    }
  });

  it("draws a floor plan for every plan", () => {
    for (const type of BUILDING_TYPE_CATALOGUE.slice(0, 6)) {
      for (const plan of buildPlanSpecifications(type)) {
        const svg = planSvg(plan);
        expect(svg.startsWith("<svg")).toBe(true);
        expect(svg).toContain("</svg>");
        expect(svg.length).toBeGreaterThan(600);
      }
    }
  });

  it("prices every plan from the engines, ascending with the tier", () => {
    const type = BUILDING_TYPE_CATALOGUE.find((t) => t.key === "2br-bungalow")!;
    const plans = buildPlanSpecifications(type);
    const prices = plans.map((plan) => planPrice(plan, "NG"));
    for (const price of prices) {
      expect(price).not.toBeNull();
      expect(price!.total).toBeGreaterThan(0);
    }
    const totals = prices.map((price) => price!.total);
    expect(totals).toEqual([...totals].sort((a, b) => a - b));
  });

  it("resolves a plan from a link and refuses an unknown one", () => {
    const type = BUILDING_TYPE_CATALOGUE.find((t) => t.key === "2br-bungalow")!;
    const plan = buildPlanSpecifications(type)[2];
    expect(resolvePlanFromQuery("2br-bungalow", plan.id)?.id).toBe(plan.id);
    expect(resolvePlanFromQuery("2br-bungalow", "not-a-plan")).toBeNull();
    expect(resolvePlanFromQuery(null, plan.id)).toBeNull();
  });
});
