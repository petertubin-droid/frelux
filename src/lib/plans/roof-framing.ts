/**
 * The roof's timber, member by member.
 *
 * Every member is placed on the generated roof and measured where it lies, so
 * a hip end gets its short jack rafters and shrinking trusses, an L or U plan
 * gets the spans its own walls give, and a courtyard interrupts the ties that
 * cross it. Nothing here is an area divided by a spacing.
 *
 * - Common rafters run straight up each face, square to its eave, at the
 *   rafter spacing along that eave; each is cut where the face ends (at a hip,
 *   a valley or the ridge) and measured along the slope.
 * - Purlins run level across each face at the purlin spacing up the slope,
 *   from the eave to just under the top; each is cut where the face ends.
 * - Trusses stand at the truss spacing along the longest eave, square to it.
 *   Each truss is a tie beam spanning wall to wall at plate level, a king post
 *   from the tie to the roof's highest point above it, and a strut each side
 *   from the foot of the king post to the middle of the rafter on that side.
 * - Hip and valley rafters are the hip and valley creases themselves.
 *
 * It is a geometric take-off, not a structural design: member sizes, the
 * truss pattern a designer would choose and the joints are a separate check.
 */

import type { Pt, Region, Ring } from "./polygon-kernel";
import type { ParametricRoof, RoofPiece } from "./roof-parametric";

export interface RoofFraming {
  /** Common rafters: count and total length along the slope, m. */
  rafterCount: number;
  rafterLengthM: number;
  /** Purlins: number of level runs and total length, m. */
  purlinRuns: number;
  purlinLengthM: number;
  /** Trusses and their members. */
  trussCount: number;
  tieLengthM: number;
  kingPostCount: number;
  kingPostLengthM: number;
  strutCount: number;
  strutLengthM: number;
  /** Hip and valley rafters: the creases, m. */
  hipRafterLengthM: number;
  valleyRafterLengthM: number;
  /**
   * The longest single member of each kind, for sizing: the longest common
   * rafter along the slope, the widest tie and the rise of the truss it
   * belongs to, the tallest king post and the longest strut, m.
   */
  maxRafterLengthM: number;
  maxTieLengthM: number;
  riseAtMaxTieM: number;
  maxKingPostLengthM: number;
  maxStrutLengthM: number;
}

export interface FramingSpacings {
  rafterSpacingMm: number;
  purlinSpacingMm: number;
  trussSpacingMm: number;
}

const EPS = 1e-9;
/** End trusses and end rafters sit this far in from the wall or face end. */
const END_INSET_M = 0.05;

const dot = (a: Pt, b: Pt) => a.x * b.x + a.y * b.y;

/** Where the line {p : p·v = t} crosses a set of rings, as sorted s = p·u. */
function crossings(rings: Ring[], u: Pt, v: Pt, t: number): number[] {
  const out: number[] = [];
  for (const ring of rings) {
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i];
      const b = ring[(i + 1) % ring.length];
      const ta = dot(a, v) - t;
      const tb = dot(b, v) - t;
      // Half-open rule, so a vertex on the line is counted once.
      if (ta < 0 === tb < 0) continue;
      const k = ta / (ta - tb);
      out.push(dot(a, u) + k * (dot(b, u) - dot(a, u)));
    }
  }
  return out.sort((p, q) => p - q);
}

/** The intervals of the line inside a region with holes. */
function chords(region: Region, u: Pt, v: Pt, t: number): [number, number][] {
  const xs = crossings([region.outer, ...region.holes], u, v, t);
  const out: [number, number][] = [];
  for (let i = 0; i + 1 < xs.length; i += 2) {
    if (xs[i + 1] - xs[i] > 1e-6) out.push([xs[i], xs[i + 1]]);
  }
  return out;
}

/** The plane z = a·x + b·y + c through a flat piece. */
function planeOf(piece: RoofPiece): { a: number; b: number; c: number } {
  const r = piece.ring;
  const h = piece.heights;
  for (let i = 1; i + 1 < r.length; i++) {
    const x1 = r[i].x - r[0].x;
    const y1 = r[i].y - r[0].y;
    const x2 = r[i + 1].x - r[0].x;
    const y2 = r[i + 1].y - r[0].y;
    const det = x1 * y2 - x2 * y1;
    if (Math.abs(det) < 1e-12) continue;
    const z1 = h[i] - h[0];
    const z2 = h[i + 1] - h[0];
    const a = (z1 * y2 - z2 * y1) / det;
    const b = (x1 * z2 - x2 * z1) / det;
    return { a, b, c: h[0] - a * r[0].x - b * r[0].y };
  }
  return { a: 0, b: 0, c: h[0] ?? 0 };
}

interface ProfileSpan {
  s0: number;
  s1: number;
  z0: number;
  z1: number;
}

/** The roof's surface along a plan line, as flat spans sorted by s. */
function profile(
  pieces: { piece: RoofPiece; plane: ReturnType<typeof planeOf> }[],
  u: Pt,
  v: Pt,
  t: number,
): ProfileSpan[] {
  const spans: ProfileSpan[] = [];
  for (const { piece, plane } of pieces) {
    const xs = crossings([piece.ring], u, v, t);
    if (xs.length < 2) continue;
    const s0 = xs[0];
    const s1 = xs[xs.length - 1];
    if (s1 - s0 < 1e-9) continue;
    const z = (s: number) => {
      const x = u.x * s + v.x * t;
      const y = u.y * s + v.y * t;
      return plane.a * x + plane.b * y + plane.c;
    };
    spans.push({ s0, s1, z0: z(s0), z1: z(s1) });
  }
  return spans.sort((p, q) => p.s0 - q.s0);
}

function heightAt(spans: ProfileSpan[], s: number): number | null {
  for (const sp of spans) {
    if (s >= sp.s0 - 1e-7 && s <= sp.s1 + 1e-7) {
      const k = sp.s1 - sp.s0 < EPS ? 0 : (s - sp.s0) / (sp.s1 - sp.s0);
      return sp.z0 + k * (sp.z1 - sp.z0);
    }
  }
  return null;
}

/** Positions from lo to hi at no more than `spacing` apart, ends inset. */
function stations(lo: number, hi: number, spacing: number): number[] {
  const length = hi - lo;
  if (length <= 2 * END_INSET_M) return length > 1e-6 ? [(lo + hi) / 2] : [];
  const a = lo + END_INSET_M;
  const b = hi - END_INSET_M;
  const n = Math.max(1, Math.ceil((b - a) / spacing - 1e-9));
  return Array.from({ length: n + 1 }, (_, k) => a + ((b - a) * k) / n);
}

const unit = (x: number, y: number): Pt => {
  const l = Math.hypot(x, y) || 1;
  return { x: x / l, y: y / l };
};

export function roofFramingOf(
  roof: ParametricRoof,
  spacing: FramingSpacings,
): RoofFraming {
  const out: RoofFraming = {
    rafterCount: 0,
    rafterLengthM: 0,
    purlinRuns: 0,
    purlinLengthM: 0,
    trussCount: 0,
    tieLengthM: 0,
    kingPostCount: 0,
    kingPostLengthM: 0,
    strutCount: 0,
    strutLengthM: 0,
    hipRafterLengthM: 0,
    valleyRafterLengthM: 0,
    maxRafterLengthM: 0,
    maxTieLengthM: 0,
    riseAtMaxTieM: 0,
    maxKingPostLengthM: 0,
    maxStrutLengthM: 0,
  };
  if (!roof.ok || roof.faces.length === 0 || roof.settings.pitchDeg <= 0)
    return out;
  const pitch = (roof.settings.pitchDeg * Math.PI) / 180;
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  // ---- common rafters and purlins, face by face -------------------------
  const rs = spacing.rafterSpacingMm / 1000;
  const ps = spacing.purlinSpacingMm / 1000;
  for (const face of roof.faces) {
    const eave = roof.eaves[face.edge];
    if (!eave) continue;
    const along = unit(eave.b.x - eave.a.x, eave.b.y - eave.a.y);
    const up = { x: -eave.outX, y: -eave.outY };
    const planes = face.pieces.map((piece) => ({
      piece,
      plane: planeOf(piece),
    }));
    // Rafters: lines up the slope (direction `up`) at stations along the eave.
    let lo = Infinity;
    let hi = -Infinity;
    for (const { piece } of planes)
      for (const p of piece.ring) {
        const t = dot(p, along);
        if (t < lo) lo = t;
        if (t > hi) hi = t;
      }
    for (const t of stations(lo, hi, rs)) {
      let plan = 0;
      for (const { piece } of planes) {
        const xs = crossings([piece.ring], up, along, t);
        if (xs.length >= 2) plan += xs[xs.length - 1] - xs[0];
      }
      if (plan > 1e-3) {
        out.rafterCount += 1;
        out.rafterLengthM += plan / cosP;
        out.maxRafterLengthM = Math.max(out.maxRafterLengthM, plan / cosP);
      }
    }
    // Purlins: level lines at heights k·spacing·sin(pitch) up the slope.
    const step = ps * sinP;
    const top = face.riseM;
    const heights: number[] = [];
    for (let h = 0; h < top - 1e-6; h += step) heights.push(Math.max(h, 1e-6));
    if (top - (heights[heights.length - 1] ?? 0) > step / 4)
      heights.push(top - 1e-6);
    for (const h of heights) {
      let length = 0;
      for (const { piece } of planes) {
        const pts: Pt[] = [];
        const r = piece.ring;
        for (let i = 0; i < r.length; i++) {
          const za = piece.heights[i] - h;
          const zb = piece.heights[(i + 1) % r.length] - h;
          if (za < 0 === zb < 0) continue;
          const k = za / (za - zb);
          const b = r[(i + 1) % r.length];
          pts.push({
            x: r[i].x + k * (b.x - r[i].x),
            y: r[i].y + k * (b.y - r[i].y),
          });
        }
        if (pts.length >= 2) {
          let best = 0;
          for (let i = 0; i < pts.length; i++)
            for (let j = i + 1; j < pts.length; j++)
              best = Math.max(
                best,
                Math.hypot(pts[i].x - pts[j].x, pts[i].y - pts[j].y),
              );
          length += best;
        }
      }
      if (length > 1e-3) {
        out.purlinRuns += 1;
        out.purlinLengthM += length;
      }
    }
  }

  // ---- trusses square to the longest eave -------------------------------
  const walls = roof.wallOutline;
  const eaveEdges = roof.eaves.filter((e) => e.kind === "eave");
  const longest = (eaveEdges.length ? eaveEdges : roof.eaves).reduce<
    (typeof roof.eaves)[number] | null
  >((best, e) => (!best || e.lengthM > best.lengthM ? e : best), null);
  if (walls && roof.outline && longest) {
    const v = unit(longest.b.x - longest.a.x, longest.b.y - longest.a.y);
    const u = { x: -v.y, y: v.x };
    const all = roof.faces.flatMap((face) =>
      face.pieces.map((piece) => ({ piece, plane: planeOf(piece) })),
    );
    const ts = walls.outer.map((p) => dot(p, v));
    const ts0 = Math.min(...ts);
    const ts1 = Math.max(...ts);
    for (const t of stations(ts0, ts1, spacing.trussSpacingMm / 1000)) {
      const spans = profile(all, u, v, t);
      if (spans.length === 0) continue;
      for (const [w0, w1] of chords(walls, u, v, t)) {
        const z0 = heightAt(spans, w0);
        const z1 = heightAt(spans, w1);
        if (z0 === null || z1 === null) continue;
        const tie = Math.min(z0, z1);
        // The highest point of the roof above this tie. Where the top is
        // level (a truss under a hip end, or a flat-topped piece), the king
        // post stands at the middle of the level stretch.
        const points: [number, number][] = [
          [w0, z0],
          [w1, z1],
        ];
        for (const sp of spans)
          for (const [s, z] of [
            [sp.s0, sp.z0],
            [sp.s1, sp.z1],
          ] as const)
            if (s >= w0 - 1e-7 && s <= w1 + 1e-7) points.push([s, z]);
        const peakZ = Math.max(...points.map(([, z]) => z));
        const level = points
          .filter(([, z]) => z > peakZ - 1e-6)
          .map(([s]) => s);
        const peakS = (Math.min(...level) + Math.max(...level)) / 2;
        out.trussCount += 1;
        out.tieLengthM += w1 - w0;
        const post = peakZ - tie;
        // The widest tie, and the tallest truss of that width: at a hip end
        // the trusses shrink to nothing over a full-width tie, and their
        // jack rafters bear on the hips, so the full truss governs.
        const width = w1 - w0;
        if (width > out.maxTieLengthM + 1e-3) {
          out.maxTieLengthM = width;
          out.riseAtMaxTieM = Math.max(0, post);
        } else if (width > out.maxTieLengthM - 1e-3) {
          out.maxTieLengthM = Math.max(out.maxTieLengthM, width);
          out.riseAtMaxTieM = Math.max(out.riseAtMaxTieM, post);
        }
        if (post > 1e-3) {
          out.kingPostCount += 1;
          out.kingPostLengthM += post;
          out.maxKingPostLengthM = Math.max(out.maxKingPostLengthM, post);
        }
        for (const end of [w0, w1]) {
          if (Math.abs(peakS - end) < 0.3) continue;
          const mid = (end + peakS) / 2;
          const zm = heightAt(spans, mid);
          if (zm === null) continue;
          out.strutCount += 1;
          const strut = Math.hypot(mid - peakS, zm - tie);
          out.strutLengthM += strut;
          out.maxStrutLengthM = Math.max(out.maxStrutLengthM, strut);
        }
      }
    }
  }

  for (const crease of roof.creases) {
    if (crease.kind === "hip") out.hipRafterLengthM += crease.lengthM;
    if (crease.kind === "valley") out.valleyRafterLengthM += crease.lengthM;
  }
  return out;
}
