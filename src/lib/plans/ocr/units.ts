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

/** Arabic-Indic and Persian digits, as plans in Arabic-script markets print them. */
const EASTERN_DIGITS = /[\u0660-\u0669\u06F0-\u06F9]/g;

/** Full-width digits and marks, as Chinese and Japanese drawings often print them. */
function toHalfWidth(text: string): string {
  return text.replace(/[\uFF01-\uFF5E]/g, (ch) =>
    String.fromCharCode(ch.charCodeAt(0) - 0xfee0),
  );
}

/**
 * Bring a token to plain ASCII digits before any rule runs: eastern digits,
 * full-width characters, OCR's letter-for-digit confusions inside digit runs,
 * thousands separators ("4,200") and decimal commas ("3,60", as German, Dutch,
 * Spanish, French and Brazilian drawings write a metre figure).
 */
export function normaliseDigits(text: string): string {
  return toHalfWidth(String(text ?? ""))
    .replace(EASTERN_DIGITS, (ch) => {
      const code = ch.charCodeAt(0);
      return String(code >= 0x06f0 ? code - 0x06f0 : code - 0x0660);
    })
    .replace(/\u066B/g, ".")
    .replace(/(?<=\d)[oO](?=\d|$)/g, "0")
    .replace(/(?<=\d)[lI](?=\d|$)/g, "1")
    .replace(/(?<=\d)[sS](?=\d|$)/g, "5")
    .replace(/(?<=\d),(?=\d{3}(?!\d))/g, "")
    .replace(/(?<=\d),(?=\d{1,2}(?!\d))/g, ".");
}

function repairDigits(text: string): string {
  return normaliseDigits(text);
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
  let text = repairDigits(
    String(raw ?? "")
      .trim()
      .toLowerCase(),
  );
  if (!text) return null;
  // On an imperial drawing OCR often reads a foot mark as a degree sign ("12°");
  // a room side is never an angle, so in a size it is the foot mark it looks like.
  if (system === "imperial") text = text.replace(/(?<=\d)[°º]/g, "'");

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
    const metres =
      unit === "mm" ? value / 1000 : unit === "cm" ? value / 100 : value;
    return plausible(metres, unit, raw, false);
  }

  // A bare number: the market decides what it means.
  const bare = text.match(/^(\d+(?:\.\d+)?)$/);
  if (bare) {
    const value = Number(bare[1]);
    if (system === "imperial") {
      // 12 means twelve feet; 144 means twelve feet in inches and is read as
      // inches only when it is large enough to be implausible as feet.
      if (value >= 100)
        return plausible(value / 12 / FEET_PER_M, "in", raw, true);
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

/**
 * Read one side of an opening size.
 *
 * Openings are quoted in a different unit from rooms on the same drawing: a
 * metric schedule writes millimetres (900 x 2100) like the rooms do, but an
 * imperial door is quoted in inches (36 x 80) while its room is quoted in feet.
 * Reading "36" with the room rule would make a door eleven metres wide, so on an
 * imperial drawing a bare figure here is inches. Anything with a unit keeps it.
 */
export function parseOpeningLength(
  raw: string,
  system: UnitSystem = "metric",
): ParsedLength | null {
  const text = normaliseDigits(
    String(raw ?? "")
      .trim()
      .toLowerCase(),
  );
  if (system === "imperial" && /^\d+(?:\.\d+)?$/.test(text)) {
    return plausible(Number(text) / 12 / FEET_PER_M, "in", raw, true);
  }
  return parseLength(raw, system);
}

/** Areas a drawing writes beside a room, in m². Outside this range is a misread. */
export const MIN_PLAUSIBLE_AREA_M2 = 1;
export const MAX_PLAUSIBLE_AREA_M2 = 400;

/**
 * The floor area Japanese drawings and listings use: one jō (帖 / 畳). The real
 * estate fair-trade rules there set it at no less than 1.62 m², which is the
 * figure plans are drawn to.
 */
export const JO_M2 = 1.62;

export interface ParsedArea {
  squareMetres: number;
  unit: "m2" | "ft2" | "jo";
  raw: string;
}

/**
 * Find a floor area written in a piece of text: "12.5 m²", "12.5 m2", "12 sqm",
 * "135 sq ft", "135 ft²", "6帖", "6畳". Some markets size rooms by area and not
 * by side, so a room with only an area still gets a size, drawn square and
 * flagged so the reader reshapes it.
 */
export function findArea(raw: string): ParsedArea | null {
  const text = normaliseDigits(String(raw ?? "")).toLowerCase();
  const patterns: Array<[RegExp, ParsedArea["unit"]]> = [
    [/(\d+(?:\.\d+)?)\s*(?:帖|畳|jo\b|jou\b)/, "jo"],
    [
      /(\d+(?:\.\d+)?)\s*(?:m²|m2\b|m\?(?!\w)|sq\.?\s*m\b|sqm\b|㎡|平方米|平米)/,
      "m2",
    ],
    [/(\d+(?:\.\d+)?)\s*(?:ft²|sq\.?\s*ft\b|sqft\b|sf\b|ft2\b)/, "ft2"],
  ];
  for (const [pattern, unit] of patterns) {
    const hit = text.match(pattern);
    if (!hit) continue;
    const value = Number(hit[1]);
    const squareMetres =
      unit === "jo"
        ? value * JO_M2
        : unit === "ft2"
          ? value * 0.09290304
          : value;
    if (!Number.isFinite(squareMetres)) continue;
    if (
      squareMetres < MIN_PLAUSIBLE_AREA_M2 ||
      squareMetres > MAX_PLAUSIBLE_AREA_M2
    ) {
      continue;
    }
    return {
      squareMetres: Math.round(squareMetres * 100) / 100,
      unit,
      raw: hit[0],
    };
  }
  return null;
}
