/**
 * Where the position loupe looks and where it sits (Plan Studio, 2027-01-02).
 *
 * The loupe used to magnify a small square round the fingertip for every
 * drag. For a room being moved, the fingertip is always inside that room, so
 * the loupe showed a piece of the room's own floor and label: it never showed
 * where the room was being put. A room move now frames the whole room with a
 * margin of the plan round it, so its walls can be seen against the rooms next
 * to it, and the loupe keeps to a corner that covers neither the finger nor
 * the room. Fine work at a point (a resize grip, a door on a wall, a wall
 * end) keeps the magnified fingertip view, where the exact point matters.
 */

export interface PlanRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface ScreenRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export type LoupeCorner =
  "top-left" | "top-right" | "bottom-left" | "bottom-right";

/** Preferred first: the top corners keep clear of a thumb coming from below. */
export const LOUPE_CORNERS: readonly LoupeCorner[] = [
  "top-left",
  "top-right",
  "bottom-left",
  "bottom-right",
];

/** The room's footprint on the plan, turned rooms included. */
export function roomFootprint(rect: PlanRect, rotationDeg = 0): PlanRect {
  const half = ((rotationDeg % 180) + 180) % 180;
  if (half === 0) return { ...rect };
  const cx = rect.x + rect.w / 2;
  const cy = rect.y + rect.h / 2;
  // A quarter turn swaps the sides exactly, with no rounding left over.
  if (half === 90) {
    return { x: cx - rect.h / 2, y: cy - rect.w / 2, w: rect.h, h: rect.w };
  }
  const turn = half * (Math.PI / 180);
  const cos = Math.abs(Math.cos(turn));
  const sin = Math.abs(Math.sin(turn));
  const w = rect.w * cos + rect.h * sin;
  const h = rect.w * sin + rect.h * cos;
  return { x: cx - w / 2, y: cy - h / 2, w, h };
}

/** Plan metres of margin kept round a framed room, at the least. */
export const PLACEMENT_MARGIN_MIN_M = 1.2;
/** …or this share of the room's longer side, when that is more. */
export const PLACEMENT_MARGIN_SHARE = 0.35;
/** A framed view is never narrower than this, so a store still shows its neighbours. */
export const PLACEMENT_SPAN_MIN_M = 3.5;

/**
 * The square part of the plan a room move shows: the room in the middle, with
 * enough of the plan round it to see what it is being put against.
 */
export function placementView(footprint: PlanRect): PlanRect {
  const longer = Math.max(footprint.w, footprint.h);
  const margin = Math.max(
    PLACEMENT_MARGIN_MIN_M,
    longer * PLACEMENT_MARGIN_SHARE,
  );
  const span = Math.max(PLACEMENT_SPAN_MIN_M, longer + margin * 2);
  const cx = footprint.x + footprint.w / 2;
  const cy = footprint.y + footprint.h / 2;
  return { x: cx - span / 2, y: cy - span / 2, w: span, h: span };
}

/** The loupe's box on the board for a corner, in board pixels. */
export function cornerBox(
  corner: LoupeCorner,
  board: { width: number; height: number },
  size: number,
  inset: number,
): ScreenRect {
  const left = corner.endsWith("left") ? inset : board.width - inset - size;
  const top = corner.startsWith("top") ? inset : board.height - inset - size;
  return { left, top, width: size, height: size };
}

const overlaps = (a: ScreenRect, b: ScreenRect) =>
  a.left < b.left + b.width &&
  b.left < a.left + a.width &&
  a.top < b.top + b.height &&
  b.top < a.top + a.height;

/** Round a fingertip: the pad of a finger and the hand just behind it. */
export const FINGER_CLEARANCE_PX = 44;

/**
 * The corner the loupe sits in. It must not be under the finger (with room for
 * the fingertip round it) and, when it can, not over the room being placed.
 * The first corner clear of both wins; failing that, the first clear of the
 * finger; failing that, the corner furthest from the finger.
 */
export function chooseLoupeCorner(input: {
  /** The finger, in board pixels. */
  finger: { x: number; y: number };
  board: { width: number; height: number };
  size: number;
  inset: number;
  /** What is being placed, in board pixels, when it is a room. */
  avoid?: ScreenRect | null;
}): LoupeCorner {
  const { finger, board, size, inset, avoid } = input;
  const fingerBox: ScreenRect = {
    left: finger.x - FINGER_CLEARANCE_PX,
    top: finger.y - FINGER_CLEARANCE_PX,
    width: FINGER_CLEARANCE_PX * 2,
    height: FINGER_CLEARANCE_PX * 2,
  };
  const boxes = LOUPE_CORNERS.map((corner) => ({
    corner,
    box: cornerBox(corner, board, size, inset),
  }));
  const clearOfFinger = boxes.filter(({ box }) => !overlaps(box, fingerBox));
  const clearOfBoth = avoid
    ? clearOfFinger.filter(({ box }) => !overlaps(box, avoid))
    : clearOfFinger;
  if (clearOfBoth.length) return clearOfBoth[0].corner;
  if (clearOfFinger.length) return clearOfFinger[0].corner;
  let best = boxes[0];
  let bestDistance = -1;
  for (const entry of boxes) {
    const cx = entry.box.left + size / 2;
    const cy = entry.box.top + size / 2;
    const distance = Math.hypot(cx - finger.x, cy - finger.y);
    if (distance > bestDistance) {
      best = entry;
      bestDistance = distance;
    }
  }
  return best.corner;
}

/** The loupe's size for a room move: larger than the fingertip view, never over 45% of the board. */
export function placementLoupeSize(
  board: { width: number; height: number },
  preferred: number,
  floor: number,
): number {
  const room = Math.floor(Math.min(board.width, board.height) * 0.45);
  return Math.max(floor, Math.min(preferred, room));
}
