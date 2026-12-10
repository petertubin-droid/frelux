/**
 * Reading a length off a building drawing.
 *
 * Plans are dimensioned in four different ways and every one of them appears on
 * real drawings: millimetres by convention (3600), metres with a suffix (3.6 m),
 * feet and inches (12'6"), and bare feet in imperial markets (12). A number with
 * no unit is therefore not "unknown": it is a millimetre figure on a metric
 * drawing and a foot figure on an imperial one, and guessing wrong turns a 3.6 m
 * bedroom into a 3600 m one or a 12 ft room into a 3.6 m room.
 *
 * The rules below are the whole of the inference, they are disclosed in the
 * review screen, and each one is pinned by a test.
 */

import type { ParsedLength, UnitSystem } from "./types";

/** Values outside this range are a misread, not a room. */
export const MIN_PLAUSIBLE_M = 0.3;
export const MAX_PLAUSIBLE_M = 60;

const FEET_PER_M = 1 / 0.3048;

/** OCR confuses these inside digit runs; only applied next to a digit. */
function repairDigits(text: string): string {
  return text
    .replace(/(?<=\d)[oO](?=\d|$)/g, "0")
    .replace(/(?<=\d)[lI](?=\d|$)/g, "1")
    .replace(/(?<=\d)[sS](?=\d|$)/g, "5")
    .replace(/(?<=\d)[,](?=\d{3}\b)/g, "");
}

/** Feet-and-inches as a single number of metres, e.g. 12'6" -> 3.81. */
function feetInches(feet: number, inches: number): number {
  return (feet + inches / 12) / FEET_PER_M;
}

/**
 * Read one length token.
 *
 * Accepts: `3600`, `3600mm`, `360 mm`, `3.6m`, `3.6 m`, `360cm`, `12'`, `12ft`,
 * `12'6"`, `12'-6"`, `12 ft 6 in`, `36"`, `36in`.
 * Returns null when the text is not a length or the value is not plausible.
 */
export function parseLength(
  raw: string,
  system: UnitSystem = "metric",
): ParsedLength | null {
  const text = repairDigits(String(raw ?? "").trim().toLowerCase());
  if (!text) return null;

  // Feet and inches, with the many ways a drawing writes them.
  const ftIn = text.match(
    /^(\d+(?:\.\d+)?)\s*(?:'|’|′|ft|feet)\s*[-\s]?\s*(\d+(?:\.\d+)?)?\s*(?:"|”|″|in|inch|inches)?$/,
  );
  if (ftIn) {
    const feet = Number(ftIn[1]);
    const inches = ftIn[2] ? Number(ftIn[2]) : 0;
    const metres = feetInches(feet, inches);
    return plausible(metres, "ft", raw, false);
  }

  // A bare inch figure, e.g. 36".
  const inchesOnly = text.match(/^(\d+(?:\.\d+)?)\s*(?:"|”|″|in|inch|inches)$/);
  if (inchesOnly) {
    const metres = Number(inchesOnly[1]) / 12 / FEET_PER_M;
    return plausible(metres, "in", raw, false);
  }

  // A number with a metric suffix.
  const metric = text.match(/^(\d+(?:\.\d+)?)\s*(mm|cm|m)$/);
  if (metric) {
    const value = Number(metric[1]);
    const unit = metric[2] as "mm" | "cm" | "m";
    const metres = unit === "mm" ? value / 1000 : unit === "cm" ? value / 100 : value;
    return plausible(metres, unit, raw, false);
  }

  // A bare number: the market decides what it means.
  const bare = text.match(/^(\d+(?:\.\d+)?)$/);
  if (bare) {
    const value = Number(bare[1]);
    if (system === "imperial") {
      // 12 means twelve feet; 144 means twelve feet in inches and is read as
      // inches only when it is large enough to be implausible as feet.
      if (value >= 100) return plausible(value / 12 / FEET_PER_M, "in", raw, true);
      return plausible(value / FEET_PER_M, "ft", raw, true);
    }
    // Metric drawings write millimetres by convention, so a figure of 300 or
    // more is millimetres. A figure below that is metres only when it carries a
    // decimal point ("3.6"), because a bare small integer on a metric plan is
    // a room number, a door width in millimetres, or a misread, and inventing a
    // unit for it would put a 12 m bedroom on the board.
    if (value >= 300) return plausible(value / 1000, "mm", raw, true);
    if (text.includes(".")) return plausible(value, "m", raw, true);
    return null;
  }

  return null;
}

function plausible(
  metres: number,
  unit: ParsedLength["unit"],
  raw: string,
  inferred: boolean,
): ParsedLength | null {
  if (!Number.isFinite(metres)) return null;
  if (metres < MIN_PLAUSIBLE_M || metres > MAX_PLAUSIBLE_M) return null;
  return { metres: Math.round(metres * 1000) / 1000, unit, raw, inferred };
}

/** Format a length for the review screen, in the visitor's own system. */
export function formatLengthFor(system: UnitSystem, metres: number): string {
  if (system === "imperial") {
    const totalInches = metres * FEET_PER_M * 12;
    const feet = Math.floor(totalInches / 12);
    const inches = Math.round(totalInches - feet * 12);
    return inches === 12 ? `${feet + 1}'0"` : `${feet}'${inches}"`;
  }
  return `${(Math.round(metres * 100) / 100).toFixed(2)} m`;
}
