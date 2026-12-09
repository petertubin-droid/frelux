import type { CalculatorGuide } from "@/components/calculators/CalculatorGuideBlock";

import { popCeilingCostEstimatorGuide } from "./pop-ceiling-cost-estimator";
import { roofCoveringCostEstimatorGuide } from "./roof-covering-cost-estimator";
import { screedingCostEstimatorGuide } from "./screeding-cost-estimator";
import { tileCostEstimatorGuide } from "./tile-cost-estimator";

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
};

/** Normalise a path so a trailing slash finds the same guide. */
export function guideForPath(pathname: string): CalculatorGuide | null {
  const clean = pathname.replace(/\/+$/, "") || "/";
  return CALCULATOR_GUIDES_BY_PATH[clean] ?? null;
}
