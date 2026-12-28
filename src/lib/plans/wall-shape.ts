/**
 * Reshaping a stretch of a wall: shift it, bend it or curve it, from one chosen
 * point on the wall to another.
 *
 * A draughtsman rarely draws a wall that runs dead straight from end to end.
 * A wardrobe recess pushes a stretch of a bedroom wall back 600 mm, a bay
 * pushes a lounge wall out into a curve, a corridor wall kinks round a duct.
 * Each of those is said the same way: "from here to here, move it out this
 * far". That is the request this module takes.
 *
 * The result is always made of ordinary straight walls. A shifted stretch is a
 * return, a run and a return; a bend is two legs meeting at an apex; a curve is
 * an arc drawn as short straight chords, as a block layer builds one. Because
 * every piece is a plain wall, every measure, schedule, price and drawing that
 * already reads walls reads the reshaped one correctly, with no second
 * geometry to keep in step. The pieces made from the section share a `shape`
 * tag so the studio can say what they are and straighten them again.
 *
 * Rules kept here, so a reshape can never leave a wall that cannot be built:
 * - no piece shorter than a wall can be (300 mm): a cut point that would leave
 *   a stub at an end goes to that end instead;
 * - a shift needs returns at least 300 mm deep, so the step can be built;
 * - a curve is never deeper than a half circle;
 * - a door or window never ends up across a turn: one fully inside a shifted
 *   stretch moves out with it, one fully outside the section stays where it
 *   is, and anything else is refused with a sentence that says what to move.
 */

import type { Point, PresetDocument } from "./preset-document";
import {
  WALL_MAX_LENGTH_M,
  WALL_MIN_LENGTH_M,
  WALL_OPENING_NIB_MM,
  distanceToWall,
  addWallOpening,
  findWall,
  joinWallWithNeighbours,
  removeWall,
  wallArc,
  wallLengthMm,
  wallRunLengthM,
  type PresetWall,
  type PresetWallOpening,
  type WallOpeningCategory,
} from "./partition-walls";

export type WallShapeKind = "shift" | "bend" | "curve";

export const WALL_SHAPE_LABELS: Record<WallShapeKind, string> = {
  shift: "Shift",
  bend: "Bend",
  curve: "Curve",
};

/** Cut points are placed on this step along the wall, millimetres. */
export const WALL_SECTION_STEP_MM = 50;
/** The shortest stretch a bend or a curve can be drawn over. */
export const WALL_SECTION_MIN_BEND_MM = 600;
/** The shortest stretch a shift can move. */
export const WALL_SECTION_MIN_SHIFT_MM = Math.round(WALL_MIN_LENGTH_M * 1000);
/** A shift's returns must be buildable walls. */
export const WALL_SHIFT_MIN_DEPTH_MM = Math.round(WALL_MIN_LENGTH_M * 1000);
/** A bend or curve shallower than this is a straight wall. */
export const WALL_BEND_MIN_DEPTH_MM = 50;
/** Longest chord a curve is built from, and the most it turns at a joint. */
export const WALL_CURVE_TARGET_CHORD_MM = 600;
export const WALL_CURVE_MAX_TURN_DEG = 12;

export interface WallSectionRequest {
  wallId: string;
  /** Distances along the wall from its first point, millimetres, any order. */
  fromMm: number;
  toMm: number;
  kind: WallShapeKind;
  /**
   * How far the stretch moves, millimetres. Positive moves it to the wall's
   * left-hand normal on the board (with y down): for a wall drawn west to
   * east, south; negative, north. For a curve, the depth at its middle.
   */
  depthMm: number;
}

/** The tag every piece made from a reshaped section carries. */
export type WallShapeTag = NonNullable<PresetWall["shape"]>;

type ShapedWall = PresetWall;

export interface WallSectionPlan {
  /** The section as it will be cut, after snapping, millimetres. */
  fromMm: number;
  toMm: number;
  depthMm: number;
  /** Every piece, in order from the wall's first point to its last. */
  pieces: Array<{
    x1: number;
    y1: number;
    x2: number;
    y2: number;
    /** Set on a curve's pieces: each is a true arc of the one circle. */
    sagittaMm?: number;
  }>;
  /** Index range of the pieces that make the reshaped section. */
  sectionStart: number;
  sectionEnd: number;
  /** Total centre-line length after the reshape, millimetres. */
  lengthMm: number;
}

export type WallSectionOutcome =
  { ok: true; plan: WallSectionPlan } | { ok: false; reason: string };

export type WallReshapeResult =
  | {
      ok: true;
      document: PresetDocument;
      /** Ids of every wall the old wall became, in order. */
      wallIds: string[];
      group: string;
    }
  | { ok: false; reason: string; document: PresetDocument };

const round3 = (value: number) => Math.round(value * 1000) / 1000;
const EPS = 1e-6;

function unit(wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">) {
  const length = Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) || 1;
  const ux = (wall.x2 - wall.x1) / length;
  const uy = (wall.y2 - wall.y1) / length;
  return { ux, uy, nx: -uy, ny: ux, length };
}

/**
 * The point on a wall nearest a press, as a distance along it in millimetres,
 * held to the wall's ends.
 */
export function offsetOnWallMm(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
  point: Point,
): number {
  const { ux, uy, length } = unit(wall);
  const along = (point.x - wall.x1) * ux + (point.y - wall.y1) * uy;
  return Math.round(Math.min(length, Math.max(0, along)) * 1000);
}

/** The board point a distance along a wall, millimetres from its first point. */
export function pointOnWall(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
  offsetMm: number,
): Point {
  const { ux, uy } = unit(wall);
  const at = offsetMm / 1000;
  return { x: round3(wall.x1 + ux * at), y: round3(wall.y1 + uy * at) };
}

/**
 * A cut point as it will be used: on the 50 mm step, and at an end when it
 * would leave less than a buildable wall there.
 */
export function snapSectionPointMm(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
  offsetMm: number,
): number {
  const lengthMm = wallLengthMm(wall);
  const minMm = Math.round(WALL_MIN_LENGTH_M * 1000);
  if (!Number.isFinite(offsetMm)) return 0;
  const stepped =
    Math.round(offsetMm / WALL_SECTION_STEP_MM) * WALL_SECTION_STEP_MM;
  const held = Math.min(lengthMm, Math.max(0, stepped));
  if (held < minMm) return 0;
  if (lengthMm - held < minMm) return lengthMm;
  return held;
}

/** Which way a positive depth pushes a wall, in compass words on the board. */
export function shapeSideName(
  wall: Pick<PresetWall, "x1" | "y1" | "x2" | "y2">,
  sign: 1 | -1,
): string {
  const { nx, ny } = unit(wall);
  const x = nx * sign;
  const y = ny * sign;
  // The board runs y down, so +y is south.
  const deg = ((Math.atan2(-y, x) * 180) / Math.PI + 360) % 360;
  const names = [
    "east",
    "north-east",
    "north",
    "north-west",
    "west",
    "south-west",
    "south",
    "south-east",
  ];
  return names[Math.round(deg / 45) % 8];
}

/** The points of a curve through a and b, bulging depth to the normal. */
function arcPoints(
  a: Point,
  b: Point,
  nx: number,
  ny: number,
  depthM: number,
): { points: Point[]; centre: Point; radius: number } {
  const chord = Math.hypot(b.x - a.x, b.y - a.y);
  const s = Math.abs(depthM);
  const sign = Math.sign(depthM);
  const radius = (chord * chord) / (8 * s) + s / 2;
  // The angle the whole arc sweeps.
  const sweep = 2 * Math.asin(Math.min(1, chord / (2 * radius)));
  const sweepFull = s > chord / 2 + EPS ? 2 * Math.PI - sweep : sweep;
  const arcLength = radius * sweepFull;
  const minChord = WALL_MIN_LENGTH_M + 0.001;
  let count = Math.max(
    2,
    Math.ceil((arcLength * 1000) / WALL_CURVE_TARGET_CHORD_MM),
    Math.ceil((sweepFull * 180) / Math.PI / WALL_CURVE_MAX_TURN_DEG),
  );
  // An even count puts a joint at the apex, so the depth asked for is the
  // depth built.
  if (count % 2 === 1) count += 1;
  // No chord may be shorter than a buildable wall.
  while (count > 2 && 2 * radius * Math.sin(sweepFull / count / 2) < minChord) {
    count -= 2;
  }
  // The centre sits on the far side of the chord from the bulge.
  const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
  const toCentre = radius - s;
  const centre = {
    x: mid.x - nx * sign * toCentre,
    y: mid.y - ny * sign * toCentre,
  };
  const startAngle = Math.atan2(a.y - centre.y, a.x - centre.x);
  const endAngle = Math.atan2(b.y - centre.y, b.x - centre.x);
  // Walk the way that passes through the bulge.
  const apex = { x: mid.x + nx * sign * s, y: mid.y + ny * sign * s };
  const apexAngle = Math.atan2(apex.y - centre.y, apex.x - centre.x);
  const norm = (angle: number) =>
    ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const ccwToEnd = norm(endAngle - startAngle);
  const ccwToApex = norm(apexAngle - startAngle);
  const direction = ccwToApex <= ccwToEnd ? 1 : -1;
  const total = direction === 1 ? ccwToEnd : 2 * Math.PI - ccwToEnd;
  const points: Point[] = [a];
  for (let index = 1; index < count; index += 1) {
    const angle = startAngle + (direction * (total * index)) / count;
    points.push({
      x: round3(centre.x + radius * Math.cos(angle)),
      y: round3(centre.y + radius * Math.sin(angle)),
    });
  }
  points.push(b);
  return { points, centre, radius };
}

/**
 * Work out a reshape without changing anything: what the pieces will be, or
 * why it cannot be drawn. The studio draws this as the preview.
 */
export function planWallSection(
  wall: PresetWall,
  request: Omit<WallSectionRequest, "wallId">,
): WallSectionOutcome {
  const lengthMm = wallLengthMm(wall);
  const lo = snapSectionPointMm(wall, Math.min(request.fromMm, request.toMm));
  const hi = snapSectionPointMm(wall, Math.max(request.fromMm, request.toMm));
  const spanMm = hi - lo;
  const kind = request.kind;
  const depthMm = Math.round(request.depthMm);
  const minSpan =
    kind === "shift" ? WALL_SECTION_MIN_SHIFT_MM : WALL_SECTION_MIN_BEND_MM;
  if (spanMm < minSpan) {
    return {
      ok: false,
      reason: `Pick a stretch at least ${minSpan} mm long to ${kind}; this one is ${Math.max(0, spanMm)} mm.`,
    };
  }
  if (!Number.isFinite(depthMm) || depthMm === 0) {
    return { ok: false, reason: "Give how far the stretch should move." };
  }
  const absDepth = Math.abs(depthMm);
  if (kind === "shift" && absDepth < WALL_SHIFT_MIN_DEPTH_MM) {
    return {
      ok: false,
      reason: `A shift needs to move at least ${WALL_SHIFT_MIN_DEPTH_MM} mm so its returns can be built.`,
    };
  }
  if (kind !== "shift" && absDepth < WALL_BEND_MIN_DEPTH_MM) {
    return {
      ok: false,
      reason: `A ${kind} shallower than ${WALL_BEND_MIN_DEPTH_MM} mm is a straight wall.`,
    };
  }
  const maxDepthMm =
    kind === "curve"
      ? Math.floor(spanMm / 2)
      : Math.round(WALL_MAX_LENGTH_M * 1000);
  if (absDepth > maxDepthMm) {
    return {
      ok: false,
      reason:
        kind === "curve"
          ? `A curve over ${spanMm} mm can be at most ${maxDepthMm} mm deep (a half circle).`
          : `That is deeper than a single wall can run (${maxDepthMm} mm).`,
    };
  }

  const { nx, ny } = unit(wall);
  const depthM = depthMm / 1000;
  const start = { x: wall.x1, y: wall.y1 };
  const end = { x: wall.x2, y: wall.y2 };
  const a = pointOnWall(wall, lo);
  const b = pointOnWall(wall, hi);
  const out = (p: Point): Point => ({
    x: round3(p.x + nx * depthM),
    y: round3(p.y + ny * depthM),
  });

  if (wallArc(wall)) {
    return {
      ok: false,
      reason:
        "This piece is already curved. Straighten it first, then reshape the straight wall.",
    };
  }
  let section: Point[];
  let circle: { centre: Point; radius: number } | null = null;
  if (kind === "shift") {
    section = [a, out(a), out(b), b];
  } else if (kind === "bend") {
    section = [a, out(pointOnWall(wall, (lo + hi) / 2)), b];
  } else {
    const arc = arcPoints(a, b, nx, ny, depthM);
    section = arc.points;
    circle = { centre: arc.centre, radius: arc.radius };
  }

  const chain: Point[] = [];
  if (lo > 0) chain.push(start);
  chain.push(...section);
  if (hi < lengthMm) chain.push(end);
  const pieces = chain.slice(1).map((to, index) => ({
    x1: chain[index].x,
    y1: chain[index].y,
    x2: to.x,
    y2: to.y,
  }));
  const sectionStart = lo > 0 ? 1 : 0;
  const sectionEnd = sectionStart + section.length - 2;
  // Each piece of a curve is a true arc of the one circle, not a chord: its
  // sagitta is r(1 − cos(θ/2)) for the angle θ it spans, on the side away from
  // the centre. Drawn as an arc and measured along it.
  if (circle) {
    for (let index = sectionStart; index <= sectionEnd; index += 1) {
      const piece = pieces[index];
      const chordM = Math.hypot(piece.x2 - piece.x1, piece.y2 - piece.y1);
      const half = Math.asin(Math.min(1, chordM / (2 * circle.radius)));
      const sag = circle.radius * (1 - Math.cos(half));
      const mid = {
        x: (piece.x1 + piece.x2) / 2,
        y: (piece.y1 + piece.y2) / 2,
      };
      const pnx = -(piece.y2 - piece.y1) / (chordM || 1);
      const pny = (piece.x2 - piece.x1) / (chordM || 1);
      const away =
        (mid.x - circle.centre.x) * pnx + (mid.y - circle.centre.y) * pny;
      const sagittaMm = Math.round(Math.sign(away || 1) * sag * 1e6) / 1000;
      if (Math.abs(sagittaMm) >= 0.5) {
        (piece as WallSectionPlan["pieces"][number]).sagittaMm = sagittaMm;
      }
    }
  }
  for (const piece of pieces) {
    const length = Math.hypot(piece.x2 - piece.x1, piece.y2 - piece.y1);
    if (length < WALL_MIN_LENGTH_M - 0.002) {
      return {
        ok: false,
        reason: `That would leave a piece ${Math.round(length * 1000)} mm long, shorter than a wall can be built.`,
      };
    }
    if (length > WALL_MAX_LENGTH_M + EPS) {
      return {
        ok: false,
        reason: "That would make a piece longer than a single wall can run.",
      };
    }
  }
  const total = pieces.reduce((sum, piece) => sum + wallRunLengthM(piece), 0);
  return {
    ok: true,
    plan: {
      fromMm: lo,
      toMm: hi,
      depthMm,
      pieces,
      sectionStart,
      sectionEnd,
      lengthMm: Math.round(total * 1000),
    },
  };
}

function openingName(opening: PresetWallOpening): string {
  return opening.label?.trim() || opening.category;
}

function nextId(taken: Set<string>): string {
  let index = taken.size + 1;
  while (taken.has(`wall-${index}`)) index += 1;
  taken.add(`wall-${index}`);
  return `wall-${index}`;
}

/**
 * Reshape a stretch of a wall in the document. The wall becomes its pieces:
 * the first keeps the wall's id, so it stays selected, and the rest follow it
 * in the drawing order. Openings outside the section stay exactly where they
 * stand; one inside a shifted stretch moves out with it.
 */
export function reshapeWallSection(
  document: PresetDocument,
  request: WallSectionRequest,
): WallReshapeResult {
  const wall = findWall(document, request.wallId);
  if (!wall) {
    return {
      ok: false,
      reason: "That wall is no longer on the plan.",
      document,
    };
  }
  const outcome = planWallSection(wall, request);
  if (!outcome.ok) return { ok: false, reason: outcome.reason, document };
  const { plan } = outcome;
  const { fromMm: lo, toMm: hi } = plan;
  const lengthMm = wallLengthMm(wall);
  const nib = WALL_OPENING_NIB_MM;

  // Where each opening goes: the index of its piece and its offset there.
  const placed: Array<{ piece: number; opening: PresetWallOpening }> = [];
  for (const opening of wall.openings ?? []) {
    const near = opening.offsetMm;
    const far = opening.offsetMm + opening.widthMm;
    if (lo > 0 && far <= lo - nib) {
      placed.push({ piece: 0, opening });
      continue;
    }
    if (hi < lengthMm && near >= hi + nib) {
      placed.push({
        piece: plan.pieces.length - 1,
        opening: { ...opening, offsetMm: near - hi },
      });
      continue;
    }
    if (request.kind === "shift" && near >= lo + nib && far <= hi - nib) {
      placed.push({
        piece: plan.sectionStart + 1,
        opening: { ...opening, offsetMm: near - lo },
      });
      continue;
    }
    return {
      ok: false,
      reason:
        request.kind === "shift"
          ? `The ${openingName(opening)} at ${near} mm crosses a corner of the shift. Pick the stretch round it, or slide it ${nib} mm clear of the cut first.`
          : `The ${openingName(opening)} at ${near} mm is in the stretch. A door or window cannot ${request.kind === "bend" ? "sit across a bend" : "sit in a curve"}; move it out first.`,
      document,
    };
  }

  const partitions = (document.partitions ?? []) as ShapedWall[];
  const taken = new Set(partitions.map((entry) => entry.id));
  const ownTag = (wall as ShapedWall).shape;
  const group = (() => {
    let index = 1;
    const used = new Set(
      partitions.map((entry) => entry.shape?.group).filter(Boolean),
    );
    while (used.has(`shape-${index}`)) index += 1;
    return `shape-${index}`;
  })();
  const shaped: ShapedWall[] = plan.pieces.map((piece, index) => {
    const id = index === 0 ? wall.id : nextId(taken);
    const inSection = index >= plan.sectionStart && index <= plan.sectionEnd;
    const base: ShapedWall = {
      ...wall,
      id,
      ...piece,
      openings: placed
        .filter((entry) => entry.piece === index)
        .map((entry) => entry.opening),
    };
    delete base.shape;
    if (piece.sagittaMm === undefined) delete base.sagittaMm;
    if (inSection) base.shape = { group, kind: request.kind };
    else if (ownTag) base.shape = ownTag;
    return base;
  });

  const at = partitions.findIndex((entry) => entry.id === wall.id);
  const next = [
    ...partitions.slice(0, at),
    ...shaped,
    ...partitions.slice(at + 1),
  ];
  return {
    ok: true,
    document: { ...document, partitions: next },
    wallIds: shaped.map((entry) => entry.id),
    group,
  };
}

/** The pieces of a reshaped section, in drawing order. */
export function wallsInShape(
  document: Pick<PresetDocument, "partitions">,
  group: string,
): ShapedWall[] {
  return ((document.partitions ?? []) as ShapedWall[]).filter(
    (wall) => wall.shape?.group === group,
  );
}

/** What a reshaped piece is, for the inspector. */
export function shapeOf(
  wall: PresetWall | null | undefined,
): WallShapeTag | null {
  return (wall as ShapedWall | null | undefined)?.shape ?? null;
}

/**
 * Put a reshaped section back to a straight wall between its two cut points.
 * Doors and windows on the section are refused rather than guessed at.
 */
export function straightenShape(
  document: PresetDocument,
  group: string,
): WallReshapeResult {
  const pieces = wallsInShape(document, group);
  if (pieces.length === 0) {
    return {
      ok: false,
      reason: "That shape is no longer on the plan.",
      document,
    };
  }
  if (pieces.some((piece) => (piece.openings ?? []).length > 0)) {
    return {
      ok: false,
      reason:
        "Take the doors and windows off the reshaped stretch before straightening it.",
      document,
    };
  }
  const first = pieces[0];
  const last = pieces[pieces.length - 1];
  const straight: ShapedWall = {
    ...first,
    x1: first.x1,
    y1: first.y1,
    x2: last.x2,
    y2: last.y2,
    openings: [],
  };
  delete straight.shape;
  delete straight.sagittaMm;
  const length = Math.hypot(
    straight.x2 - straight.x1,
    straight.y2 - straight.y1,
  );
  if (length < WALL_MIN_LENGTH_M - EPS) {
    return {
      ok: false,
      reason: "The shape closes on itself; delete it instead.",
      document,
    };
  }
  const drop = new Set(pieces.slice(1).map((piece) => piece.id));
  const partitions = (document.partitions ?? [])
    .filter((entry) => !drop.has(entry.id))
    .map((entry) => (entry.id === first.id ? straight : entry));
  // The straight stretch joins the wall either side of it again, so a shift
  // undone by straightening leaves one wall, as it was drawn. A join can keep
  // the neighbour's id, so the run is followed by where it stands.
  const middle = {
    x: (first.x1 + last.x2) / 2,
    y: (first.y1 + last.y2) / 2,
  };
  const standing = (doc: PresetDocument) =>
    (doc.partitions ?? []).find(
      (entry) =>
        (entry.floor ?? 0) === (first.floor ?? 0) &&
        distanceToWall(entry, middle) < 0.001,
    );
  let joined: PresetDocument = { ...document, partitions };
  let id = first.id;
  for (let pass = 0; pass < 4; pass += 1) {
    const result = joinWallWithNeighbours(joined, id);
    joined = result.document;
    id = standing(joined)?.id ?? id;
    if (result.joined.length === 0) break;
  }
  const survivor = standing(joined);
  return {
    ok: true,
    document: joined,
    wallIds: survivor ? [survivor.id] : [first.id],
    group,
  };
}


export interface WallSectionSpanResult {
  ok: boolean;
  reason?: string;
  document: PresetDocument;
  wallIds: string[];
  droppedOpenings?: number;
}

/**
 * Delete (cut out) a marked stretch [fromMm, toMm] of a partition wall,
 * leaving clean left/right wall segments and an open pass-through between
 * point A and point B. When the whole wall is selected, removes the wall.
 */
export function deleteWallSection(
  document: PresetDocument,
  request: { wallId: string; fromMm: number; toMm: number },
): WallSectionSpanResult {
  const wall = findWall(document, request.wallId);
  if (!wall) {
    return {
      ok: false,
      reason: "That wall is no longer on the plan.",
      document,
      wallIds: [],
    };
  }
  const lengthMm = wallLengthMm(wall);
  const rawA = Math.min(request.fromMm, request.toMm);
  const rawB = Math.max(request.fromMm, request.toMm);
  const fromMm = Math.max(0, Math.min(lengthMm, Math.round(rawA)));
  const toMm = Math.max(0, Math.min(lengthMm, Math.round(rawB)));
  if (toMm - fromMm < 50) {
    return {
      ok: false,
      reason: "Mark a stretch at least 50 mm long before deleting it.",
      document,
      wallIds: [wall.id],
    };
  }
  const minPieceMm = Math.round(WALL_MIN_LENGTH_M * 1000);
  const keepLeft = fromMm >= minPieceMm;
  const keepRight = lengthMm - toMm >= minPieceMm;

  // Deleting the whole wall
  if (!keepLeft && !keepRight) {
    return {
      ok: true,
      document: removeWall(document, wall.id),
      wallIds: [],
      droppedOpenings: (wall.openings ?? []).length,
    };
  }

  const { ux, uy } = unit(wall);
  const existingOpenings = wall.openings ?? [];
  const crossesCut = existingOpenings.some((o) => {
    const start = o.offsetMm;
    const end = o.offsetMm + o.widthMm;
    return (
      (keepLeft && start < fromMm && end > fromMm) ||
      (keepRight && start < toMm && end > toMm)
    );
  });
  if (crossesCut) {
    return {
      ok: false,
      reason:
        "A door or window crosses one of your marked points. Move A or B clear of the opening first.",
      document,
      wallIds: [wall.id],
    };
  }

  const partitions = document.partitions ?? [];
  const usedIds = new Set(partitions.map((p) => p.id));
  const nextId = () => {
    let n = 1;
    while (usedIds.has(`${wall.id}-s${n}`) || usedIds.has(`w${n}`)) n += 1;
    const candidate = `${wall.id}-s${n}`;
    usedIds.add(candidate);
    return candidate;
  };

  const pieces: PresetWall[] = [];
  let keptOpenings = 0;

  if (keepLeft) {
    const leftOpenings = existingOpenings.filter(
      (o) => o.offsetMm + o.widthMm <= fromMm + 1,
    );
    keptOpenings += leftOpenings.length;
    const left: PresetWall = {
      ...wall,
      x2: round3(wall.x1 + ux * (fromMm / 1000)),
      y2: round3(wall.y1 + uy * (fromMm / 1000)),
      openings: leftOpenings,
    };
    delete left.sagittaMm;
    delete left.shape;
    pieces.push(left);
  }

  if (keepRight) {
    const rightStart = toMm / 1000;
    const rightOpenings = existingOpenings
      .filter((o) => o.offsetMm >= toMm - 1)
      .map((o) => ({ ...o, offsetMm: Math.max(0, o.offsetMm - toMm) }));
    keptOpenings += rightOpenings.length;
    const right: PresetWall = {
      ...wall,
      id: keepLeft ? nextId() : wall.id,
      x1: round3(wall.x1 + ux * rightStart),
      y1: round3(wall.y1 + uy * rightStart),
      openings: rightOpenings,
    };
    delete right.sagittaMm;
    delete right.shape;
    pieces.push(right);
  }

  const at = partitions.findIndex((p) => p.id === wall.id);
  const next = [
    ...partitions.slice(0, at),
    ...pieces,
    ...partitions.slice(at + 1),
  ];
  return {
    ok: true,
    document: { ...document, partitions: next },
    wallIds: pieces.map((p) => p.id),
    droppedOpenings: Math.max(0, existingOpenings.length - keptOpenings),
  };
}

/**
 * Add a door, window or open archway centered precisely inside the marked
 * stretch [fromMm, toMm] of a partition wall.
 */
export function addOpeningInWallSection(
  document: PresetDocument,
  request: {
    wallId: string;
    fromMm: number;
    toMm: number;
    category: WallOpeningCategory;
  },
): WallSectionSpanResult {
  const wall = findWall(document, request.wallId);
  if (!wall) {
    return {
      ok: false,
      reason: "That wall is no longer on the plan.",
      document,
      wallIds: [],
    };
  }
  const lengthMm = wallLengthMm(wall);
  const fromMm = Math.max(0, Math.min(lengthMm, Math.round(Math.min(request.fromMm, request.toMm))));
  const toMm = Math.max(0, Math.min(lengthMm, Math.round(Math.max(request.fromMm, request.toMm))));
  const spanMm = toMm - fromMm;
  const minOpeningMm = 300;
  if (spanMm < minOpeningMm) {
    return {
      ok: false,
      reason: `Mark a stretch at least ${minOpeningMm} mm wide for a ${request.category}.`,
      document,
      wallIds: [wall.id],
    };
  }
  const widthMm = Math.max(
    minOpeningMm,
    Math.min(
      request.category === "window" ? 1200 : request.category === "opening" ? spanMm : 900,
      spanMm,
    ),
  );
  const offsetMm = Math.max(
    WALL_OPENING_NIB_MM,
    Math.min(
      lengthMm - widthMm - WALL_OPENING_NIB_MM,
      Math.round(fromMm + (spanMm - widthMm) / 2),
    ),
  );
  const nextDoc = addWallOpening(document, wall.id, {
    category: request.category,
    widthMm,
    offsetMm,
  });
  if (nextDoc === document) {
    return {
      ok: false,
      reason: `A ${request.category} does not fit inside that marked stretch (check clear wall nibs or nearby openings).`,
      document,
      wallIds: [wall.id],
    };
  }
  return {
    ok: true,
    document: nextDoc,
    wallIds: [wall.id],
  };
}
