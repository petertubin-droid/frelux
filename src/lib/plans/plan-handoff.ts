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
