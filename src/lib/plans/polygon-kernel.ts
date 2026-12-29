/**
 * Plan geometry the roof needs and nothing else provided: the union of rooms as
 * one outline, that outline grown by an overhang, and a triangulation of it.
 *
 * Rooms are rectangles that may be turned, so the top floor's outline is a
 * polygon union, not a bounding box: two rooms that share a wall must not make
 * the roof step in and out along the party wall. Everything here works in plan
 * metres on the drawing's own axes (x across, y down), so a positive shoelace
 * area is the corner order `roomCorners` returns.
 *
 * The union is built by an arrangement rather than by a library: every edge is
 * split at every crossing, a piece is kept when the material lies on exactly
 * one side of it, and the kept pieces are walked into rings. That is exact for
 * the shapes a plan makes and needs no dependency to keep in step.
 */

export interface Pt {
  x: number;
  y: number;
}

/** A closed ring: the last point is not repeated. */
export type Ring = Pt[];

export interface Region {
  /** Material boundary, walked with the material on the left. */
  outer: Ring;
  /** Openings in the material, such as a courtyard. */
  holes: Ring[];
}

/** A boundary edge of the region, with the material on its left. */
export interface BoundaryEdge {
  a: Pt;
  b: Pt;
  /** Unit normal pointing into the material. */
  nx: number;
  ny: number;
  length: number;
}

const EPS = 1e-6;
const KEY = 1e6;
const TOL = 1e-4;

export const keyOf = (p: Pt) =>
  `${Math.round(p.x * KEY)}:${Math.round(p.y * KEY)}`;
const clean = (v: number) => Math.round(v * 1e6) / 1e6;

/** A box's four corners, clockwise from the top left, turned about its centre. */
export function boxRing(
  cx: number,
  cy: number,
  w: number,
  h: number,
  rotationDeg = 0,
): Ring {
  const hx = w / 2;
  const hy = h / 2;
  const corners: Pt[] = [
    { x: -hx, y: -hy },
    { x: hx, y: -hy },
    { x: hx, y: hy },
    { x: -hx, y: hy },
  ];
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return corners.map((corner) => ({
    x: clean(cx + corner.x * cos - corner.y * sin),
    y: clean(cy + corner.x * sin + corner.y * cos),
  }));
}

/** Signed area: positive for the corner order `boxRing` returns. */
export function ringArea(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return sum / 2;
}

export function ringPerimeter(ring: Ring): number {
  let sum = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    sum += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return sum;
}

/** Even-odd point in ring, for rings of any shape. */
export function pointInRing(point: Pt, ring: Ring): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    const a = ring[i];
    const b = ring[j];
    const straddles = a.y > point.y !== b.y > point.y;
    if (straddles) {
      const x = ((b.x - a.x) * (point.y - a.y)) / (b.y - a.y) + a.x;
      if (point.x < x) inside = !inside;
    }
  }
  return inside;
}

export function regionArea(region: Region): number {
  return (
    Math.abs(ringArea(region.outer)) -
    region.holes.reduce((sum, hole) => sum + Math.abs(ringArea(hole)), 0)
  );
}

/** A point's distance to a segment, and the nearest point on it. */
export function distanceToSegment(
  p: Pt,
  a: Pt,
  b: Pt,
): { distance: number; foot: Pt; t: number } {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const lengthSq = dx * dx + dy * dy;
  const t =
    lengthSq < EPS
      ? 0
      : Math.max(
          0,
          Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / lengthSq),
        );
  const foot = { x: a.x + dx * t, y: a.y + dy * t };
  return { distance: Math.hypot(p.x - foot.x, p.y - foot.y), foot, t };
}

interface Piece {
  a: Pt;
  b: Pt;
}

/** Every crossing point of two segments, with their parameters. */
function crossings(
  p1: Pt,
  p2: Pt,
  p3: Pt,
  p4: Pt,
): { t: number; u: number; point: Pt }[] {
  const d1x = p2.x - p1.x;
  const d1y = p2.y - p1.y;
  const d2x = p4.x - p3.x;
  const d2y = p4.y - p3.y;
  const denom = d1x * d2y - d1y * d2x;
  if (Math.abs(denom) < 1e-12) return [];
  const t = ((p3.x - p1.x) * d2y - (p3.y - p1.y) * d2x) / denom;
  const u = ((p3.x - p1.x) * d1y - (p3.y - p1.y) * d1x) / denom;
  if (t < -1e-9 || t > 1 + 1e-9 || u < -1e-9 || u > 1 + 1e-9) return [];
  return [{ t, u, point: { x: p1.x + d1x * t, y: p1.y + d1y * t } }];
}

/**
 * The outline of a set of overlapping or touching convex rings: the material
 * boundary only, with the shared walls inside it removed.
 */
export function unionOfRings(rings: Ring[]): Region | null {
  const source = rings.filter((ring) => ring.length >= 3);
  if (source.length === 0) return null;

  const segments: { a: Pt; b: Pt; ring: number; index: number }[] = [];
  source.forEach((ring, ringIndex) => {
    ring.forEach((a, index) => {
      const b = ring[(index + 1) % ring.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) > EPS)
        segments.push({ a, b, ring: ringIndex, index });
    });
  });

  // Split every edge at every crossing so each piece is wholly inside or out.
  const pieces: Piece[] = [];
  for (const segment of segments) {
    const ts = [0, 1];
    for (const other of segments) {
      if (other === segment) continue;
      for (const hit of crossings(segment.a, segment.b, other.a, other.b))
        ts.push(Math.max(0, Math.min(1, hit.t)));
    }
    const sorted = [...new Set(ts.map((t) => Math.round(t * 1e9) / 1e9))].sort(
      (a, b) => a - b,
    );
    for (let i = 0; i < sorted.length - 1; i += 1) {
      const t0 = sorted[i];
      const t1 = sorted[i + 1];
      if (t1 - t0 < 1e-9) continue;
      pieces.push({
        a: {
          x: segment.a.x + (segment.b.x - segment.a.x) * t0,
          y: segment.a.y + (segment.b.y - segment.a.y) * t0,
        },
        b: {
          x: segment.a.x + (segment.b.x - segment.a.x) * t1,
          y: segment.a.y + (segment.b.y - segment.a.y) * t1,
        },
      });
    }
  }

  const insideAny = (p: Pt) => source.some((ring) => pointInRing(p, ring));

  // A piece is on the outline when material lies on exactly one side of it.
  const kept: Piece[] = [];
  const seen = new Set<string>();
  for (const piece of pieces) {
    const dx = piece.b.x - piece.a.x;
    const dy = piece.b.y - piece.a.y;
    const length = Math.hypot(dx, dy);
    if (length < TOL) continue;
    const nx = -dy / length;
    const ny = dx / length;
    const mid = {
      x: (piece.a.x + piece.b.x) / 2,
      y: (piece.a.y + piece.b.y) / 2,
    };
    const step = Math.min(TOL, length / 4);
    const left = insideAny({ x: mid.x + nx * step, y: mid.y + ny * step });
    const right = insideAny({ x: mid.x - nx * step, y: mid.y - ny * step });
    if (left === right) continue;
    const oriented = left ? piece : { a: piece.b, b: piece.a };
    const id = `${keyOf(oriented.a)}>${keyOf(oriented.b)}`;
    if (seen.has(id)) continue;
    seen.add(id);
    kept.push(oriented);
  }
  if (kept.length === 0) return null;

  const outgoing = new Map<string, Piece[]>();
  for (const piece of kept) {
    const from = keyOf(piece.a);
    const list = outgoing.get(from) ?? [];
    list.push(piece);
    outgoing.set(from, list);
  }

  const used = new Set<Piece>();
  const walked: Ring[] = [];
  for (const start of kept) {
    if (used.has(start)) continue;
    const ring: Ring = [];
    let current = start;
    let guard = 0;
    while (!used.has(current) && guard < kept.length * 4 + 16) {
      guard += 1;
      used.add(current);
      ring.push(current.a);
      const at = outgoing.get(keyOf(current.b)) ?? [];
      const inDir = {
        x: current.b.x - current.a.x,
        y: current.b.y - current.a.y,
      };
      let best: Piece | null = null;
      let bestTurn = Infinity;
      for (const candidate of at) {
        if (used.has(candidate) && candidate !== start) continue;
        const outDir = {
          x: candidate.b.x - candidate.a.x,
          y: candidate.b.y - candidate.a.y,
        };
        // Turn from the incoming edge to this one, clockwise positive. Taking
        // the sharpest clockwise turn keeps the material on the left.
        const turn = Math.atan2(
          inDir.x * outDir.y - inDir.y * outDir.x,
          inDir.x * outDir.x + inDir.y * outDir.y,
        );
        const clockwise = turn <= 0 ? -turn : Math.PI * 2 - turn;
        if (clockwise < bestTurn) {
          bestTurn = clockwise;
          best = candidate;
        }
      }
      if (!best) break;
      current = best;
      if (current === start) break;
    }
    const tidy = dropCollinear(ring);
    if (tidy.length >= 3) walked.push(tidy);
  }

  if (walked.length === 0) return null;
  const outerRings = walked.filter((ring) => ringArea(ring) > 0);
  const holeRings = walked.filter((ring) => ringArea(ring) <= 0);
  const outer = (outerRings.length > 0 ? outerRings : walked).sort(
    (a, b) => Math.abs(ringArea(b)) - Math.abs(ringArea(a)),
  )[0];
  const holes = holeRings.filter(
    (hole) => hole.length >= 3 && pointInRing(hole[0], outer),
  );
  return { outer, holes };
}

/** Drop vertices that sit on a straight line between their neighbours. */
export function dropCollinear(ring: Ring): Ring {
  const out: Ring = [];
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[(i - 1 + ring.length) % ring.length];
    const b = ring[i];
    const c = ring[(i + 1) % ring.length];
    const cross = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const sameLine =
      Math.abs(cross) <= 1e-9 * Math.max(1, Math.hypot(c.x - a.x, c.y - a.y));
    if (!sameLine) out.push(b);
  }
  return out.length >= 3 ? out : ring;
}

/** The region grown outward by `d` metres, with mitered corners. */
export function expandRings(rings: Ring[], d: number): Region | null {
  if (d <= 0) return unionOfRings(rings);
  const grown = rings.map((ring) => {
    const centre = ring.reduce(
      (sum, p) => ({
        x: sum.x + p.x / ring.length,
        y: sum.y + p.y / ring.length,
      }),
      { x: 0, y: 0 },
    );
    const first = ring[0];
    const second = ring[1];
    const angle =
      (Math.atan2(second.y - first.y, second.x - first.x) * 180) / Math.PI;
    const width = Math.hypot(second.x - first.x, second.y - first.y) + d * 2;
    const third = ring[2] ?? ring[1];
    const depth = Math.hypot(third.x - second.x, third.y - second.y) + d * 2;
    return boxRing(centre.x, centre.y, width, depth, angle);
  });
  return unionOfRings(grown);
}

/** The region's boundary edges, each with its inward normal. */
export function boundaryEdges(region: Region): BoundaryEdge[] {
  const edges: BoundaryEdge[] = [];
  const add = (ring: Ring) => {
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < TOL) continue;
      edges.push({
        a,
        b,
        nx: -(b.y - a.y) / length,
        ny: (b.x - a.x) / length,
        length,
      });
    }
  };
  add(region.outer);
  region.holes.forEach(add);
  return edges;
}

/** Clip a convex polygon to the side of the line where `side(p) <= 0`. */
export function clipConvex(poly: Ring, side: (p: Pt) => number): Ring {
  const out: Ring = [];
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[(i + 1) % poly.length];
    const da = side(a);
    const db = side(b);
    if (da <= 0) out.push(a);
    if (da <= 0 !== db <= 0) {
      const t = da / (da - db);
      out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
    }
  }
  return out;
}

/**
 * Split a region into convex pieces by a vertical sweep: every piece is bounded
 * left and right by a vertical line through a vertex and above and below by one
 * polygon edge, so it is a trapezoid and always convex. A courtyard falls out
 * as a gap between pieces, which ear clipping cannot do without a seam.
 *
 * The pieces tile the material exactly, so their areas add up to the region's.
 */
export function decomposeRegion(region: Region): Ring[] {
  const rings = [region.outer, ...region.holes];
  const edges: { a: Pt; b: Pt }[] = [];
  for (const ring of rings)
    for (let i = 0; i < ring.length; i += 1)
      edges.push({ a: ring[i], b: ring[(i + 1) % ring.length] });

  const xs = [
    ...new Set(rings.flat().map((p) => Math.round(p.x * 1e6) / 1e6)),
  ].sort((a, b) => a - b);
  const pieces: Ring[] = [];
  for (let i = 0; i < xs.length - 1; i += 1) {
    const x0 = xs[i];
    const x1 = xs[i + 1];
    if (x1 - x0 < 1e-6) continue;
    const mid = (x0 + x1) / 2;
    // Every edge that spans this slab, with its height at the slab's middle.
    const spanning: { a: Pt; b: Pt; y: number }[] = [];
    for (const edge of edges) {
      const { a, b } = edge;
      if ((a.x <= mid && b.x > mid) || (b.x <= mid && a.x > mid)) {
        const t = (mid - a.x) / (b.x - a.x);
        spanning.push({ a, b, y: a.y + (b.y - a.y) * t });
      }
    }
    spanning.sort((p1, p2) => p1.y - p2.y);
    for (let k = 0; k + 1 < spanning.length; k += 2) {
      const top = spanning[k];
      const bottom = spanning[k + 1];
      const at = (edge: { a: Pt; b: Pt }, x: number) => {
        if (Math.abs(edge.b.x - edge.a.x) < 1e-12) return edge.a.y;
        const t = (x - edge.a.x) / (edge.b.x - edge.a.x);
        return edge.a.y + (edge.b.y - edge.a.y) * t;
      };
      const piece: Ring = [
        { x: x0, y: at(top, x0) },
        { x: x1, y: at(top, x1) },
        { x: x1, y: at(bottom, x1) },
        { x: x0, y: at(bottom, x0) },
      ];
      if (Math.abs(ringArea(piece)) > 1e-9) pieces.push(piece);
    }
  }
  return pieces;
}

/** The region as triangles, by splitting each convex piece in two. */
export function triangulateRegion(region: Region): Ring[] {
  return decomposeRegion(region).flatMap((piece) => {
    if (piece.length === 3) return [piece];
    if (piece.length === 4)
      return [
        [piece[0], piece[1], piece[2]],
        [piece[0], piece[2], piece[3]],
      ];
    const fan: Ring[] = [];
    for (let i = 1; i + 1 < piece.length; i += 1)
      fan.push([piece[0], piece[i], piece[i + 1]]);
    return fan;
  });
}

/** The region's area centroid, used as an interior sample. */
export function regionCentroid(region: Region): Pt | null {
  const ring = region.outer;
  let twiceArea = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const cross = a.x * b.y - b.x * a.y;
    twiceArea += cross;
    cx += (a.x + b.x) * cross;
    cy += (a.y + b.y) * cross;
  }
  if (Math.abs(twiceArea) < 1e-12) return null;
  return { x: cx / (3 * twiceArea), y: cy / (3 * twiceArea) };
}
