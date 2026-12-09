import { useLocation } from "react-router-dom";

import CalculatorGuideBlock from "@/components/calculators/CalculatorGuideBlock";
import { guideForPath } from "@/content/calculator-guides/registry";

/**
 * Renders the registered guide for the current page, if it has one.
 *
 * Mounted once in the public layout, directly after the routed page, so a page
 * that has no guide of its own costs nothing and a page that has one gets it
 * below the calculator without touching a three thousand line file.
 */
export default function GuideMount() {
  const { pathname } = useLocation();
  const guide = guideForPath(pathname);
  if (!guide) return null;
  return (
    <div className="mx-auto max-w-5xl px-4 pb-4 sm:px-6">
      <CalculatorGuideBlock guide={guide} />
    </div>
  );
}
