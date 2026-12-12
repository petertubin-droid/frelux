/**
 * The magnet: what a dragged room or opening is allowed to snap onto.
 *
 * The drafting grid already puts rooms on 50 mm steps, but a grid step is not an
 * alignment. Two rooms can be on the grid and still be 50 mm apart, or share an
 * edge on one wall and miss by a step on the next, and the drawing then needs
 * nudging by hand until the numbers happen to agree. This module answers the
 * other question: given where the pointer has taken a room, is there a place
 * within a hair of it where an edge or a centre lines up with a neighbour, and
 * if so, where is the guide line that shows it.
 *
 * Five things are worth lining up, and they are all the same arithmetic on a
 * different pair of edges: near edge to near edge, far edge to far edge, centre
 * to centre, and the two "butt against it" places where this room's edge meets
 * a neighbour's so the pair touch with no gap and no overlap.
 */

/** A rectangle in plan metres, which is what the board draws. */
export interface SnapRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A line to draw while the magnet is holding.
 *
 * `at` is the line's own position (x for a vertical guide, y for a horizontal
 * one) and `from`/`to` bound it along the other axis, so the guide spans both
 * rectangles it relates rather than the whole board.
 */
export interface AlignmentGuide {
  axis: "x" | "y";
  at: number;
  from: number;
  to: number;
}

export interface AlignedPosition {
  x: number;
  y: number;
  guides: AlignmentGuide[];
  /** Which axes the magnet actually moved, so the board can say so. */
  snappedX: boolean;
  snappedY: boolean;
}

interface Candidate {
  /** Where the moving rectangle's origin would go. */
  value: number;
  /** The line that would then be shared. */
  at: number;
  from: number;
  to: number;
}

const round = (value: number) => Math.round(value * 1000) / 1000;

/** The nearest candidate within the threshold, or null when none is close. */
function nearest(
  candidates: readonly Candidate[],
  current: number,
  threshold: number,
): Candidate | null {
  let best: Candidate | null = null;
  let bestDistance = threshold + Number.EPSILON;
  for (const candidate of candidates) {
    if (!Number.isFinite(candidate.value)) continue;
    const distance = Math.abs(candidate.value - current);
    // Strictly nearer, so the first of two equal candidates wins and the
    // result does not flicker between them as the pointer moves.
    if (distance < bestDistance) {
      bestDistance = distance;
      best = candidate;
    }
  }
  return best;
}

/**
 * Snap a dragged rectangle to its neighbours' edges and centres.
 *
 * Each axis is decided on its own: a room can align its left edge with one
 * neighbour while its top edge lines up with another, which is how a corridor
 * between two bedrooms is actually placed. `thresholdM` is in plan metres, so
 * the caller converts a few pixels at the current zoom into a distance a hand
 * can aim at.
 */
export function snapToNeighbours(
  moving: SnapRect,
  neighbours: readonly SnapRect[],
  thresholdM: number,
): AlignedPosition {
  const xs: Candidate[] = [];
  const ys: Candidate[] = [];

  for (const other of neighbours) {
    // Vertical lines: x of this room's left edge, right edge, centre, and the
    // two places where it butts against the neighbour.
    const verticals: Array<{ value: number; at: number }> = [
      { value: other.x, at: other.x },
      { value: other.x + other.w - moving.w, at: other.x + other.w },
      {
        value: other.x + other.w / 2 - moving.w / 2,
        at: other.x + other.w / 2,
      },
      { value: other.x + other.w, at: other.x + other.w },
      { value: other.x - moving.w, at: other.x },
    ];
    for (const line of verticals) {
      xs.push({
        value: line.value,
        at: line.at,
        from: Math.min(moving.y, other.y),
        to: Math.max(moving.y + moving.h, other.y + other.h),
      });
    }

    const horizontals: Array<{ value: number; at: number }> = [
      { value: other.y, at: other.y },
      { value: other.y + other.h - moving.h, at: other.y + other.h },
      {
        value: other.y + other.h / 2 - moving.h / 2,
        at: other.y + other.h / 2,
      },
      { value: other.y + other.h, at: other.y + other.h },
      { value: other.y - moving.h, at: other.y },
    ];
    for (const line of horizontals) {
      ys.push({
        value: line.value,
        at: line.at,
        from: Math.min(moving.x, other.x),
        to: Math.max(moving.x + moving.w, other.x + other.w),
      });
    }
  }

  const threshold = Math.max(0, thresholdM);
  const hitX = nearest(xs, moving.x, threshold);
  const hitY = nearest(ys, moving.y, threshold);

  const guides: AlignmentGuide[] = [];
  if (hitX) {
    guides.push({
      axis: "x",
      at: round(hitX.at),
      from: round(hitX.from),
      to: round(hitX.to),
    });
  }
  if (hitY) {
    guides.push({
      axis: "y",
      at: round(hitY.at),
      from: round(hitY.from),
      to: round(hitY.to),
    });
  }

  return {
    x: hitX ? round(hitX.value) : moving.x,
    y: hitY ? round(hitY.value) : moving.y,
    guides,
    snappedX: hitX !== null,
    snappedY: hitY !== null,
  };
}

export interface OpeningSnap {
  offsetMm: number;
  /** The opening's centre along the wall, mm, when the magnet held. */
  atMm: number | null;
}

/**
 * Snap a dragged opening to the places on its wall: the two corners and the
 * middle.
 *
 * The same three places the inspector offers as buttons, so a window dragged
 * near the middle of a wall lands exactly on it instead of 40 mm beside it and
 * the button then reads as unpressed for a window the eye calls centred.
 */
export function snapOpeningOffset(
  offsetMm: number,
  wall: {
    wallMm: number;
    widthMm: number;
  },
  thresholdMm: number,
): OpeningSnap {
  const span = Math.max(0, Math.round(wall.wallMm) - Math.round(wall.widthMm));
  const places = [0, Math.round(span / 2), span];
  let best: number | null = null;
  let bestDistance = Math.max(0, thresholdMm) + Number.EPSILON;
  for (const place of places) {
    const distance = Math.abs(place - offsetMm);
    if (distance < bestDistance) {
      bestDistance = distance;
      best = place;
    }
  }
  if (best === null) return { offsetMm, atMm: null };
  return {
    offsetMm: best,
    atMm: best + Math.round(wall.widthMm) / 2,
  };
}
