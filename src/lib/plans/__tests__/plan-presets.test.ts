import { presetBuildToRoofPatch } from "@/lib/measurement/template-engine-inputs";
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
import { planCurrencySymbol } from "@/lib/plans/plan-pricing";
import { planSvg } from "@/lib/plans/plan-svg";
import { planPrice } from "@/lib/plans/plan-pricing";
import {
  planRoofInput,
  planSeedFromQuery,
  resolvePlanFromQuery,
} from "@/lib/plans/plan-handoff";

describe("design plans", () => {
  it("gives every building type six plans, two per tier", () => {
    for (const type of BUILDING_TYPE_CATALOGUE) {
      const plans = buildPlanSpecifications(type, "NG");
      expect(plans, type.key).toHaveLength(6);
      for (const tier of PLAN_TIERS) {
        expect(plans.filter((plan) => plan.tier === tier)).toHaveLength(2);
      }
    }
  });

  it("keeps the six floor areas distinct and the tiers ordered", () => {
    for (const type of BUILDING_TYPE_CATALOGUE) {
      const plans = buildPlanSpecifications(type, "NG");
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
      for (const plan of buildPlanSpecifications(type, "NG")) {
        expect(plan.rooms.length, plan.id).toBeGreaterThan(0);
        expect(plan.walls.some((wall) => wall.kind === "external")).toBe(true);
        expect(plan.openings.length, plan.id).toBeGreaterThan(0);
        expect(plan.openings.every((o) => o.quantity > 0)).toBe(true);
        // floorAreaM2 is net floor: every room's own area times its count.
        const roomArea = plan.rooms.reduce(
          (total, room) => total + room.lengthM * room.widthM * room.quantity,
          0,
        );
        // Rooms are rounded to 50 mm on the drawing, so the schedule and the
        // stated floor area agree to within that rounding.
        expect(
          Math.abs(roomArea - plan.floorAreaM2) / plan.floorAreaM2,
        ).toBeLessThan(0.03);
      }
    }
  });

  it("draws a floor plan for every plan", () => {
    for (const type of BUILDING_TYPE_CATALOGUE.slice(0, 6)) {
      for (const plan of buildPlanSpecifications(type, "NG")) {
        const svg = planSvg(plan.geometry, {
          title: plan.name,
          subtitle: plan.typeLabel,
          widthM: plan.footprint.lengthM,
          depthM: plan.footprint.widthM,
          totalAreaM2: plan.floorAreaM2,
        });
        expect(svg.startsWith("<svg")).toBe(true);
        expect(svg).toContain("</svg>");
        expect(svg.length).toBeGreaterThan(600);
      }
    }
  });

  it("prices every plan from the engines, ascending with the tier", () => {
    const type = BUILDING_TYPE_CATALOGUE.find((t) => t.key === "2br-bungalow")!;
    const plans = buildPlanSpecifications(type, "NG");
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
    const plan = buildPlanSpecifications(type, "NG")[2];
    expect(resolvePlanFromQuery("2br-bungalow", plan.id, "NG")?.id).toBe(
      plan.id,
    );
    expect(resolvePlanFromQuery("2br-bungalow", "not-a-plan", "NG")).toBeNull();
    expect(resolvePlanFromQuery(null, plan.id, "NG")).toBeNull();
  });

  it("seeds the estimator with the plan's own measurements", () => {
    const plan = resolvePlanFromQuery(
      "2br-bungalow",
      "2br-bungalow-standard-b",
      "NG",
    )!;
    window.history.replaceState(
      {},
      "",
      "/build-to-roof-estimator?plan=2br-bungalow-standard-b&type=2br-bungalow",
    );
    const seed = planSeedFromQuery("NG");
    expect(seed.building_length).toBeCloseTo(plan.footprint.lengthM, 0);
    expect(seed.building_width).toBeCloseTo(plan.footprint.widthM, 0);
    expect(seed.number_of_floors).toBe(plan.storeys);
    // The storey height the walls are built to, not one room's ceiling, and
    // the pitch on the field the engine prices: a roof_pitch key was ignored.
    expect(seed.floor_to_floor_height).toBeCloseTo(plan.preset.wallHeightM, 2);
    expect(seed.roof_type).toBe(planRoofInput(plan).roofType);
    expect(seed.roof_pitch_degrees).toBe(planRoofInput(plan).pitchDeg);
    expect(seed).not.toHaveProperty("roof_pitch");
    // Opening a plan and opening it unedited from the editor agree.
    const mapped = presetBuildToRoofPatch(plan.preset, "NG", "m");
    expect(seed.internal_wall_length).toBe(mapped.internal_wall_length);
    window.history.replaceState({}, "", "/");
    // No plan in the URL means no seed: the estimator keeps its own defaults.
    expect(planSeedFromQuery("NG")).toEqual({});
  });
});

describe("a plan price never borrows another market's currency", () => {
  it("prints the price's own symbol when it has one", () => {
    expect(planCurrencySymbol({ priceSymbol: "$", marketCode: "NG" })).toBe(
      "$",
    );
  });

  it("falls back to the visitor's market, not to naira", () => {
    expect(planCurrencySymbol({ marketCode: "US" })).toBe("$");
    expect(planCurrencySymbol({ marketCode: "GB" })).toBe("£");
    expect(planCurrencySymbol({ marketCode: "NG" })).toBe("₦");
  });

  it("prints nothing rather than a guessed symbol", () => {
    // No price symbol, no market: an empty string beats a wrong sign.
    expect(planCurrencySymbol({})).toBe("");
    expect(planCurrencySymbol({ marketCode: "" })).toBe("");
  });
});
