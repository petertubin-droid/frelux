import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

import { finishEstimatorGuide } from "./finish-estimator";
import { plasteringCalculatorGuide } from "./plastering-calculator";
import { masonryCalculatorGuide } from "./masonry-calculator";
import { pavingCalculatorGuide } from "./paving-calculator";
import { insulationCalculatorGuide } from "./insulation-calculator";
import { demolitionCalculatorGuide } from "./demolition-calculator";
import { popCeilingCostEstimatorGuide } from "./pop-ceiling-cost-estimator";
import { roofCoveringCostEstimatorGuide } from "./roof-covering-cost-estimator";
import { screedingCostEstimatorGuide } from "./screeding-cost-estimator";
import { stormwaterSoakawayGuide } from "./stormwater-soakaway";
import { suspendedSlabStairCalculatorGuide } from "./suspended-slab-stair-calculator";
import { tileCostEstimatorGuide } from "./tile-cost-estimator";
import { timberFrameEstimatorGuide } from "./timber-frame-estimator";
import { airConditioningLoadGuide } from "./air-conditioning-load";
import { swimmingPoolGuide } from "./swimming-pool";
import { liftTrafficGuide } from "./lift-traffic";
import { soilBearingPileCapacityGuide } from "./soil-bearing-pile-capacity";
import { claddingSheetsGuide } from "./cladding-sheets";
import { concreteTakeoffCalculatorGuide } from "./concrete-takeoff-calculator";
import { deckingTakeoffGuide } from "./decking-takeoff";
import { drainageCalculatorGuide } from "./drainage-calculator";
import { drywallCalculatorGuide } from "./drywall-calculator";
import { excavationGuide } from "./excavation";
import { joineryMetalworkGuide } from "./joinery-metalwork";
import { scaffoldingGuide } from "./scaffolding";
import { septicSizingCalculatorGuide } from "./septic-sizing-calculator";
import { siteClearanceGuide } from "./site-clearance";
import { steelWeightGuide } from "./steel-weight";
import { steelFramingGuide } from "./steel-framing-calculator";
import { temporaryWorksCalculatorGuide } from "./temporary-works-calculator";
import { usFramingDrywallGuide } from "./us-framing-drywall";
import { waterTankSizingGuide } from "./water-tank-sizing";

/**
 * Guides rendered by path, for pages that do not mount the block themselves.
 *
 * Why a registry rather than an edit to each page: several calculator pages are
 * two and three thousand lines, and appending JSX to them is how a working
 * calculator gets broken. A path lookup in one place lets a page gain its guide
 * as a data change, and keeps the placement consistent: after the calculator,
 * before the footer.
 *
 * A page that already renders CalculatorGuideBlock inline must NOT be listed
 * here, or the guide appears twice. The test next to this file enforces that by
 * scanning the page sources.
 */
export const CALCULATOR_GUIDES_BY_PATH: Record<string, CalculatorGuide> = {
  "/tile-cost-estimator": tileCostEstimatorGuide,
  "/screeding-cost-estimator": screedingCostEstimatorGuide,
  "/pop-ceiling-cost-estimator": popCeilingCostEstimatorGuide,
  "/roof-covering-estimator": roofCoveringCostEstimatorGuide,
  "/roof-covering-calculator": roofCoveringCostEstimatorGuide,
  "/suspended-slab-stair-calculator": suspendedSlabStairCalculatorGuide,
  "/timber-frame-estimator": timberFrameEstimatorGuide,
  "/finish-estimator": finishEstimatorGuide,
  // Thin pages: prerendered, in the sitemap, and previously carrying only the
  // shared template, so a crawler had almost nothing to rank them on.
  "/plastering-calculator": plasteringCalculatorGuide,
  "/masonry-calculator": masonryCalculatorGuide,
  "/paving-calculator": pavingCalculatorGuide,
  "/insulation-calculator": insulationCalculatorGuide,
  "/demolition-calculator": demolitionCalculatorGuide,
  "/stormwater-soakaway": stormwaterSoakawayGuide,
  // The calculators that still had no guide after the thin-page batch. Each
  // worked example is the engine's own output, mostly for the page's opening
  // figures, so the guide and the calculator never disagree.
  "/cladding": claddingSheetsGuide,
  "/decking": deckingTakeoffGuide,
  "/water-tank": waterTankSizingGuide,
  "/steel-weight": steelWeightGuide,
  "/steel-framing-calculator": steelFramingGuide,
  "/air-conditioning-load-calculator": airConditioningLoadGuide,
  "/swimming-pool-calculator": swimmingPoolGuide,
  "/lift-traffic-calculator": liftTrafficGuide,
  "/soil-bearing-pile-capacity": soilBearingPileCapacityGuide,
  "/drywall-calculator": drywallCalculatorGuide,
  "/drainage-calculator": drainageCalculatorGuide,
  "/septic-sizing-calculator": septicSizingCalculatorGuide,
  "/temporary-works-calculator": temporaryWorksCalculatorGuide,
  "/concrete-takeoff-calculator": concreteTakeoffCalculatorGuide,
  "/us-framing-drywall": usFramingDrywallGuide,
  "/joinery-metalwork": joineryMetalworkGuide,
  "/excavation": excavationGuide,
  "/site-clearance": siteClearanceGuide,
  "/scaffolding": scaffoldingGuide,
};

/** Normalise a path so a trailing slash finds the same guide. */
export function guideForPath(pathname: string): CalculatorGuide | null {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return CALCULATOR_GUIDES_BY_PATH[clean] ?? null;
}
