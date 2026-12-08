/**
 * The building plans the homepage shows.
 *
 * The six plans per building type were only reachable from the type's own page
 * or the design plans index, so a visitor landing on the homepage never met
 * them. This block puts the same plans on the homepage: the standard plan of
 * the first few residential types, each linking to the estimator with the plan
 * already loaded, and a way into the studio that edits them.
 *
 * Every figure comes from the plan specification the estimators read, so the
 * card cannot drift from the takeoff: floor area, room count and storeys are
 * the plan's own, not typed here.
 */

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import {
  buildPlanSpecifications,
  type PlanTier,
} from "@/lib/plans/plan-presets";

export interface PlanPresetCard {
  /** The plan's own id, which is also the estimator's ?plan= value. */
  id: string;
  typeKey: string;
  typeLabel: string;
  /** e.g. "Standard A · Family house". */
  name: string;
  summary: string;
  tier: PlanTier;
  bedrooms: number;
  floorAreaM2: number;
  roomCount: number;
  storeys: number;
  /** Where the card goes: the estimator, with this plan loaded. */
  href: string;
}

export interface PlanPresetsBlock {
  plans: PlanPresetCard[];
  /** Every plan on the site, for a visitor who wants to compare. */
  allPlansHref: string;
  /** The editor, for a visitor who wants to change a plan. */
  studioHref: string;
}

/**
 * The plans shown on the homepage: one per residential type, standard tier,
 * variant A.
 *
 * Residential first because that is what a homeowner arrives looking for; the
 * commercial types stay on the design plans index where they can be compared
 * properly. The selection is the catalogue's own order, so it is deterministic
 * and the prerender and the page always agree.
 */
export function buildPlanPresetsBlock(
  marketCode: string,
  count = 3,
): PlanPresetsBlock {
  const residential = BUILDING_TYPE_CATALOGUE.filter(
    (type) => type.residential,
  );
  const plans: PlanPresetCard[] = [];

  for (const type of residential) {
    if (plans.length >= count) break;
    const specs = buildPlanSpecifications(type, marketCode);
    const plan =
      specs.find((spec) => spec.tier === "standard" && spec.variant === "A") ??
      specs[0];
    if (!plan) continue;
    plans.push({
      id: plan.id,
      typeKey: type.key,
      typeLabel: type.label,
      name: plan.name,
      summary: plan.summary,
      tier: plan.tier,
      bedrooms: type.bedrooms,
      // The plan's own measured floor, not the catalogue reference schedule:
      // the plan is the building the estimator prices, so its area is the one
      // the card may quote.
      floorAreaM2: plan.floorAreaM2,
      roomCount: plan.roomCount,
      storeys: plan.storeys,
      href: `/build-to-roof-estimator?plan=${encodeURIComponent(plan.id)}&type=${encodeURIComponent(type.key)}`,
    });
  }

  return {
    plans,
    allPlansHref: "/design-plans",
    studioHref: "/plan-studio",
  };
}
