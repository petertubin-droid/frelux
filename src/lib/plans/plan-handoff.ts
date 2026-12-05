/**
 * Opening a design plan in the estimator.
 *
 * The plan card links to the estimator with the plan and type in the query, so
 * a visitor arrives with the plan already loaded instead of being asked to type
 * a footprint they do not have. The plan is resolved from the catalogue, never
 * from the URL alone, so a hand-edited link cannot inject a building the site
 * does not publish.
 */

import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import {
  buildPlanSpecifications,
  type PlanSpecification,
} from "./plan-presets";

export function resolvePlanFromQuery(
  typeKey: string | null,
  planId: string | null,
): PlanSpecification | null {
  if (!typeKey || !planId) return null;
  const programme = findBuildingTypeProgramme(typeKey);
  if (!programme) return null;
  return (
    buildPlanSpecifications(programme).find((plan) => plan.id === planId) ??
    null
  );
}

/** Roof pitch and type the estimator expects for a plan's roof style. */
export function planRoofInput(plan: PlanSpecification): {
  roofType: "gable" | "hip" | "flat";
  pitchDeg: number;
} {
  if (plan.roofStyle === "flat-parapet")
    return { roofType: "flat", pitchDeg: 0 };
  if (plan.roofStyle === "gable") return { roofType: "gable", pitchDeg: 25 };
  return { roofType: "hip", pitchDeg: 25 };
}

/** The plan named in the current URL, when the page was opened from a plan card. */
export function planFromLocation(): PlanSpecification | null {
  if (typeof window === "undefined") return null;
  const params = new URLSearchParams(window.location.search);
  return resolvePlanFromQuery(params.get("type"), params.get("plan"));
}

/**
 * The estimator's opening state for a plan: the measured footprint, the storey
 * height and the roof. Everything else keeps the estimator's own defaults, so a
 * plan never invents a foundation type or a wastage rate.
 */
export function planSeedFromQuery(): {
  project_name?: string;
  building_length?: number;
  building_width?: number;
  number_of_floors?: number;
  floor_to_floor_height?: number;
  roof_pitch?: number;
  roof_type?: "gable" | "hip" | "flat";
  internal_wall_length?: number;
} {
  const plan = planFromLocation();
  if (!plan) return {};
  const roof = planRoofInput(plan);
  const internal = plan.walls.find((wall) => wall.kind === "internal");
  return {
    project_name: plan.preset.label,
    building_length: parseFloat(plan.footprint.lengthM.toFixed(1)),
    building_width: parseFloat(plan.footprint.widthM.toFixed(1)),
    number_of_floors: plan.storeys,
    floor_to_floor_height: parseFloat(
      (plan.rooms[0]?.ceilingHeightM ?? 3).toFixed(1),
    ),
    roof_pitch: roof.pitchDeg,
    roof_type: roof.roofType,
    ...(internal && internal.lengthM > 0
      ? { internal_wall_length: parseFloat(internal.lengthM.toFixed(1)) }
      : {}),
  };
}
