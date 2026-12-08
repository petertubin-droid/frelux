/**
 * The wall a plan is built in, in the visitor's market.
 *
 * Every plan used to be specified as 9-inch sandcrete blockwork with 6-inch
 * partitions, whichever market opened it. That is the Nigerian wall, and it was
 * printed on the plan card of a Canadian stud frame and a German Poroton house
 * alike. The methodology for each market already exists in the engineering
 * wall profiles, so the plan reads it from there rather than carrying its own
 * copy: one source, twenty markets, no second place to drift.
 *
 * An unverified market gets its own honest label ("locally standard wall
 * system, verify with your engineer") and no thickness claim, never a Nigerian
 * figure. Nothing here invents a wall: the material and the thickness are the
 * profile's, and the label is the profile's unit label.
 */

import {
  resolveWallMethodology,
  type WallComponent,
  type WallMethodologyProfile,
} from "@/lib/engineering/wall-methodology";

export interface PlanWallSpec {
  /** Wall thickness in millimetres. Zero when the market has no verified figure. */
  thicknessMm: number;
  /** Short market-facing material, e.g. "parpaing 20cm blocks". */
  material: string;
  /** The full methodology sentence, for a tooltip or an exported specification. */
  description: string;
  /** False when the market has no verified wall methodology. */
  verified: boolean;
}

export interface PlanWallSpecs {
  marketCode: string;
  external: PlanWallSpec;
  internal: PlanWallSpec;
  /** One line naming the method, e.g. the profile's own summary. */
  methodSummary: string;
}

const specFrom = (
  component: WallComponent,
  profile: WallMethodologyProfile,
): PlanWallSpec => ({
  thicknessMm: component.thicknessMm,
  // The unit label is the short form written for the market; the description is
  // the full sentence. Never synthesise a material from the thickness.
  material: component.unitLabel || component.description,
  description: component.description,
  verified: profile.verified,
});

/** The external and internal wall a plan is specified in, for one market. */
export function planWallSpecFor(marketCode: string): PlanWallSpecs {
  const profile = resolveWallMethodology(marketCode);
  return {
    marketCode: profile.marketCode,
    external: specFrom(profile.externalWall, profile),
    internal: specFrom(profile.partitionWall, profile),
    methodSummary: profile.methodSummary,
  };
}
