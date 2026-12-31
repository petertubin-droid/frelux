/**
 * The roof as a builder finishes it (2026-12-31).
 *
 * The roof model is a set of bare surfaces: the tiled faces and the gable
 * infills. A real roof has more round its edges, and those edges are what
 * make a model read as a house rather than a folded sheet:
 *
 * - a fascia board along every eave, with a gutter hung on it;
 * - a boxed soffit under the overhang, from the fascia back to the wall;
 * - downpipes from the gutter to the ground at the outer corners;
 * - half-round capping tiles over the ridge and every hip;
 * - a barge board up each gable verge;
 * - a coping on the parapets of a flat roof.
 *
 * Everything is found from the roof's own triangles, so a hip, a gable, a
 * stepped L-shape and a lean-to porch are dressed alike, and a dressing can
 * never sit where the roof is not. These are visual pieces only: they are not
 * priced or added to the takeoff.
 */
import type { RoofModel } from "./roof-model";

export type V3 = [number, number, number];

export interface RoofEdge {
  start: V3;
  end: V3;
}

export interface EaveEdge extends RoofEdge {
  /** Unit vector in plan (x, z) pointing out of the roof, away from the house. */
  outward: [number, number];
}

export interface Downpipe {
  /** Where the pipe runs down, just off the wall. */
  x: number;
  z: number;
  /** The gutter outlet it leaves from, out at the eaves. */
  outletX: number;
  outletZ: number;
  /** Where it leaves the gutter, and where it stands on the ground. */
  topY: number;
  bottomY: number;
}

/** How far a downpipe stands off the wall face, metres. */
export const DOWNPIPE_CLEAR_M = 0.08;

export interface RoofDressing {
  eaves: EaveEdge[];
  /** Ridges and hips: the crests that take a capping tile. */
  crests: RoofEdge[];
  /** Gable verges, which take a barge board. */
  verges: RoofEdge[];
  /** Valleys, where two faces meet in a gutter of lead or steel. */
  valleys: RoofEdge[];
  /** Boxed soffit under the overhang, as flat [x, y, z] triangles. */
  soffits: number[];
  downpipes: Downpipe[];
  /** Copings along the top of flat-roof parapets. */
  copings: { x: number; y: number; z: number; w: number; h: number; d: number }[];
}

/** Fascia depth and gutter size, metres. */
export const FASCIA = { depthM: 0.2, thicknessM: 0.025 } as const;
export const GUTTER = { radiusM: 0.065 } as const;
export const DOWNPIPE = { radiusM: 0.04 } as const;
export const COPING = { overhangM: 0.04, heightM: 0.06 } as const;
/** At most this many downpipes, picked from the corners farthest apart. */
export const MAX_DOWNPIPES = 6;

const EPS = 0.004;
const k = (v: number) => Math.round(v * 200) / 200; // 5 mm buckets
const pointKey = (p: V3) => `${k(p[0])},${k(p[1])},${k(p[2])}`;
const edgeKey = (a: V3, b: V3) => {
  const ka = pointKey(a);
  const kb = pointKey(b);
  return ka < kb ? `${ka}|${kb}` : `${kb}|${ka}`;
};
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const r3 = (v: number) => Math.round(v * 1000) / 1000;

interface Tri {
  p: [V3, V3, V3];
  n: V3;
}

function trianglesOf(positions: number[]): Tri[] {
  const out: Tri[] = [];
  for (let i = 0; i + 8 < positions.length; i += 9) {
    const a: V3 = [positions[i], positions[i + 1], positions[i + 2]];
    const b: V3 = [positions[i + 3], positions[i + 4], positions[i + 5]];
    const c: V3 = [positions[i + 6], positions[i + 7], positions[i + 8]];
    let n = cross(sub(b, a), sub(c, a));
    if (Math.hypot(...n) < 1e-9) continue;
    n = norm(n);
    // Every roof face faces the sky.
    if (n[1] < 0) n = [-n[0], -n[1], -n[2]];
    out.push({ p: [a, b, c], n });
  }
  return out;
}

/** Where p falls along a–b (0 at a, 1 at b), and how far it is off the line. */
function along(p: V3, a: V3, b: V3): { t: number; off: number } {
  const ab = sub(b, a);
  const len2 = dot(ab, ab);
  if (len2 < 1e-9) return { t: 0, off: Infinity };
  const t = dot(sub(p, a), ab) / len2;
  const q: V3 = [a[0] + ab[0] * t, a[1] + ab[1] * t, a[2] + ab[2] * t];
  return { t, off: Math.hypot(...sub(p, q)) };
}

/** True when segment q0–q1 runs along a–b and shares a length of it. */
function collinearOverlap(a: V3, b: V3, q0: V3, q1: V3) {
  const s0 = along(q0, a, b);
  const s1 = along(q1, a, b);
  if (s0.off > 0.01 || s1.off > 0.01) return false;
  const lo = Math.max(0, Math.min(s0.t, s1.t));
  const hi = Math.min(1, Math.max(s0.t, s1.t));
  const len = Math.hypot(...sub(b, a));
  return (hi - lo) * len > 0.02;
}

export function roofDressing(
  model: Pick<RoofModel, "style" | "slopes" | "gables" | "boxes">,
  options: { overhangM: number; groundY: number },
): RoofDressing {
  const dressing: RoofDressing = {
    eaves: [],
    crests: [],
    verges: [],
    valleys: [],
    soffits: [],
    downpipes: [],
    copings: [],
  };

  // A flat roof: a coping on each parapet, a little wider than the wall.
  if (model.style === "flat") {
    for (const box of model.boxes) {
      if (box.h < 0.4) continue; // the deck, not a parapet
      dressing.copings.push({
        x: r3(box.x - COPING.overhangM),
        y: r3(box.y + box.h),
        z: r3(box.z - COPING.overhangM),
        w: r3(box.w + 2 * COPING.overhangM),
        h: COPING.heightM,
        d: r3(box.d + 2 * COPING.overhangM),
      });
    }
    return dressing;
  }

  const tris = trianglesOf(model.slopes);
  if (tris.length === 0) return dressing;

  // Gable edges, to tell a verge from a hip.
  const gableSegs: [V3, V3][] = [];
  for (const g of trianglesOf(model.gables)) {
    for (let e = 0; e < 3; e += 1) gableSegs.push([g.p[e], g.p[(e + 1) % 3]]);
  }

  type Side = { tri: number; third: V3 };
  const edges = new Map<string, { a: V3; b: V3; sides: Side[] }>();
  tris.forEach((tri, index) => {
    for (let e = 0; e < 3; e += 1) {
      const a = tri.p[e];
      const b = tri.p[(e + 1) % 3];
      const third = tri.p[(e + 2) % 3];
      const key = edgeKey(a, b);
      const entry = edges.get(key) ?? { a, b, sides: [] };
      entry.sides.push({ tri: index, third });
      edges.set(key, entry);
    }
  });

  /** Each eave corner: the outward normal and far end of each board on it. */
  const eavePoints = new Map<
    string,
    { p: V3; normals: [number, number][]; others: V3[] }
  >();
  const loose: { a: V3; b: V3; side: Side }[] = [];

  for (const { a, b, sides } of edges.values()) {
    const horizontal = Math.abs(a[1] - b[1]) < EPS;
    if (sides.length === 1) {
      const side = sides[0];
      const third = side.third;
      if (horizontal && third[1] > a[1] + EPS) {
        // The low edge of a face with nothing below it: an eave.
        const dir = sub(b, a);
        let out: [number, number] = [dir[2], -dir[0]];
        const l = Math.hypot(out[0], out[1]) || 1;
        out = [out[0] / l, out[1] / l];
        const toThird: [number, number] = [third[0] - a[0], third[2] - a[2]];
        if (out[0] * toThird[0] + out[1] * toThird[1] > 0)
          out = [-out[0], -out[1]];
        dressing.eaves.push({ start: a, end: b, outward: out });
        for (const [p, other] of [
          [a, b],
          [b, a],
        ] as const) {
          const pk = pointKey(p);
          const entry = eavePoints.get(pk) ?? { p, normals: [], others: [] };
          entry.normals.push(out);
          entry.others.push(other);
          eavePoints.set(pk, entry);
        }
      } else if (!horizontal) {
        loose.push({ a, b, side });
      }
      continue;
    }
    if (sides.length !== 2) continue;
    const n1 = tris[sides[0].tri].n;
    const n2 = tris[sides[1].tri].n;
    if (Math.abs(dot(n1, n2)) > 0.999) continue; // two triangles of one face
    const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const below = dot(n2, sub(sides[0].third, mid)) < 0;
    (below ? dressing.crests : dressing.valleys).push({ start: a, end: b });
  }

  // A sloping edge with one face on it is a verge when a gable stands under
  // it. Otherwise it is a hip or ridge the triangle fans met unevenly (one
  // long edge against two short ones), and takes a cap like any crest.
  for (const { a, b, side } of loose) {
    const isVerge = gableSegs.some(([g0, g1]) => collinearOverlap(a, b, g0, g1));
    if (isVerge) {
      dressing.verges.push({ start: a, end: b });
      continue;
    }
    const own = tris[side.tri].n;
    const neighbour = tris.find(
      (t) =>
        Math.abs(dot(t.n, own)) < 0.999 &&
        [0, 1, 2].some((e) => collinearOverlap(a, b, t.p[e], t.p[(e + 1) % 3])),
    );
    if (!neighbour) {
      dressing.verges.push({ start: a, end: b });
      continue;
    }
    // A crest when this face falls away below the neighbour's plane; a
    // valley when it rises above it.
    const mid: V3 = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2];
    const below = dot(neighbour.n, sub(side.third, mid)) < 0;
    (below ? dressing.crests : dressing.valleys).push({ start: a, end: b });
  }

  // The soffit: from each eave back under the overhang, mitred at corners so
  // neighbouring boards meet in one line.
  const ov = Math.max(0, options.overhangM);
  if (ov > 0.02) {
    const inner = (p: V3, own: [number, number]): [number, number] => {
      const entry = eavePoints.get(pointKey(p));
      const others = (entry?.normals ?? []).filter(
        (n) => Math.abs(n[0] - own[0]) > 1e-3 || Math.abs(n[1] - own[1]) > 1e-3,
      );
      const other = others[0];
      if (!other) return [p[0] - own[0] * ov, p[2] - own[1] * ov];
      const c = own[0] * other[0] + own[1] * other[1];
      if (c < -0.9) return [p[0] - own[0] * ov, p[2] - own[1] * ov];
      const s = ov / (1 + c);
      return [p[0] - (own[0] + other[0]) * s, p[2] - (own[1] + other[1]) * s];
    };
    for (const eave of dressing.eaves) {
      const y = r3(eave.start[1] - FASCIA.depthM);
      const ia = inner(eave.start, eave.outward);
      const ib = inner(eave.end, eave.outward);
      const A: V3 = [eave.start[0], y, eave.start[2]];
      const B: V3 = [eave.end[0], y, eave.end[2]];
      const C: V3 = [ib[0], y, ib[1]];
      const D: V3 = [ia[0], y, ia[1]];
      dressing.soffits.push(...A, ...B, ...C, ...A, ...C, ...D);
    }
  }

  // Downpipes at the outer corners of the eaves, as far apart as can be. A
  // corner is outer when each board's far end lies on the house side of the
  // other board.
  const corners: Downpipe[] = [];
  const reach = (GUTTER.radiusM + FASCIA.thicknessM) * Math.SQRT2;
  for (const { p, normals, others } of eavePoints.values()) {
    if (normals.length === 1) {
      // The open end of an eave, where a gable verge comes down: the pipe
      // drops from the gutter's stop end, just in from the corner.
      const n = normals[0];
      const back = sub(others[0], p);
      const l = Math.hypot(back[0], back[2]) || 1;
      const inset = Math.min(0.15, l / 2);
      const ox = p[0] + n[0] * reach + (back[0] / l) * inset;
      const oz = p[2] + n[1] * reach + (back[2] / l) * inset;
      // Back under the eaves to the wall, and in past the verge overhang to
      // the gable wall's corner.
      const inWall = Math.max(0, options.overhangM - DOWNPIPE_CLEAR_M);
      const along = Math.min(options.overhangM + 0.15, l / 2);
      corners.push({
        outletX: r3(ox),
        outletZ: r3(oz),
        x: r3(p[0] - n[0] * inWall + (back[0] / l) * along),
        z: r3(p[2] - n[1] * inWall + (back[2] / l) * along),
        topY: r3(p[1] - 0.08),
        bottomY: r3(options.groundY),
      });
      continue;
    }
    if (normals.length < 2) continue;
    const [n1, n2] = normals;
    if (n1[0] * n2[0] + n1[1] * n2[1] > 0.95) continue; // a straight run
    const far = others[1];
    if ((far[0] - p[0]) * n1[0] + (far[2] - p[2]) * n1[1] > -EPS) continue;
    const sx = n1[0] + n2[0];
    const sz = n1[1] + n2[1];
    const l = Math.hypot(sx, sz) || 1;
    // The wall corner lies the overhang in from the eaves corner along both
    // boards' normals; the pipe stands just off it.
    const inWall = Math.max(0, options.overhangM - DOWNPIPE_CLEAR_M);
    corners.push({
      outletX: r3(p[0] + (sx / l) * reach),
      outletZ: r3(p[2] + (sz / l) * reach),
      x: r3(p[0] - (n1[0] + n2[0]) * inWall),
      z: r3(p[2] - (n1[1] + n2[1]) * inWall),
      topY: r3(p[1] - 0.08),
      bottomY: r3(options.groundY),
    });
  }
  // Farthest-point picking keeps them spread round the house.
  if (corners.length > 0) {
    const picked: Downpipe[] = [corners[0]];
    while (picked.length < Math.min(MAX_DOWNPIPES, corners.length)) {
      let best: Downpipe | null = null;
      let bestD = -1;
      for (const c of corners) {
        if (picked.includes(c)) continue;
        const d = Math.min(...picked.map((q) => Math.hypot(q.x - c.x, q.z - c.z)));
        if (d > bestD) {
          bestD = d;
          best = c;
        }
      }
      if (!best || bestD < 2) break;
      picked.push(best);
    }
    dressing.downpipes = picked;
  }

  return dressing;
}
