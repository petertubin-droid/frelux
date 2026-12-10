/**
 * Words in, rooms out.
 *
 * The recogniser hands over a page of words with boxes. This turns them into
 * "a bedroom, 3.6 by 4.2 metres" by finding dimension pairs and room labels and
 * matching each label to the pair nearest it on the page, because that is how a
 * drawing is read: the text sits inside or beside the room it describes.
 *
 * Everything here is arithmetic on boxes and strings, so it is tested against
 * real drawing text without a browser.
 */

import { matchLabel } from "./labels";
import { classifyOpeningCode, findOpenings } from "./openings";
import {
  findArea,
  normaliseDigits,
  parseLength,
  type ParsedArea,
} from "./units";
import type {
  OcrInterpretation,
  OcrPage,
  OcrRoomDraft,
  OcrWord,
  ParsedDimensionPair,
  ParsedLabel,
  UnitSystem,
} from "./types";

/** How far a label may sit from its dimension, as a fraction of the page. */
export const MATCH_RADIUS_FRACTION = 0.28;

/** Two words on the same line when their boxes overlap vertically this much. */
const LINE_OVERLAP = 0.5;

/** A dimension pair needs both sides to clear this confidence to be used. */
export const MIN_DIMENSION_CONFIDENCE = 45;

interface Line {
  words: OcrWord[];
  text: string;
  centre: { x: number; y: number };
  confidence: number;
}

const centreOf = (words: OcrWord[]) => {
  const xs = words.map((w) => w.bbox.x + w.bbox.w / 2);
  const ys = words.map((w) => w.bbox.y + w.bbox.h / 2);
  return {
    x: xs.reduce((a, b) => a + b, 0) / Math.max(1, xs.length),
    y: ys.reduce((a, b) => a + b, 0) / Math.max(1, ys.length),
  };
};

const meanConfidence = (words: OcrWord[]) =>
  words.length === 0
    ? 0
    : words.reduce(
        (sum, w) => sum + (Number.isFinite(w.confidence) ? w.confidence : 0),
        0,
      ) / words.length;

/** Group words into reading lines by vertical overlap, then left to right. */
export function groupLines(words: OcrWord[]): Line[] {
  const sorted = [...words].sort(
    (a, b) => a.bbox.y - b.bbox.y || a.bbox.x - b.bbox.x,
  );
  const lines: OcrWord[][] = [];
  for (const word of sorted) {
    const line = lines.find((candidate) => {
      const ref = candidate[0];
      const overlap =
        Math.min(ref.bbox.y + ref.bbox.h, word.bbox.y + word.bbox.h) -
        Math.max(ref.bbox.y, word.bbox.y);
      return overlap >= LINE_OVERLAP * Math.min(ref.bbox.h, word.bbox.h);
    });
    if (line) line.push(word);
    else lines.push([word]);
  }
  // A row is not a line: two rooms side by side share a row but carry their own
  // label, so a wide horizontal gap starts a new segment. Without this,
  // "BEDROOM ... LIVING ROOM" becomes one string and the room takes the wrong
  // name.
  const segments: OcrWord[][] = [];
  for (const group of lines) {
    const ordered = [...group].sort((a, b) => a.bbox.x - b.bbox.x);
    let current: OcrWord[] = [];
    for (const word of ordered) {
      const previous = current[current.length - 1];
      const gap = previous
        ? word.bbox.x - (previous.bbox.x + previous.bbox.w)
        : 0;
      const height = Math.max(previous?.bbox.h ?? 0, word.bbox.h);
      if (previous && gap > 1.6 * height) {
        segments.push(current);
        current = [];
      }
      current.push(word);
    }
    if (current.length) segments.push(current);
  }

  return segments.map((group) => ({
    words: group,
    text: group.map((w) => w.text).join(" "),
    centre: centreOf(group),
    confidence: meanConfidence(group),
  }));
}

/** The widest a written length runs, in tokens: "12 ft 6 in" is four. */
const MAX_LENGTH_TOKENS = 4;

/** Two readings of one size agree when each side is within this fraction. */
const DUPLICATE_TOLERANCE = 0.03;

const isMetricUnit = (unit: string) =>
  unit === "mm" || unit === "cm" || unit === "m";

/**
 * Bring a line to one spelling of a pair: brackets dropped (an estate agent's
 * "3.60m x 4.20m (11'10" x 13'9")"), digits normalised, and every separator
 * that stands between two figures written as its own " x " token, so
 * "3600x4200", "3.6m×4.2m", "12' by 14'" and "3600 * 4200" all tokenise alike.
 */
function tokeniseForPairs(text: string): string[] {
  const cleaned = normaliseDigits(text.replace(/[|()[\]{}]/g, " "))
    .replace(/(?<=[\d'"″”’′]|\d\s?(?:mm|cm|m|ft|in))\s*[x×X*]\s*(?=\d)/g, " x ")
    .replace(/\s+by\s+(?=\d)/gi, " x ")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned ? cleaned.split(" ") : [];
}

/** Find "3600 x 4200" and the many ways a drawing writes the same pair. */
export function findDimensionPairs(
  lines: Line[],
  system: UnitSystem,
): { pairs: ParsedDimensionPair[]; rejected: string[]; duplicates: string[] } {
  const pairs: ParsedDimensionPair[] = [];
  const rejected: string[] = [];
  const duplicates: string[] = [];

  for (const line of lines) {
    const tokens = tokeniseForPairs(line.text);
    if (tokens.length === 0) continue;
    const linePairs: ParsedDimensionPair[] = [];
    let sawSeparator = false;
    let openingSize = false;
    let consumed = 0;

    for (let index = 0; index < tokens.length; index += 1) {
      if (tokens[index] !== "x" || index < consumed) continue;
      sawSeparator = true;

      // The longest run of tokens on each side that reads as one length.
      let left: { span: number; value: ReturnType<typeof parseLength> } | null =
        null;
      for (
        let span = Math.min(MAX_LENGTH_TOKENS, index - consumed);
        span >= 1;
        span -= 1
      ) {
        const value = parseLength(
          tokens.slice(index - span, index).join(" "),
          system,
        );
        if (value) {
          left = { span, value };
          break;
        }
      }
      let right: {
        span: number;
        value: ReturnType<typeof parseLength>;
      } | null = null;
      for (
        let span = Math.min(MAX_LENGTH_TOKENS, tokens.length - index - 1);
        span >= 1;
        span -= 1
      ) {
        const value = parseLength(
          tokens.slice(index + 1, index + 1 + span).join(" "),
          system,
        );
        if (value) {
          right = { span, value };
          break;
        }
      }
      if (!left?.value || !right?.value) continue;

      const start = index - left.span;
      const end = index + right.span;
      consumed = end + 1;

      // "D1 900 x 2100" is the size of a door, not of a room.
      if (
        tokens
          .slice(0, start)
          .some((token) => classifyOpeningCode(token) !== null)
      ) {
        openingSize = true;
        continue;
      }

      linePairs.push({
        across: left.value,
        down: right.value,
        raw: tokens.slice(start, end + 1).join(" "),
        centre: line.centre,
        confidence: line.confidence,
      });
    }

    // Dual-unit dimensioning gives the same room twice on one line. Keep the
    // reading in the visitor's system and report the other, rather than
    // building a second, phantom room from it.
    const kept: ParsedDimensionPair[] = [];
    for (const pair of linePairs) {
      const twin = kept.findIndex((other) => samePair(other, pair));
      if (twin < 0) {
        kept.push(pair);
        continue;
      }
      const preferMetric = system === "metric";
      const pairMatches = isMetricUnit(pair.across.unit) === preferMetric;
      const otherMatches =
        isMetricUnit(kept[twin].across.unit) === preferMetric;
      if (pairMatches && !otherMatches) {
        duplicates.push(kept[twin].raw);
        kept[twin] = pair;
      } else {
        duplicates.push(pair.raw);
      }
    }
    pairs.push(...kept);

    // A line that looks like a pair but did not read as one is reported, not
    // silently dropped: a plan that lost a room should say so.
    if (sawSeparator && kept.length === 0 && !openingSize) {
      const text = line.text.replace(/\s+/g, " ").trim();
      if (/\d/.test(text) && text.length <= 32) rejected.push(text);
    }
  }

  return { pairs, rejected, duplicates };
}

function samePair(a: ParsedDimensionPair, b: ParsedDimensionPair): boolean {
  const close = (x: number, y: number) =>
    Math.abs(x - y) <= DUPLICATE_TOLERANCE * Math.max(x, y);
  return (
    (close(a.across.metres, b.across.metres) &&
      close(a.down.metres, b.down.metres)) ||
    (close(a.across.metres, b.down.metres) &&
      close(a.down.metres, b.across.metres))
  );
}

/** An area written on a line that carries no pair, e.g. "洋室 6帖" or "BEDROOM 12.5 m²". */
interface FoundArea {
  area: ParsedArea;
  centre: { x: number; y: number };
  confidence: number;
}

function findAreas(lines: Line[], pairLines: Set<Line>): FoundArea[] {
  const found: FoundArea[] = [];
  for (const line of lines) {
    if (pairLines.has(line)) continue;
    const area = findArea(line.text);
    if (area)
      found.push({ area, centre: line.centre, confidence: line.confidence });
  }
  return found;
}

const UNIT_NAMES: Record<string, string> = {
  mm: "millimetres",
  cm: "centimetres",
  m: "metres",
  ft: "feet",
  in: "inches",
};

function unitNoteFor(pair: ParsedDimensionPair): string | undefined {
  const inferred = [pair.across, pair.down].filter((side) => side.inferred);
  if (inferred.length === 0) return undefined;
  const units = [
    ...new Set(inferred.map((side) => UNIT_NAMES[side.unit] ?? side.unit)),
  ];
  return `no unit written, read as ${units.join(" and ")}`;
}

/** Find room labels and where they sit. */
export function findLabels(lines: Line[]): ParsedLabel[] {
  const labels: ParsedLabel[] = [];
  for (const line of lines) {
    const match = matchLabel(line.text);
    if (!match) continue;
    labels.push({
      text: line.text.trim(),
      spaceType: match.spaceType,
      displayName: match.displayName,
      centre: line.centre,
      confidence: line.confidence,
    });
  }
  return labels;
}

/**
 * Read one recognised page into room drafts.
 *
 * A label takes the nearest dimension pair within the match radius; failing
 * that, the nearest written area, which becomes a square room flagged for the
 * reader to reshape. A pair that no label claims still becomes a room, named
 * "Unnamed space", because a measured room the reader could not name is more
 * useful than a missing one. Rooms of the same type are numbered so each one
 * can be told apart on the board and in the review.
 */
export function interpretPage(
  page: OcrPage,
  system: UnitSystem = "metric",
): OcrInterpretation {
  const lines = groupLines(page.words);
  const { pairs, rejected, duplicates } = findDimensionPairs(lines, system);
  const labels = findLabels(lines);

  const radius =
    MATCH_RADIUS_FRACTION * Math.max(page.widthPx || 1, page.heightPx || 1);
  const usable = pairs.filter(
    (pair) => pair.confidence >= MIN_DIMENSION_CONFIDENCE,
  );
  const pairLines = new Set(
    lines.filter((line) => pairs.some((pair) => pair.centre === line.centre)),
  );
  const areas = findAreas(lines, pairLines).filter(
    (found) => found.confidence >= MIN_DIMENSION_CONFIDENCE,
  );
  const claimed = new Set<number>();
  const claimedAreas = new Set<number>();
  const rooms: OcrRoomDraft[] = [];
  const unresolvedLabels: string[] = [];
  const areaOnlyRooms: string[] = [];

  const distance = (a: { x: number; y: number }, b: { x: number; y: number }) =>
    Math.hypot(a.x - b.x, a.y - b.y);

  const nearest = <T extends { centre: { x: number; y: number } }>(
    from: { x: number; y: number },
    items: T[],
    taken: Set<number>,
  ) => {
    let bestIndex = -1;
    let bestDistance = Infinity;
    items.forEach((item, index) => {
      if (taken.has(index)) return;
      const gap = distance(from, item.centre);
      if (gap < bestDistance) {
        bestDistance = gap;
        bestIndex = index;
      }
    });
    return bestIndex >= 0 && bestDistance <= radius ? bestIndex : -1;
  };

  for (const label of labels) {
    const pairIndex = nearest(label.centre, usable, claimed);
    if (pairIndex >= 0) {
      claimed.add(pairIndex);
      const pair = usable[pairIndex];
      rooms.push({
        name: label.displayName,
        spaceType: label.spaceType,
        widthM: pair.across.metres,
        lengthM: pair.down.metres,
        confidence: (label.confidence + pair.confidence) / 2,
        raw: `${label.text} · ${pair.raw}`,
        unitNote: unitNoteFor(pair),
        anchor: pair.centre,
      });
      continue;
    }
    const areaIndex = nearest(label.centre, areas, claimedAreas);
    if (areaIndex >= 0) {
      claimedAreas.add(areaIndex);
      const found = areas[areaIndex];
      const side = Math.round(Math.sqrt(found.area.squareMetres) * 1000) / 1000;
      rooms.push({
        name: label.displayName,
        spaceType: label.spaceType,
        widthM: side,
        lengthM: side,
        confidence: (label.confidence + found.confidence) / 2,
        raw: `${label.text} · ${found.area.raw}`,
        areaOnly: true,
        unitNote: `area only (${found.area.squareMetres} m²), drawn square`,
        anchor: found.centre,
      });
      continue;
    }
    unresolvedLabels.push(label.text);
  }

  const unnamedDimensions: string[] = [];
  usable.forEach((pair, index) => {
    if (claimed.has(index)) return;
    unnamedDimensions.push(pair.raw);
    rooms.push({
      name: "Unnamed space",
      spaceType: "other",
      widthM: pair.across.metres,
      lengthM: pair.down.metres,
      confidence: pair.confidence,
      raw: pair.raw,
      unitNote: unitNoteFor(pair),
      anchor: pair.centre,
    });
  });

  // Openings: a door or window mark belongs to the room it sits in or beside,
  // and keeps the size the drawing wrote beside it.
  const openingRadius = radius * 1.5;
  const { openings, unsized } = findOpenings(lines, system);
  for (const opening of openings) {
    let owner: OcrRoomDraft | null = null;
    let ownerGap = Infinity;
    for (const room of rooms) {
      if (!room.anchor) continue;
      const gap = distance(opening.centre, room.anchor);
      if (gap < ownerGap) {
        ownerGap = gap;
        owner = room;
      }
    }
    if (!owner || ownerGap > openingRadius) continue;
    if (opening.category === "window") {
      owner.windows = (owner.windows ?? 0) + 1;
    } else {
      owner.doors = (owner.doors ?? 0) + 1;
    }
    owner.openings = [
      ...(owner.openings ?? []),
      {
        code: opening.code,
        category: opening.category,
        widthMm: opening.widthMm,
        heightMm: opening.heightMm,
        sizedByDefault: opening.sizedByDefault,
      },
    ];
    owner.openingsRead = true;
  }

  // Number repeated names: "Bedroom 1", "Bedroom 2", in reading order.
  const totals = new Map<string, number>();
  for (const room of rooms)
    totals.set(room.name, (totals.get(room.name) ?? 0) + 1);
  const seen = new Map<string, number>();
  for (const room of rooms) {
    if ((totals.get(room.name) ?? 0) < 2) continue;
    const count = (seen.get(room.name) ?? 0) + 1;
    seen.set(room.name, count);
    room.name = `${room.name} ${count}`;
  }
  for (const room of rooms) if (room.areaOnly) areaOnlyRooms.push(room.name);

  const confidence =
    rooms.length > 0
      ? rooms.reduce((sum, room) => sum + room.confidence, 0) / rooms.length
      : meanConfidence(page.words);

  return {
    rooms,
    unresolvedLabels,
    unsizedOpenings: unsized,
    unnamedDimensions,
    rejectedText: rejected.slice(0, 20),
    areaOnlyRooms,
    duplicateDimensions: duplicates.slice(0, 20),
    faintDimensions: pairs
      .filter((pair) => pair.confidence < MIN_DIMENSION_CONFIDENCE)
      .map((pair) => pair.raw)
      .slice(0, 20),
    confidence,
  };
}
