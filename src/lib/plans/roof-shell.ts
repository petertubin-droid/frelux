/**
 * The generated roof as the 3D shell draws it.
 *
 * The shell takes flat triangles, vertical infill triangles and boxes, and it
 * already knows how to light and texture them. This adapter converts the
 * parametric roof into exactly that, so the roof the visitor sees in 3D is the
 * same geometry the roof plan draws and the take-off prices, with no second
 * roof model to drift out of step.
 *
 * A piece of a face is a convex polygon in plan with a height at each corner,
 * so it fans into triangles without any further work.
 */

import type { ParametricRoof } from "./roof-parametric";
import type { RoofBox, RoofModel, RoofStyle } from "./roof-model";
import { pointInRing, type Pt } from "./polygon-kernel";

/** Height of the eaves above the ground, from the plan's storeys. */
export interface RoofShellOptions {
  /** Height of the wall top above the plan's origin, metres. */
  eaveM: number;
}

const STYLE: Record<ParametricRoof["settings"]["style"], RoofStyle> = {
  hip: "hip",
  gable: "gable",
  mono: "gable",
  flat: "flat",
};

const round = (value: number) => Math.round(value * 1000) / 1000;

export function roofModelFromParametric(
  roof: ParametricRoof,
  options: RoofShellOptions,
): RoofModel {
  const eaveM = options.eaveM;
  const style = STYLE[roof.settings.style];
  const empty: RoofModel = {
    style,
    pitchDeg: roof.settings.pitchDeg,
    slopes: [],
    gables: [],
    boxes: [],
    eaveM: round(eaveM),
    topM: round(eaveM),
    footprint: null,
  };
  if (!roof.ok || !roof.outline) return empty;

  const xs = roof.outline.outer.map((p) => p.x);
  const ys = roof.outline.outer.map((p) => p.y);
  const footprint = {
    x0: round(Math.min(...xs)),
    z0: round(Math.min(...ys)),
    x1: round(Math.max(...xs)),
    z1: round(Math.max(...ys)),
  };

  if (roof.settings.style === "flat") {
    // A deck inside a parapet: the same box the shell already knows.
    const lip = 0.1;
    const x0 = footprint.x0 - lip;
    const z0 = footprint.z0 - lip;
    const w = footprint.x1 - footprint.x0 + lip * 2;
    const d = footprint.z1 - footprint.z0 + lip * 2;
    const deck = 0.2;
    const parapet = 0.9;
    const t = 0.2;
    const top = eaveM + deck;
    const boxes: RoofBox[] = [
      { x: x0, y: eaveM, z: z0, w, h: deck, d },
      { x: x0, y: top, z: z0, w, h: parapet, d: t },
      { x: x0, y: top, z: z0 + d - t, w, h: parapet, d: t },
      { x: x0, y: top, z: z0 + t, w: t, h: parapet, d: d - t * 2 },
      { x: x0 + w - t, y: top, z: z0 + t, w: t, h: parapet, d: d - t * 2 },
    ];
    return {
      ...empty,
      footprint,
      boxes: boxes.map((box) => ({
        x: round(box.x),
        y: round(box.y),
        z: round(box.z),
        w: round(box.w),
        h: round(box.h),
        d: round(box.d),
      })),
      topM: round(top + parapet),
    };
  }

  const slopes: number[] = [];
  const gables: number[] = [];
  const push = (out: number[], ...corners: [number, number, number][]) => {
    for (const corner of corners)
      out.push(round(corner[0]), round(corner[1]), round(corner[2]));
  };
  const at = (p: Pt, height: number): [number, number, number] => [
    p.x,
    eaveM + height,
    p.y,
  ];

  for (const face of roof.faces) {
    for (const piece of face.pieces) {
      const ring = piece.ring;
      if (ring.length < 3) continue;
      // Fan from the first corner: every piece is convex by construction.
      for (let i = 1; i + 1 < ring.length; i += 1) {
        push(
          slopes,
          at(ring[0], piece.heights[0] ?? 0),
          at(ring[i], piece.heights[i] ?? 0),
          at(ring[i + 1], piece.heights[i + 1] ?? 0),
        );
      }
    }
  }

  const gableWalls: number[] = [];
  const wallEdges = wallEdgesOf(roof);
  for (const infill of roof.infills) {
    const ring = infill.plan;
    if (ring.length < 3) continue;
    for (let i = 1; i + 1 < ring.length; i += 1) {
      push(
        gables,
        at(ring[0], infill.heights[0] ?? 0),
        at(ring[i], infill.heights[i] ?? 0),
        at(ring[i + 1], infill.heights[i + 1] ?? 0),
      );
    }
    const wall = gableWallOf(
      infill,
      wallEdges,
      roof.settings.overhangMm / 1000,
      roof.wallOutline?.outer ?? null,
    );
    if (!wall) continue;
    // A strip of quads from the wall top up to the roof's underside, wound
    // so each faces out of the building.
    for (let i = 0; i + 1 < wall.length; i += 1) {
      const p = wall[i];
      const q = wall[i + 1];
      if (p.h < 1e-4 && q.h < 1e-4) continue;
      const a = at(p.pt, 0);
      const b = at(q.pt, 0);
      const c = at(q.pt, q.h);
      const d = at(p.pt, p.h);
      // A quad, or a triangle where one end of the strip meets the eave.
      if (q.h > 1e-4) {
        push(gableWalls, ...wind([a, b, c], wall.out));
        if (p.h > 1e-4) push(gableWalls, ...wind([a, c, d], wall.out));
      } else {
        push(gableWalls, ...wind([a, b, d], wall.out));
      }
    }
  }

  return {
    ...empty,
    footprint,
    slopes,
    gables,
    ...(gableWalls.length > 0 ? { gableWalls } : {}),
    topM: round(eaveM + roof.riseM),
  };
}

type V3 = [number, number, number];

/** A triangle turned, if need be, so its face points along `out` in plan. */
function wind(tri: [V3, V3, V3], out: { x: number; y: number }): V3[] {
  const [a, b, c] = tri;
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  // Normal x and z (plan x and y); world y is up.
  const nx = e1[1] * e2[2] - e1[2] * e2[1];
  const nz = e1[0] * e2[1] - e1[1] * e2[0];
  return nx * out.x + nz * out.y >= 0 ? [a, b, c] : [a, c, b];
}

interface WallEdge {
  a: Pt;
  b: Pt;
}

/** Every edge of the wall line the roof stands on. */
function wallEdgesOf(roof: ParametricRoof): WallEdge[] {
  const outline = roof.wallOutline;
  if (!outline) return [];
  const edges: WallEdge[] = [];
  for (const ring of [outline.outer, ...outline.holes]) {
    for (let i = 0; i < ring.length; i += 1)
      edges.push({ a: ring[i], b: ring[(i + 1) % ring.length] });
  }
  return edges;
}

interface GableWallPoint {
  pt: Pt;
  /** Height of the roof's underside above the wall top, metres. */
  h: number;
}

/**
 * The gable wall under one gable infill. The infill runs along the verge, out
 * at the overhang; the wall itself stands on the wall line below, set back by
 * the overhang, and reaches the roof wherever the wall runs. Along a gable the
 * roof keeps the same height across the overhang (the ridge runs square to
 * the wall), so the infill's own height profile, cut to the wall's length,
 * is the wall's top. Returns null when no wall line stands under the verge.
 */
function gableWallOf(
  infill: ParametricRoof["infills"][number],
  walls: WallEdge[],
  overhangM: number,
  outer: Pt[] | null,
): (GableWallPoint[] & { out: { x: number; y: number } }) | null {
  if (infill.kind !== "gable") return null;
  // The base of the infill: its two farthest-apart points at eave height.
  const base = infill.plan
    .map((pt, i) => ({ pt, h: infill.heights[i] ?? 0 }))
    .filter((p) => p.h < 1e-4);
  if (base.length < 2) return null;
  let s0 = base[0].pt;
  let s1 = base[1].pt;
  let best = -1;
  for (const p of base)
    for (const q of base) {
      const d = Math.hypot(q.pt.x - p.pt.x, q.pt.y - p.pt.y);
      if (d > best) {
        best = d;
        s0 = p.pt;
        s1 = q.pt;
      }
    }
  const len = best;
  if (len < 1e-3) return null;
  const ux = (s1.x - s0.x) / len;
  const uy = (s1.y - s0.y) / len;
  // The infill's profile along the verge: distance along it, and height.
  const profile = infill.plan
    .map((pt, i) => ({
      t: (pt.x - s0.x) * ux + (pt.y - s0.y) * uy,
      h: infill.heights[i] ?? 0,
    }))
    .sort((p, q) => p.t - q.t || q.h - p.h);
  const heightAt = (t: number) => {
    let h = 0;
    for (let i = 0; i + 1 < profile.length; i += 1) {
      const p = profile[i];
      const q = profile[i + 1];
      if (t < p.t - 1e-6 || t > q.t + 1e-6) continue;
      const span = q.t - p.t;
      h = Math.max(
        h,
        span < 1e-9
          ? Math.max(p.h, q.h)
          : p.h + ((q.h - p.h) * (t - p.t)) / span,
      );
    }
    return h;
  };
  // The wall edge under the verge: parallel to it, set back by about the
  // overhang, and overlapping it along its length.
  const tolerance = 0.05;
  let chosen: {
    t0: number;
    t1: number;
    offset: number;
    nx: number;
    ny: number;
  } | null = null;
  for (const wall of walls) {
    const wl = Math.hypot(wall.b.x - wall.a.x, wall.b.y - wall.a.y);
    if (wl < 1e-3) continue;
    const wx = (wall.b.x - wall.a.x) / wl;
    const wy = (wall.b.y - wall.a.y) / wl;
    if (Math.abs(wx * uy - wy * ux) > 1e-3) continue;
    // Signed offset of the wall line from the verge, across it.
    const nx = -uy;
    const ny = ux;
    const offset = (wall.a.x - s0.x) * nx + (wall.a.y - s0.y) * ny;
    if (Math.abs(Math.abs(offset) - overhangM) > tolerance) continue;
    const ta = (wall.a.x - s0.x) * ux + (wall.a.y - s0.y) * uy;
    const tb = (wall.b.x - s0.x) * ux + (wall.b.y - s0.y) * uy;
    const t0 = Math.max(0, Math.min(ta, tb));
    const t1 = Math.min(len, Math.max(ta, tb));
    if (t1 - t0 < 1e-3) continue;
    if (!chosen || t1 - t0 > chosen.t1 - chosen.t0)
      chosen = { t0, t1, offset, nx, ny };
  }
  if (!chosen) return null;
  const { t0, t1, offset, nx, ny } = chosen;
  // The wall runs t0..t1; its top follows the profile, with every corner of
  // the profile in between kept so the apex stays sharp.
  const ts = [
    t0,
    ...profile.map((p) => p.t).filter((t) => t > t0 + 1e-6 && t < t1 - 1e-6),
    t1,
  ];
  const uniq = ts.filter((t, i) => i === 0 || t - ts[i - 1] > 1e-6);
  const pts: GableWallPoint[] = uniq.map((t) => ({
    pt: {
      x: s0.x + ux * t + nx * offset,
      y: s0.y + uy * t + ny * offset,
    },
    h: heightAt(t),
  }));
  // Out of the building is the side of the wall away from the floor it
  // encloses.
  if (!outer) return null;
  const midT = (t0 + t1) / 2;
  const centre = {
    x: s0.x + ux * midT + nx * offset,
    y: s0.y + uy * midT + ny * offset,
  };
  const inside = pointInRing(
    { x: centre.x + nx * 0.05, y: centre.y + ny * 0.05 },
    outer,
  );
  const out = inside ? { x: -nx, y: -ny } : { x: nx, y: ny };
  return Object.assign(pts, { out });
}
