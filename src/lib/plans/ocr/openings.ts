/**
 * Reading the doors and windows a drawing marks.
 *
 * The first version of this engine read text and dimensions only, which meant a
 * plan from a photograph started with no openings at all. Drawings do name their
 * openings: D, D1, D2, W, W1, DW, "door", "window", "entrance", and often a size
 * beside the code ("900 x 2100"). This reads those marks, gives every room the
 * counts the drawing states, and places them on walls so the studio opens with
 * openings where the drawing had them rather than a blank wall.
 *
 * What it will not do is invent a count. A code with no size takes the market's
 * standard size for its type, and the review screen says so; a code that belongs
 * to no room is reported, not spread around.
 */

import type { OpeningCategory, OpeningWall } from "@/lib/estimation/openings";
import { parseLength } from "./units";
import type { ParsedLength, UnitSystem } from "./types";

/** A door or window mark found on the drawing. */
export interface ParsedOpening {
  /** The code as recognised, e.g. "D1", "W2", "DW". */
  code: string;
  category: OpeningCategory;
  widthMm: number;
  heightMm: number;
  /** True when the size came from the market default rather than the drawing. */
  sizedByDefault: boolean;
  centre: { x: number; y: number };
  confidence: number;
}

/** The size a drawing in this market means when it names an opening and no size. */
export interface OpeningDefaults {
  door: { widthMm: number; heightMm: number };
  window: { widthMm: number; heightMm: number };
  entrance: { widthMm: number; heightMm: number };
}

/**
 * Market defaults, in the market's own trade sizes: a metric drawing's 900 mm
 * door and 1200 mm window, an imperial drawing's 36 x 80 inch door and 48 inch
 * window. These are the sizes the estimators already carry for each market.
 */
export function openingDefaultsFor(system: UnitSystem): OpeningDefaults {
  if (system === "imperial") {
    return {
      door: { widthMm: 914, heightMm: 2032 },
      window: { widthMm: 1219, heightMm: 1219 },
      entrance: { widthMm: 914, heightMm: 2032 },
    };
  }
  return {
    door: { widthMm: 900, heightMm: 2100 },
    window: { widthMm: 1200, heightMm: 1200 },
    entrance: { widthMm: 1000, heightMm: 2100 },
  };
}

const DOOR_CODE = /^(?:d|dr|door)(\d+)?$/i;
const WINDOW_CODE = /^(?:w|win|window)(\d+)?$/i;
const BOTH_CODE = /^(?:dw|wd)$/i;
const ENTRANCE_CODE = /^(?:ed|entr(?:ance)?|main\s*door|front\s*door)$/i;
const WORD = /^(?:door|doors|window|windows|entrance)$/i;

/** Classify one token as an opening code, or null. */
export function classifyOpeningCode(token: string): OpeningCategory | null {
  const text = String(token ?? "").trim().replace(/[.:;,]$/, "");
  if (!text) return null;
  if (ENTRANCE_CODE.test(text)) return "entrance_door";
  if (DOOR_CODE.test(text)) return "internal_door";
  if (WINDOW_CODE.test(text)) return "window";
  if (BOTH_CODE.test(text)) return "window";
  if (WORD.test(text)) return /window/i.test(text) ? "window" : "internal_door";
  return null;
}

/**
 * Find opening marks on a page.
 *
 * A mark is a code on its own, or a code followed by a size ("D1 900 x 2100").
 * A size with no code is not an opening: it is a room dimension, and treating it
 * as one would put a window in every bedroom.
 */
export function findOpenings(
  lines: Array<{ text: string; centre: { x: number; y: number }; confidence: number }>,
  system: UnitSystem,
): { openings: ParsedOpening[]; unsized: string[] } {
  const defaults = openingDefaultsFor(system);
  const openings: ParsedOpening[] = [];
  const unsized: string[] = [];

  for (const line of lines) {
    const tokens = line.text.trim().split(/\s+/);
    const category = tokens
      .map((token) => classifyOpeningCode(token))
      .find((value): value is OpeningCategory => value !== null);
    if (!category) continue;

    // The size, when the drawing states one, follows the code.
    let widthMm = 0;
    let heightMm = 0;
    const codeIndex = tokens.findIndex((token) => classifyOpeningCode(token) !== null);
    const after = tokens.slice(codeIndex + 1).join(" ");
    const sizeMatch = after.match(
      /(\d+(?:\.\d+)?\s*(?:mm|cm|m|ft|'|"|in)?)\s*(?:x|×)\s*(\d+(?:\.\d+)?\s*(?:mm|cm|m|ft|'|"|in)?)/i,
    );
    if (sizeMatch) {
      const first = parseLength(sizeMatch[1], system);
      const second = parseLength(sizeMatch[2], system);
      if (first && second) {
        // Openings are quoted in millimetres on a metric drawing and inches on an
        // imperial one; both are read here as metres and stored in millimetres.
        widthMm = Math.round(first.metres * 1000);
        heightMm = Math.round(second.metres * 1000);
      }
    }

    const fallback =
      category === "window"
        ? defaults.window
        : category === "entrance_door"
          ? defaults.entrance
          : defaults.door;

    if (!widthMm || !heightMm) {
      widthMm = fallback.widthMm;
      heightMm = fallback.heightMm;
      unsized.push(`${tokens[codeIndex]} (${category === "window" ? "window" : "door"} size assumed)`);
    }

    openings.push({
      code: tokens[codeIndex],
      category,
      widthMm,
      heightMm,
      sizedByDefault: !sizeMatch,
      centre: line.centre,
      confidence: line.confidence,
    });
  }

  return { openings, unsized };
}

/** The wall an opening sits on, chosen so a door is not put in a bedroom's only window wall. */
export function wallForOpening(category: OpeningCategory, index: number): OpeningWall {
  if (category === "window") return index % 2 === 0 ? "north" : "east";
  if (category === "entrance_door") return "south";
  return index % 2 === 0 ? "south" : "west";
}

/** A length the wall must be able to hold the opening in, in metres. */
export function openingFits(wallLengthM: number, widthMm: number): boolean {
  return wallLengthM * 1000 >= widthMm + 200;
}

/** Read a size pair from a schedule row, exported for the tests and the review. */
export function parseOpeningSize(
  text: string,
  system: UnitSystem,
): { widthMm: number; heightMm: number } | null {
  const match = String(text).match(
    /(\d+(?:\.\d+)?\s*(?:mm|cm|m|ft|'|"|in)?)\s*(?:x|×)\s*(\d+(?:\.\d+)?\s*(?:mm|cm|m|ft|'|"|in)?)/i,
  );
  if (!match) return null;
  const a: ParsedLength | null = parseLength(match[1], system);
  const b: ParsedLength | null = parseLength(match[2], system);
  if (!a || !b) return null;
  return { widthMm: Math.round(a.metres * 1000), heightMm: Math.round(b.metres * 1000) };
}
