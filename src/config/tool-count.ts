import { CONSTRUCTION_TOOLS } from "@/config/construction-tools";

/**
 * The calculator count read from the tool registry, stated as the registry's
 * own number ("114 tools" reads "114+"). It used to be rounded down to the ten,
 * so the band under the hero said "110+" while the hero copy, the page title
 * and the tools menu said 114: one page, three numbers (owner report
 * 2026-12-24). Every public count now states the registry's number.
 */
export function calibratedCalculatorLabel(
  count = CONSTRUCTION_TOOLS.length,
): string {
  return `${count}+ Calibrated Calculators`;
}

/**
 * How many tools the platform ships, read from the registry.
 *
 * The public metrics page used to hold its own typed figure and fell 65 tools
 * behind without anyone noticing. A number that is derived cannot drift, so
 * every page that states a count asks this module.
 */
export const TOOLS_SHIPPED = CONSTRUCTION_TOOLS.length;
