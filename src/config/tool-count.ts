import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";

/**
 * The calculator count read from the tool registry, rounded down to the ten
 * ("104 tools" reads "100+"), so the band can never claim fewer tools than the
 * library holds, nor more. It was a typed "77+" that went stale as tools shipped.
 */
export function calibratedCalculatorLabel(
  count = CONSTRUCTION_TOOLS.length,
): string {
  const floored = count >= 10 ? Math.floor(count / 10) * 10 : count;
  return `${floored}+ Calibrated Calculators`;
}

/**
 * How many tools the platform ships, read from the registry.
 *
 * The public metrics page used to hold its own typed figure and fell 65 tools
 * behind without anyone noticing. A number that is derived cannot drift, so
 * every page that states a count asks this module.
 */
export const TOOLS_SHIPPED = CONSTRUCTION_TOOLS.length;
