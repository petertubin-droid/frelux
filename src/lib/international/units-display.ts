// =========================================================
// FRELUX International Unit Display
//
// Canonical storage stays METRIC everywhere (database, engines,
// stored estimates). This module is a DISPLAY layer only:
// it converts metric values to imperial for on-page text.
//
// Per-user preference lives in localStorage (per site policy),
// defaulting to metric. Dual formatting always shows both units,
// with the preferred system first - so numbers can never mislead.
// =========================================================

import {
  AREA_TO_M2,
  LENGTH_TO_M,
  MASS_TO_KG,
  VOLUME_TO_L,
} from "@/lib/convert/units";

export type UnitSystem = "metric" | "imperial";

const STORAGE_KEY = "frelux_unit_system";

export const CONVERSIONS = {
  M2_TO_FT2: 1 / AREA_TO_M2.ft2,
  M_TO_FT: 1 / LENGTH_TO_M.ft,
  MM_TO_IN: LENGTH_TO_M.mm / LENGTH_TO_M.in,
  KG_TO_LB: 1 / MASS_TO_KG.lb,
  L_TO_GAL: 1 / VOLUME_TO_L.gal_us,
} as const;

/**
 * The market's length unit, as the market context saves it (feet for a US
 * visitor, metres for a Nigerian one). Kept as a literal so this display
 * module does not pull in the whole market context.
 */
const MARKET_LENGTH_KEY = "frelux_length_unit";
const IMPERIAL_LENGTHS = new Set(["feet", "foot", "ft", "inches", "in", "yards"]);

/**
 * The visitor's measuring system. A choice they made here wins; without one,
 * the length unit of their market decides, so a US visitor sees feet and
 * inches from the first drawing instead of having to switch.
 */
export function getStoredUnitSystem(): UnitSystem {
  try {
    const v = window.localStorage.getItem(STORAGE_KEY);
    if (v === "imperial" || v === "metric") return v;
    const length = window.localStorage.getItem(MARKET_LENGTH_KEY);
    return length && IMPERIAL_LENGTHS.has(length.trim().toLowerCase())
      ? "imperial"
      : "metric";
  } catch {
    return "metric";
  }
}

export function setStoredUnitSystem(system: UnitSystem): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, system);
  } catch {
    // localStorage unavailable - preference simply isn't persisted
  }
}

/**
 * One formatter per precision, built once. `toLocaleString` with options builds
 * a fresh Intl.NumberFormat on every call, which is slow enough to show when a
 * drawing relabels every wall on each pointer step. The output is identical.
 */
const numberFormats = new Map<number, Intl.NumberFormat>();
function nf(value: number, maxDigits = 2): string {
  let format = numberFormats.get(maxDigits);
  if (!format) {
    format = new Intl.NumberFormat(undefined, {
      maximumFractionDigits: maxDigits,
    });
    numberFormats.set(maxDigits, format);
  }
  return format.format(value);
}

/** Format an area given in square metres for the given system. */
export function formatArea(sqMetres: number, system: UnitSystem): string {
  return system === "metric"
    ? `${nf(sqMetres)} m²`
    : `${nf(sqMetres * CONVERSIONS.M2_TO_FT2)} ft²`;
}

/** Format a length given in metres. */
export function formatLength(metres: number, system: UnitSystem): string {
  return system === "metric"
    ? `${nf(metres)} m`
    : `${nf(metres * CONVERSIONS.M_TO_FT)} ft`;
}

/** Format a short length given in millimetres. */
export function formatShortLength(mm: number, system: UnitSystem): string {
  return system === "metric"
    ? `${nf(mm)} mm`
    : `${nf(mm * CONVERSIONS.MM_TO_IN)} in`;
}

/** Format a weight given in kilograms. */
export function formatWeight(kg: number, system: UnitSystem): string {
  return system === "metric"
    ? `${nf(kg)} kg`
    : `${nf(kg * CONVERSIONS.KG_TO_LB)} lb`;
}

/** Format a volume given in litres. */
export function formatVolume(litres: number, system: UnitSystem): string {
  return system === "metric"
    ? `${nf(litres)} L`
    : `${nf(litres * CONVERSIONS.L_TO_GAL)} gal`;
}

/**
 * Dual display for result screens: preferred system first,
 * the other in parentheses. Independent of the toggle, both
 * numbers are always visible.
 */
export function formatAreaDual(sqMetres: number): string {
  const preferred = getStoredUnitSystem();
  const other: UnitSystem = preferred === "metric" ? "imperial" : "metric";
  return `${formatArea(sqMetres, preferred)} (${formatArea(sqMetres, other)})`;
}

export function formatLengthDual(metres: number): string {
  const preferred = getStoredUnitSystem();
  const other: UnitSystem = preferred === "metric" ? "imperial" : "metric";
  return `${formatLength(metres, preferred)} (${formatLength(metres, other)})`;
}

/**
 * An editable length.
 *
 * A stored document is metres. A visitor who works in feet must type feet and
 * read feet back, so an input converts on both sides rather than showing a metre
 * number under a feet label. Rounding is two decimals in the display unit, which
 * is what an input field can hold without turning 3.05 m into 3.0499999.
 */
export function inputUnitLabel(
  system: UnitSystem = getStoredUnitSystem(),
): "m" | "ft" {
  return system === "imperial" ? "ft" : "m";
}

export function metresToInput(
  metres: number,
  system: UnitSystem = getStoredUnitSystem(),
): number {
  const value = system === "imperial" ? metres * CONVERSIONS.M_TO_FT : metres;
  return Math.round(value * 100) / 100;
}

export function inputToMetres(
  value: number,
  system: UnitSystem = getStoredUnitSystem(),
): number {
  if (!Number.isFinite(value)) return value;
  const metres = system === "imperial" ? value / CONVERSIONS.M_TO_FT : value;
  // Two decimals of a metre is 10 mm, the precision the plans are rounded to.
  return Math.round(metres * 100) / 100;
}
