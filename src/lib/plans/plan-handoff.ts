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
import { presetBuildToRoofPatch } from "@/lib/measurement/template-engine-inputs";
import {
  buildPlanSpecifications,
  type PlanSpecification,
} from "./plan-presets";
import { findPublishedPlan } from "./published-presets";

export function resolvePlanFromQuery(
  typeKey: string | null,
  planId: string | null,
  marketCode: string,
): PlanSpecification | null {
  if (!typeKey || !planId) return null;
  const programme = findBuildingTypeProgramme(typeKey);
  if (!programme) return null;
  // A plan an admin published lives in the database, not the catalogue. It is
  // still resolved from the published set, never from the URL alone.
  const published = findPublishedPlan(typeKey, planId, marketCode);
  if (published) return published;
  return (
    buildPlanSpecifications(programme, marketCode).find(
      (plan) => plan.id === planId,
    ) ?? null
  );
}

/** Roof pitch and type the estimator expects for a plan's roof style. */
export function planRoofInput(plan: PlanSpecification): {
  roofType: "gable" | "hip" | "mono_pitch" | "flat";
  pitchDeg: number;
} {
  const rawRoof = (plan as { roof?: { style?: string; pitchDeg?: number } }).roof;
  if (rawRoof?.style) {
    const pitch = Number.isFinite(rawRoof.pitchDeg) ? Math.max(0, Math.min(60, Number(rawRoof.pitchDeg))) : 25;
    if (rawRoof.style === "flat" || rawRoof.style === "none") {
      return { roofType: "flat", pitchDeg: 0 };
    }
    if (rawRoof.style === "mono") {
      return { roofType: "mono_pitch", pitchDeg: pitch };
    }
    if (rawRoof.style === "gable") {
      return { roofType: "gable", pitchDeg: pitch };
    }
    return { roofType: "hip", pitchDeg: pitch };
  }
  if (plan.roofStyle === "flat-parapet")
    return { roofType: "flat", pitchDeg: 0 };
  if (plan.roofStyle === "gable") return { roofType: "gable", pitchDeg: 25 };
  return { roofType: "hip", pitchDeg: 25 };
}

/**
 * The plan named by a query string.
 *
 * The router-aware form exists because `window.location` is not reactive and not
 * observable from a MemoryRouter test, which is how a dead deep link shipped:
 * the page read the URL once at mount, nothing could assert it, and a restored
 * draft silently replaced it. Callers pass `location.search` (or a
 * `useSearchParams()` value) so a plan-to-plan navigation re-seeds.
 */
export function planFromSearch(
  search: string,
  marketCode: string,
): PlanSpecification | null {
  const params = new URLSearchParams(search);
  return resolvePlanFromQuery(
    params.get("type"),
    params.get("plan"),
    marketCode,
  );
}

/** True when the URL asks for a plan, whether or not it resolves. */
export function hasPlanQuery(search: string): boolean {
  const params = new URLSearchParams(search);
  return Boolean(params.get("plan") || params.get("type"));
}

/** The plan named in the current URL, when the page was opened from a plan card. */
export function planFromLocation(marketCode: string): PlanSpecification | null {
  if (typeof window === "undefined") return null;
  return planFromSearch(window.location.search, marketCode);
}

/**
 * The estimator's opening state for a plan: the measured footprint, the storey
 * height and the roof. Everything else keeps the estimator's own defaults, so a
 * plan never invents a foundation type or a wastage rate.
 */
export function planSeedFromSearch(
  search: string,
  marketCode: string,
): {
  project_name?: string;
  building_length?: number;
  building_width?: number;
  number_of_floors?: number;
  floor_to_floor_height?: number;
  roof_pitch_degrees?: number;
  roof_type?: "gable" | "hip" | "mono_pitch" | "flat";
  internal_wall_length?: number;
} {
  return planSeed(planFromSearch(search, marketCode), marketCode);
}

export function planSeedFromQuery(marketCode: string): {
  project_name?: string;
  building_length?: number;
  building_width?: number;
  number_of_floors?: number;
  floor_to_floor_height?: number;
  roof_pitch_degrees?: number;
  roof_type?: "gable" | "hip" | "mono_pitch" | "flat";
  internal_wall_length?: number;
} {
  return planSeed(planFromLocation(marketCode), marketCode);
}

/**
 * The estimator's opening state for a resolved plan. The plan editor hands an
 * edited plan over through this too, so an unedited plan opens with the same
 * figures from either place.
 */
export function planSeed(
  plan: PlanSpecification | null,
  marketCode: string,
): {
  project_name?: string;
  building_length?: number;
  building_width?: number;
  number_of_floors?: number;
  floor_to_floor_height?: number;
  roof_pitch_degrees?: number;
  roof_type?: "gable" | "hip" | "mono_pitch" | "flat";
  internal_wall_length?: number;
} {
  if (!plan) return {};
  // The same mapping the plan editor hands over, so opening a plan and opening
  // it unedited from the editor give the estimator identical figures. It reads
  // the storey height the walls are built to (not one room's ceiling), the
  // pitch on the field the engine actually prices (roof_pitch_degrees; a
  // roof_pitch key was silently ignored), and the partition run per storey.
  const mapped = presetBuildToRoofPatch(plan.preset, marketCode, "m");
  return {
    project_name: plan.preset.label,
    // The footprint as drawn: the template mapping re-derives a rectangle
    // from area, which is not the plan the visitor is looking at.
    building_length: parseFloat(plan.footprint.lengthM.toFixed(2)),
    building_width: parseFloat(plan.footprint.widthM.toFixed(2)),
    number_of_floors: mapped.number_of_floors,
    floor_to_floor_height: mapped.floor_to_floor_height,
    roof_pitch_degrees: mapped.roof_pitch_degrees,
    roof_type: mapped.roof_type as "gable" | "hip" | "mono_pitch" | "flat",
    ...(mapped.internal_wall_length > 0
      ? { internal_wall_length: mapped.internal_wall_length }
      : {}),
  };
}
