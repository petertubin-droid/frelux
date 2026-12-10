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
import { findOpenings } from "./openings";
import { parseLength } from "./units";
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
    : words.reduce((sum, w) => sum + (Number.isFinite(w.confidence) ? w.confidence : 0), 0) /
      words.length;

/** Group words into reading lines by vertical overlap, then left to right. */
export function groupLines(words: OcrWord[]): Line[] {
  const sorted = [...words].sort((a, b) => a.bbox.y - b.bbox.y || a.bbox.x - b.bbox.x);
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

const SEPARATOR = /(?:\s*[x×*]\s*|\s+by\s+)/i;

/** Find "3600 x 4200" and the many ways a drawing writes the same pair. */
export function findDimensionPairs(
  lines: Line[],
  system: UnitSystem,
): { pairs: ParsedDimensionPair[]; rejected: string[] } {
  const pairs: ParsedDimensionPair[] = [];
  const rejected: string[] = [];

  for (const line of lines) {
    const text = line.text.replace(/[|]/g, " ").replace(/\s+/g, " ").trim();
    if (!text) continue;

    // A whole line that is a pair, e.g. "3.6 m x 4.2 m".
    const parts = text.split(SEPARATOR);
    if (parts.length === 2) {
      const a = parseLength(parts[0], system);
      const b = parseLength(parts[1], system);
      if (a && b) {
        pairs.push({
          across: a,
          down: b,
          raw: text,
          centre: line.centre,
          confidence: line.confidence,
        });
        continue;
      }
      // A line that looks like a pair but did not read as one is reported, not
      // silently dropped: a plan that lost a room should say so.
      if (/\d/.test(text) && text.length <= 24) rejected.push(text);
      continue;
    }

    // A pair written across two words with the separator in its own word.
    for (let index = 0; index < line.words.length; index += 1) {
      if (!SEPARATOR.test(` ${line.words[index].text} `)) continue;
      const left = line.words[index - 1];
      const right = line.words[index + 1];
      if (!left || !right) continue;
      const a = parseLength(left.text, system);
      const b = parseLength(right.text, system);
      if (!a || !b) continue;
      pairs.push({
        across: a,
        down: b,
        raw: `${left.text} ${line.words[index].text} ${right.text}`,
        centre: centreOf([left, right]),
        confidence: meanConfidence([left, right]),
      });
    }
  }

  return { pairs, rejected };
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
 * A label takes the nearest dimension pair within the match radius; a pair that
 * no label claims still becomes a room, named for its type as "unnamed", because
 * a measured room the reader could not name is more useful than a missing one.
 */
export function interpretPage(
  page: OcrPage,
  system: UnitSystem = "metric",
): OcrInterpretation {
  const lines = groupLines(page.words);
  const { pairs, rejected } = findDimensionPairs(lines, system);
  const labels = findLabels(lines);

  const radius =
    MATCH_RADIUS_FRACTION * Math.max(page.widthPx || 1, page.heightPx || 1);
  const usable = pairs.filter((pair) => pair.confidence >= MIN_DIMENSION_CONFIDENCE);
  const claimed = new Set<number>();
  const rooms: OcrRoomDraft[] = [];
  const unresolvedLabels: string[] = [];

  const distance = (
    a: { x: number; y: number },
    b: { x: number; y: number },
  ) => Math.hypot(a.x - b.x, a.y - b.y);

  for (const label of labels) {
    let bestIndex = -1;
    let bestDistance = Infinity;
    usable.forEach((pair, index) => {
      if (claimed.has(index)) return;
      const gap = distance(label.centre, pair.centre);
      if (gap < bestDistance) {
        bestDistance = gap;
        bestIndex = index;
      }
    });
    if (bestIndex < 0 || bestDistance > radius) {
      unresolvedLabels.push(label.text);
      continue;
    }
    claimed.add(bestIndex);
    const pair = usable[bestIndex];
    rooms.push({
      name: label.displayName,
      spaceType: label.spaceType,
      widthM: pair.across.metres,
      lengthM: pair.down.metres,
      confidence: (label.confidence + pair.confidence) / 2,
      raw: `${label.text} · ${pair.raw}`,
    });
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
    });
  });

  // Openings: a door or window mark belongs to the room it sits in or beside.
  const openingRadius = radius * 1.5;
  const { openings, unsized } = findOpenings(lines, system);
  for (const opening of openings) {
    let nearest: OcrRoomDraft | null = null;
    let nearestGap = Infinity;
    const placed: Array<{ room: OcrRoomDraft; gap: number }> = [];
    for (const room of rooms) {
      const match = usable.find((pair) => room.raw.includes(pair.raw));
      if (!match) continue;
      const gap = distance(opening.centre, match.centre);
      placed.push({ room, gap });
      if (gap < nearestGap) {
        nearestGap = gap;
        nearest = room;
      }
    }
    if (!nearest || nearestGap > openingRadius) continue;
    if (opening.category === "window") {
      nearest.windows = (nearest.windows ?? 0) + 1;
    } else {
      nearest.doors = (nearest.doors ?? 0) + 1;
    }
    nearest.openingsRead = true;
  }

  return {
    rooms,
    unresolvedLabels,
    unsizedOpenings: unsized,
    unnamedDimensions,
    rejectedText: rejected.slice(0, 20),
    confidence: meanConfidence(page.words),
  };
}
