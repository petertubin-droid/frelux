/**
 * The straight skeleton of a plan outline, the geometry a hipped roof is.
 *
 * Every edge of the outline moves into the material at its own speed (its
 * weight), the way a roof face rises from its eave at the pitch. Where two
 * moving edges meet, a corner of the wavefront travels along their bisector and
 * traces a crease: a hip over a convex corner, a valley out of an internal one,
 * and a level ridge where two parallel eaves meet in the middle. The wavefront
 * changes shape at two kinds of event, both found exactly rather than sampled:
 *
 * - an edge event, when an edge shrinks to nothing and its two neighbours meet;
 * - a split event, when an internal corner runs into an edge across the plan and
 *   cuts the wavefront in two (or, round a courtyard, joins two into one).
 *
 * The roof height at a point is the time the wavefront took to reach it, times
 * the tangent of the pitch. A weight of zero holds an edge still, which is a
 * gable: the faces either side rise against it and it stands as a vertical end.
 *
 * Every face is the region one edge swept, so the faces tile the outline exactly
 * and meet with no step between them. That is checked before anything is
 * returned: a skeleton whose faces do not add up to the outline is reported as
 * a failure, never handed on as a roof.
 */

import { ringArea, type Pt, type Region, type Ring } from "./polygon-kernel";

export interface SkeletonEdge {
  a: Pt;
  b: Pt;
  /** Unit normal into the material. */
  nx: number;
  ny: number;
  /** Speed the edge moves inward; 0 holds it still (a gable end). */
  weight: number;
}

export interface SkeletonArc {
  /** Start and end in plan, with the wavefront time at each. */
  a: Pt;
  ta: number;
  b: Pt;
  tb: number;
  /** The two outline edges whose faces this arc divides. */
  left: number;
  right: number;
  /** The corner that traced it turned away from the material: a valley. */
  reflex: boolean;
  /** Traced between two parts of one straight eave: the faces are one plane. */
  flat: boolean;
}

export interface SkeletonFace {
  /** The outline edge this face rises from. */
  edge: number;
  /** The face in plan, a simple polygon, with the wavefront time at each corner. */
  ring: Ring;
  times: number[];
}

export interface StraightSkeleton {
  ok: boolean;
  error?: string;
  edges: SkeletonEdge[];
  arcs: SkeletonArc[];
  /** One face per moving edge; an edge with weight 0 has none. */
  faces: SkeletonFace[];
}

const EPS = 1e-9;
const POS_EPS = 1e-7;

interface Vertex {
  id: number;
  prevEdge: number;
  nextEdge: number;
  /** Where the vertex was born and when. */
  ox: number;
  oy: number;
  t0: number;
  vx: number;
  vy: number;
  /** The two incident edges are anti-parallel: a zero-width sliver closing. */
  degenerate: boolean;
  /** The two incident edges run on in one straight line. */
  flat: boolean;
  reflex: boolean;
  prev: number;
  next: number;
  alive: boolean;
  /** The other corner born in the same vertex event, which it leaves behind. */
  partner: number;
}

const cross = (ax: number, ay: number, bx: number, by: number) =>
  ax * by - ay * bx;

/**
 * The rings the wavefront starts from: corners snapped to a micrometre so that
 * walls drawn to the same line are on the same line, and corners that do not
 * turn (a point partway along a straight wall) dropped, since a corner with
 * no turn has no crease and would only add noise to the events.
 */
export function ringsOf(region: Region): Ring[] {
  return [region.outer, ...region.holes].map((ring) => {
    let points = ring.map((p) => ({
      x: Math.round(p.x * 1e6) / 1e6,
      y: Math.round(p.y * 1e6) / 1e6,
    }));
    let changed = true;
    while (changed && points.length > 3) {
      changed = false;
      for (let i = 0; i < points.length; i += 1) {
        const a = points[(i - 1 + points.length) % points.length];
        const b = points[i];
        const c = points[(i + 1) % points.length];
        const ab = Math.hypot(b.x - a.x, b.y - a.y);
        const bc = Math.hypot(c.x - b.x, c.y - b.y);
        const turn =
          ab < POS_EPS || bc < POS_EPS
            ? 0
            : cross(b.x - a.x, b.y - a.y, c.x - b.x, c.y - b.y) / (ab * bc);
        const forward =
          (b.x - a.x) * (c.x - b.x) + (b.y - a.y) * (c.y - b.y) >= 0;
        if (ab < POS_EPS || (Math.abs(turn) < 1e-9 && forward)) {
          points = points.filter((_, index) => index !== i);
          changed = true;
          break;
        }
      }
    }
    return points;
  });
}

/** Build the edges of a region: the outer ring and every hole, material on the left. */
export function skeletonEdgesOf(
  region: Region,
  weights?: number[],
): SkeletonEdge[] {
  const edges: SkeletonEdge[] = [];
  for (const ring of ringsOf(region)) {
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const length = Math.hypot(b.x - a.x, b.y - a.y);
      if (length < POS_EPS) continue;
      edges.push({
        a,
        b,
        nx: -(b.y - a.y) / length,
        ny: (b.x - a.x) / length,
        weight: weights?.[edges.length] ?? 1,
      });
    }
  }
  return edges;
}

/**
 * The straight skeleton of `region`. `weights[i]` is the speed of edge `i` in
 * the order `skeletonEdgesOf` lists them (outer ring first, then each hole).
 */
export function straightSkeleton(
  region: Region,
  weights?: number[],
): StraightSkeleton {
  const edges = skeletonEdgesOf(region, weights);
  const fail = (error: string): StraightSkeleton => ({
    ok: false,
    error,
    edges,
    arcs: [],
    faces: [],
  });
  if (edges.length < 3) return fail("The outline needs at least three edges.");

  const offsetC = edges.map((edge) => edge.nx * edge.a.x + edge.ny * edge.a.y);
  const vertices: Vertex[] = [];
  const arcs: SkeletonArc[] = [];

  const velocityOf = (prevEdge: number, nextEdge: number) => {
    const p = edges[prevEdge];
    const n = edges[nextEdge];
    const det = cross(p.nx, p.ny, n.nx, n.ny);
    const dPrev = { x: p.b.x - p.a.x, y: p.b.y - p.a.y };
    const dNext = { x: n.b.x - n.a.x, y: n.b.y - n.a.y };
    const reflex = cross(dPrev.x, dPrev.y, dNext.x, dNext.y) < -EPS;
    if (Math.abs(det) < 1e-7) {
      const same = p.nx * n.nx + p.ny * n.ny > 0;
      if (same) {
        const w = (p.weight + n.weight) / 2;
        return {
          vx: p.nx * w,
          vy: p.ny * w,
          degenerate: false,
          reflex: false,
          flat: true,
        };
      }
      return { vx: 0, vy: 0, degenerate: true, reflex: false, flat: false };
    }
    // Solve [p.n; n.n] v = [p.w; n.w].
    const vx = (p.weight * n.ny - n.weight * p.ny) / det;
    const vy = (p.nx * n.weight - n.nx * p.weight) / det;
    return { vx, vy, degenerate: false, reflex, flat: false };
  };

  const addVertex = (
    x: number,
    y: number,
    t0: number,
    prevEdge: number,
    nextEdge: number,
  ): Vertex => {
    const velocity = velocityOf(prevEdge, nextEdge);
    const vertex: Vertex = {
      id: vertices.length,
      prevEdge,
      nextEdge,
      ox: x,
      oy: y,
      t0,
      ...velocity,
      prev: -1,
      next: -1,
      alive: true,
      partner: -1,
    };
    vertices.push(vertex);
    return vertex;
  };

  // The rings of the wavefront at time zero.
  let edgeIndex = 0;
  for (const ring of ringsOf(region)) {
    const ringEdges: number[] = [];
    for (let i = 0; i < ring.length; i += 1) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      if (Math.hypot(b.x - a.x, b.y - a.y) < POS_EPS) continue;
      ringEdges.push(edgeIndex);
      edgeIndex += 1;
    }
    if (ringEdges.length < 3)
      return fail("A ring of the outline has fewer than three edges.");
    const made: Vertex[] = ringEdges.map((edge, i) => {
      const prev = ringEdges[(i - 1 + ringEdges.length) % ringEdges.length];
      return addVertex(edges[edge].a.x, edges[edge].a.y, 0, prev, edge);
    });
    made.forEach((vertex, i) => {
      vertex.prev = made[(i - 1 + made.length) % made.length].id;
      vertex.next = made[(i + 1) % made.length].id;
    });
  }
  if (
    vertices.some(
      (vertex) => !Number.isFinite(vertex.vx) || !Number.isFinite(vertex.vy),
    )
  )
    return fail("The outline has a corner the roof cannot turn.");

  /**
   * Where two moving edges cross at time t, solved from the lines themselves
   * rather than carried along a trajectory, so that error does not build up
   * from event to event. Edges that are nearly parallel cross badly, and then
   * the carried point stands.
   */
  const exact = (
    prevEdge: number,
    nextEdge: number,
    t: number,
    fallback: Pt,
  ): Pt => {
    const p = edges[prevEdge];
    const n = edges[nextEdge];
    const det = cross(p.nx, p.ny, n.nx, n.ny);
    if (Math.abs(det) < 1e-3) return fallback;
    const cp = offsetC[prevEdge] + p.weight * t;
    const cn = offsetC[nextEdge] + n.weight * t;
    const point = {
      x: (cp * n.ny - cn * p.ny) / det,
      y: (p.nx * cn - n.nx * cp) / det,
    };
    return Math.hypot(point.x - fallback.x, point.y - fallback.y) < 1e-2
      ? point
      : fallback;
  };

  const at = (vertex: Vertex, t: number): Pt => ({
    x: vertex.ox + vertex.vx * (t - vertex.t0),
    y: vertex.oy + vertex.vy * (t - vertex.t0),
  });

  const arc = (vertex: Vertex, end: Pt, t: number) => {
    const start = { x: vertex.ox, y: vertex.oy };
    if (Math.hypot(end.x - start.x, end.y - start.y) < POS_EPS) return;
    arcs.push({
      a: start,
      ta: vertex.t0,
      b: end,
      tb: t,
      left: vertex.prevEdge,
      right: vertex.nextEdge,
      reflex: vertex.reflex,
      flat: vertex.flat,
    });
  };

  const kill = (vertex: Vertex, t: number, point?: Pt) => {
    if (!vertex.alive) return;
    arc(vertex, point ?? at(vertex, t), t);
    vertex.alive = false;
  };

  const ringOf = (start: Vertex): Vertex[] => {
    const out: Vertex[] = [];
    let current = start;
    let guard = 0;
    do {
      out.push(current);
      current = vertices[current.next];
      guard += 1;
    } while (current.id !== start.id && guard <= vertices.length + 1);
    return out;
  };

  let now = 0;
  const maxSteps = 40 * edges.length * edges.length + 200;

  for (let step = 0; step < maxSteps; step += 1) {
    // A corner between two eaves that have met head on is the tip of a sliver
    // of no width: the sliver closes along a level ridge to the nearer of its
    // neighbours, which then carries on along the far eave.
    let changed = true;
    while (changed) {
      changed = false;
      for (const tip of vertices) {
        if (!tip.alive || !tip.degenerate) continue;
        const before = vertices[tip.prev];
        const after = vertices[tip.next];
        if (before.id === after.id || before.id === tip.id) break;
        const here = at(tip, now);
        const pb = at(before, now);
        const pa = at(after, now);
        const toBefore = Math.hypot(pb.x - here.x, pb.y - here.y);
        const toAfter = Math.hypot(pa.x - here.x, pa.y - here.y);
        changed = true;
        if (Math.abs(toBefore - toAfter) < POS_EPS) {
          const left = vertices[before.prev];
          const right = vertices[after.next];
          kill(tip, now, pb);
          kill(before, now, pb);
          kill(after, now, pa);
          // Three corners all at one point: the ring has closed.
          if (left.id === after.id) break;
          const merged = addVertex(
            pb.x,
            pb.y,
            now,
            before.prevEdge,
            after.nextEdge,
          );
          merged.prev = left.id;
          merged.next = right.id;
          left.next = merged.id;
          right.prev = merged.id;
        } else if (toBefore < toAfter) {
          kill(tip, now, pb);
          kill(before, now, pb);
          const merged = addVertex(
            pb.x,
            pb.y,
            now,
            before.prevEdge,
            tip.nextEdge,
          );
          const left = vertices[before.prev];
          merged.prev = left.id;
          merged.next = after.id;
          left.next = merged.id;
          after.prev = merged.id;
        } else {
          kill(tip, now, pa);
          kill(after, now, pa);
          const merged = addVertex(
            pa.x,
            pa.y,
            now,
            tip.prevEdge,
            after.nextEdge,
          );
          const right = vertices[after.next];
          merged.prev = before.id;
          merged.next = right.id;
          before.next = merged.id;
          right.prev = merged.id;
        }
        break;
      }
    }

    // Close any ring that has shrunk to a line or a point.
    for (const vertex of vertices) {
      if (!vertex.alive) continue;
      const ring = ringOf(vertex);
      if (ring.length <= 2) {
        const [first, second] = ring;
        if (second) {
          const p = at(first, now);
          const q = at(second, now);
          kill(first, now, p);
          kill(second, now, q);
          // The last piece of a ridge, between the two that are left.
          if (Math.hypot(p.x - q.x, p.y - q.y) > POS_EPS) {
            arcs.push({
              a: p,
              ta: now,
              b: q,
              tb: now,
              left: first.nextEdge,
              right: first.prevEdge,
              reflex: false,
              flat: false,
            });
          }
        } else {
          kill(first, now);
        }
      }
    }
    const alive = vertices.filter((vertex) => vertex.alive);
    if (alive.length === 0) break;

    // ---- the next event ------------------------------------------------
    let best:
      | { kind: "edge"; t: number; a: Vertex; b: Vertex }
      | { kind: "split"; t: number; v: Vertex; x: Vertex; y: Vertex; p: Pt }
      | null = null;

    for (const a of alive) {
      const b = vertices[a.next];
      const edge = edges[a.nextEdge];
      const dx = edge.b.x - edge.a.x;
      const dy = edge.b.y - edge.a.y;
      const length = Math.hypot(dx, dy);
      const ux = dx / length;
      const uy = dy / length;
      const pa = at(a, now);
      const pb = at(b, now);
      const current = (pb.x - pa.x) * ux + (pb.y - pa.y) * uy;
      const rate = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
      let t: number | null = null;
      if (current <= POS_EPS) t = now;
      else if (rate < -EPS) t = now - current / rate;
      if (t !== null && (best === null || t < best.t - EPS))
        best = { kind: "edge", t, a, b };
    }

    for (const v of alive) {
      if (!v.reflex) continue;
      const pv = at(v, now);
      for (const x of alive) {
        const y = vertices[x.next];
        if (x.id === v.id || y.id === v.id) continue;
        // Two corners just born together at one point move apart: the edge
        // of one ends at the other, which is not a collision.
        if (
          v.partner >= 0 &&
          v.t0 >= now - EPS &&
          (x.id === v.partner || y.id === v.partner)
        )
          continue;
        const edge = edges[x.nextEdge];
        const denominator = edge.nx * v.vx + edge.ny * v.vy - edge.weight;
        if (Math.abs(denominator) < EPS) continue;
        // Distance from v to the edge's moving line, now.
        const gap =
          edge.nx * pv.x +
          edge.ny * pv.y -
          (offsetC[x.nextEdge] + edge.weight * now);
        const t = now - gap / denominator;
        if (!(t > now - EPS)) continue;
        if (best !== null && t > best.t + EPS) continue;
        // Only a gap ahead of the corner closes: one behind it is opening.
        if (gap < -POS_EPS) continue;
        const p = at(v, t);
        const px = at(x, t);
        const py = at(y, t);
        const sx = py.x - px.x;
        const sy = py.y - px.y;
        const span = sx * sx + sy * sy;
        if (span < POS_EPS * POS_EPS) continue;
        const s = ((p.x - px.x) * sx + (p.y - px.y) * sy) / span;
        if (s < -1e-7 || s > 1 + 1e-7) continue;
        if (best === null || t < best.t - EPS)
          best = { kind: "split", t, v, x, y, p };
      }
    }

    if (best === null)
      return fail("The roof wavefront stalled before the outline closed.");
    now = Math.max(now, best.t);

    if (best.kind === "edge") {
      const { a, b } = best;
      const p = at(a, now);
      const q = at(b, now);
      const point = exact(a.prevEdge, b.nextEdge, now, {
        x: (p.x + q.x) / 2,
        y: (p.y + q.y) / 2,
      });
      const before = vertices[a.prev];
      const after = vertices[b.next];
      if (before.id === b.id) {
        // Two left, meeting each other.
        kill(a, now, point);
        kill(b, now, point);
        continue;
      }
      const third = at(before, now);
      if (
        after.id === before.id &&
        Math.hypot(third.x - point.x, third.y - point.y) < 1e-4
      ) {
        // A triangle closing to a point.
        kill(a, now, point);
        kill(b, now, point);
        kill(before, now, point);
        continue;
      }
      kill(a, now, point);
      kill(b, now, point);
      const merged = addVertex(point.x, point.y, now, a.prevEdge, b.nextEdge);
      merged.prev = before.id;
      merged.next = after.id;
      before.next = merged.id;
      after.prev = merged.id;
    } else {
      const { v, x, y } = best;
      const p = exact(v.prevEdge, v.nextEdge, now, best.p);
      const before = vertices[v.prev];
      const after = vertices[v.next];
      // The corner reached the end of the edge, where another corner is
      // arriving at the same moment: a vertex event. The two corners swap
      // partners rather than cutting an edge of no length.
      const px = at(x, now);
      const py = at(y, now);
      const other =
        Math.hypot(px.x - p.x, px.y - p.y) < 1e-4
          ? x
          : Math.hypot(py.x - p.x, py.y - p.y) < 1e-4
            ? y
            : null;
      if (other && other.id !== before.id && other.id !== after.id) {
        const otherBefore = vertices[other.prev];
        const otherAfter = vertices[other.next];
        kill(v, now, p);
        kill(other, now, p);
        const first = addVertex(p.x, p.y, now, v.prevEdge, other.nextEdge);
        const second = addVertex(p.x, p.y, now, other.prevEdge, v.nextEdge);
        first.partner = second.id;
        second.partner = first.id;
        first.prev = before.id;
        before.next = first.id;
        first.next = otherAfter.id;
        otherAfter.prev = first.id;
        second.prev = otherBefore.id;
        otherBefore.next = second.id;
        second.next = after.id;
        after.prev = second.id;
        continue;
      }
      kill(v, now, p);
      const first = addVertex(p.x, p.y, now, v.prevEdge, x.nextEdge);
      const second = addVertex(p.x, p.y, now, x.nextEdge, v.nextEdge);
      first.prev = before.id;
      before.next = first.id;
      first.next = y.id;
      y.prev = first.id;
      second.prev = x.id;
      x.next = second.id;
      second.next = after.id;
      after.prev = second.id;
    }
    if (vertices.length > 50 * edges.length + 500)
      return fail("The roof wavefront did not settle.");
  }
  if (vertices.some((vertex) => vertex.alive))
    return fail("The roof wavefront did not close.");

  // Arcs meet end to end to a hundredth of a millimetre; where near-parallel
  // eaves close a sliver a little early, to a millimetre, which no roof feels.
  const faces = facesOf(edges, arcs, 1e-5) ?? facesOf(edges, arcs, 1e-3);
  if (!faces) return fail("The roof faces could not be closed.");

  // Every face is the area its edge swept: together they are the outline.
  const [outer, ...holes] = ringsOf(region);
  const outlineArea =
    Math.abs(ringArea(outer)) -
    holes.reduce((sum, hole) => sum + Math.abs(ringArea(hole)), 0);
  const faceArea = faces.reduce(
    (sum, face) => sum + Math.abs(ringArea(face.ring)),
    0,
  );
  if (Math.abs(faceArea - outlineArea) > 1e-4 * Math.max(1, outlineArea))
    return fail("The roof faces do not cover the outline exactly.");

  return { ok: true, edges, arcs, faces };
}

/**
 * Close each moving edge's face: the edge itself, then the arcs on its side
 * walked end to end back to where it started.
 */
function facesOf(
  edges: SkeletonEdge[],
  arcs: SkeletonArc[],
  match: number,
): SkeletonFace[] | null {
  const near = (p: Pt, q: Pt) => Math.hypot(p.x - q.x, p.y - q.y) < match;
  const faces: SkeletonFace[] = [];
  for (let index = 0; index < edges.length; index += 1) {
    const edge = edges[index];
    if (edge.weight <= 0) continue;
    // The arcs on this face's boundary. An edge held still (a gable) has no
    // face: the arcs that run along it are in its neighbours' lists already.
    const segments = arcs
      .filter((entry) => entry.left === index || entry.right === index)
      .map((entry) => ({
        a: entry.a,
        ta: entry.ta,
        b: entry.b,
        tb: entry.tb,
        used: false,
      }));
    const ring: Pt[] = [edge.a, edge.b];
    const times: number[] = [0, 0];
    let current = edge.b;
    let guard = 0;
    while (!near(current, edge.a)) {
      guard += 1;
      if (guard > segments.length + 2) return null;
      const candidates = segments.filter(
        (segment) =>
          !segment.used &&
          (near(segment.a, current) || near(segment.b, current)),
      );
      if (candidates.length === 0) return null;
      // Where the face touches itself at a point, leave by the segment that
      // turns most to the left: the face lies on the left of its boundary.
      const previous = ring[ring.length - 2];
      const back = { x: previous.x - current.x, y: previous.y - current.y };
      let chosen = candidates[0];
      let bestAngle = Infinity;
      for (const candidate of candidates) {
        const far = near(candidate.a, current) ? candidate.b : candidate.a;
        const out = { x: far.x - current.x, y: far.y - current.y };
        // Angle turned clockwise from the way back to the way out.
        let angle = Math.atan2(
          cross(out.x, out.y, back.x, back.y),
          out.x * back.x + out.y * back.y,
        );
        if (angle <= 1e-12) angle += 2 * Math.PI;
        if (angle < bestAngle) {
          bestAngle = angle;
          chosen = candidate;
        }
      }
      chosen.used = true;
      const forward = near(chosen.a, current);
      const next = forward ? chosen.b : chosen.a;
      const nextTime = forward ? chosen.tb : chosen.ta;
      if (near(next, edge.a)) break;
      ring.push(next);
      times.push(nextTime);
      current = next;
    }
    faces.push({ edge: index, ring, times });
  }
  return faces;
}
