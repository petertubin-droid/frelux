import {
  CONVERSIONS,
  type UnitSystem,
} from "@/lib/international/units-display";

/**
 * Units for the worked sample.
 *
 * The sample is measured in metres internally, because every engine takes
 * metres. A visitor in a market that builds in feet must not be shown metres
 * with a dollar total beside it, so the presentation converts at the edge and
 * names the unit it converted to.
 */

/** Markets whose housing market works in feet and inches. */
const IMPERIAL_MARKETS = new Set(["US", "CA", "LR", "MM", "BZ"]);

export function sampleUnitSystem(marketCode: string): UnitSystem {
  return IMPERIAL_MARKETS.has((marketCode || "").toUpperCase())
    ? "imperial"
    : "metric";
}

function nf(value: number, maxDigits = 2): string {
  return value.toLocaleString("en-US", { maximumFractionDigits: maxDigits });
}

export interface Quantity {
  value: string;
  unit: string;
}

export function sampleLength(metres: number, system: UnitSystem): Quantity {
  return system === "imperial"
    ? { value: nf(metres * CONVERSIONS.M_TO_FT), unit: "ft" }
    : { value: nf(metres), unit: "m" };
}

export function sampleArea(sqMetres: number, system: UnitSystem): Quantity {
  return system === "imperial"
    ? { value: nf(sqMetres * CONVERSIONS.M2_TO_FT2), unit: "sq ft" }
    : { value: nf(sqMetres), unit: "m²" };
}

export function sampleVolume(cubicMetres: number, system: UnitSystem): Quantity {
  return system === "imperial"
    ? { value: nf(cubicMetres * CONVERSIONS.M_TO_FT ** 3), unit: "cu ft" }
    : { value: nf(cubicMetres), unit: "m³" };
}

/** A bag of cement: 50 kg where bags are metric, 94 lb where they are not. */
export function sampleCementBag(system: UnitSystem): string {
  return system === "imperial" ? "94 lb bags" : "50 kg bags";
}
