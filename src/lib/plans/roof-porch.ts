/**
 * Lean-to roofs over a lower veranda or porch.
 *
 * A storey building is roofed over its top floor only, except where a veranda
 * or porch on a lower floor stands out beyond the floors above it. That
 * extension gets its own lean-to: one plane, highest against the house wall it
 * leans on (closed there with flashing), falling to a gutter on its open front
 * and raked at its two sides. It carries the main roof's covering and
 * overhang, at a pitch no steeper than LEAN_TO_MAX_PITCH_DEG, so it fits under
 * the upper floor's windows. Under a flat main roof it is still a lean-to:
 * a porch deck needs a fall to shed water as much as the house roof does.
 */
import { roomCorners, type PresetRoom } from "./preset-document";
import polygonClipping from "polygon-clipping";
import {
  decomposeRegion,
  distanceToSegment,
  pointInRing,
  ringArea,
  type Pt,
  type Ring,
} from "./polygon-kernel";
import {
  roofSettingsOf,
  topFloorRooms,
  type ParametricRoof,
  type RoofEave,
  type RoofSettings,
} from "./roof-parametric";
import { storeyLevels } from "./roof-model";
import { skeletonEdgesOf, straightSkeleton } from "./straight-skeleton";
import {
  roofTakeoff,
  type RoofTakeoff,
  type RoofTakeoffOptions,
} from "./roof-takeoff";

/** The space types that get a lean-to when they stand out on a lower floor. */
export const PORCH_SPACE_TYPES = new Set<string>(["veranda", "porch"]);

/** A lean-to is kept low enough to sit under the windows of the floor above. */
export const LEAN_TO_MAX_PITCH_DEG = 15;

export interface PorchRoof {
  /** The veranda or porch it covers (the first, when several join). */
  roomId: string;
  roomName: string;
  /** Every veranda or porch room under this lean-to. */
  roomIds: string[];
  /**
   * The part of the porch that stands out beyond the floors above, in plan:
   * the lean-to's wall line. A porch partly under the floor above is roofed
   * over the exposed part only.
   */
  wallRing: Ring;
  /** Floor the extension stands on. */
  floor: number;
  /** Height of its wall plate above the plan's origin, metres. */
  eaveM: number;
  /** The lean-to itself, in the same terms as the main roof. */
  roof: ParametricRoof;
}

const clean = (v: number) => Math.round(v * 1e6) / 1e6;

/**
 * How far above the upper floor a lean-to may meet the wall before it runs
 * across a window: a usual sill height.
 */
export const SILL_CLEARANCE_M = 1.2;

/** Exposed pieces smaller than this are seams, not porches. */
const MIN_EXPOSED_M2 = 0.25;
/** An edge piece shorter than this is merged into its neighbour. */
const MIN_EDGE_M = 0.02;

type MultiPolygon = [number, number][][][];
const toPoly = (ring: Ring) =>
  [ring.map((p) => [p.x, p.y] as [number, number])] as [number, number][][];
const union = (rings: Ring[]): MultiPolygon =>
  rings.length === 0
    ? []
    : (
        polygonClipping.union as unknown as (
          ...args: [number, number][][][]
        ) => MultiPolygon
      )(...rings.map(toPoly));
const difference = (a: MultiPolygon, b: MultiPolygon): MultiPolygon =>
  b.length === 0
    ? a
    : (
        polygonClipping.difference as unknown as (
          a: MultiPolygon,
          b: MultiPolygon,
        ) => MultiPolygon
      )(a, b);

const ringOf = (coords: [number, number][]): Ring => {
  const pts = coords.map(([x, y]) => ({ x: clean(x), y: clean(y) }));
  const last = pts[pts.length - 1];
  if (pts.length > 1 && last.x === pts[0].x && last.y === pts[0].y) pts.pop();
  return pts;
};

/** Counter-clockwise (positive area), so the outward normal is on the right. */
const ccw = (ring: Ring): Ring =>
  ringArea(ring) < 0 ? [...ring].reverse() : ring;

const outwardOf = (a: Pt, b: Pt) => {
  const len = Math.hypot(b.x - a.x, b.y - a.y) || 1;
  return { nx: (b.y - a.y) / len, ny: -(b.x - a.x) / len };
};

const centroidOf = (ring: Ring): Pt => {
  let a = 0;
  let cx = 0;
  let cy = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const p = ring[i];
    const q = ring[(i + 1) % ring.length];
    const f = p.x * q.y - q.x * p.y;
    a += f;
    cx += (p.x + q.x) * f;
    cy += (p.y + q.y) * f;
  }
  if (Math.abs(a) < 1e-12)
    return {
      x: ring.reduce((s, p) => s + p.x, 0) / ring.length,
      y: ring.reduce((s, p) => s + p.y, 0) / ring.length,
    };
  return { x: cx / (3 * a), y: cy / (3 * a) };
};

/** A part of the plan that stands out, with the porch rooms it belongs to. */
interface ExposedPart {
  floor: number;
  ring: Ring;
  holes: number;
  rooms: PresetRoom[];
}

/**
 * The parts of lower verandas and porches that stand out beyond every floor
 * above them. Porch rooms on one floor are joined first, so a wraparound
 * veranda drawn as two rooms gets one lean-to; then whatever is over them on
 * any higher floor (a room, a balcony slab) is taken away. A porch half under
 * the floor above is roofed over the other half only.
 */
function exposedParts(rooms: PresetRoom[]): ExposedPart[] {
  const top = topFloorRooms(rooms);
  if (top.floor === 0) return [];
  const parts: ExposedPart[] = [];
  for (let floor = 0; floor < top.floor; floor += 1) {
    const porches = rooms.filter(
      (room) =>
        PORCH_SPACE_TYPES.has(room.spaceType ?? "") &&
        (room.floor ?? 0) === floor,
    );
    if (porches.length === 0) continue;
    const above = rooms
      .filter((room) => (room.floor ?? 0) > floor)
      .map(roomCorners);
    const exposed = difference(union(porches.map(roomCorners)), union(above));
    for (const polygon of exposed) {
      const ring = ccw(ringOf(polygon[0]));
      if (ring.length < 3 || Math.abs(ringArea(ring)) < MIN_EXPOSED_M2)
        continue;
      const under = porches.filter((porch) => {
        const own = roomCorners(porch);
        const own_ = toPoly(own);
        const shared = (
          polygonClipping.intersection as unknown as (
            a: [number, number][][],
            b: [number, number][][],
          ) => MultiPolygon
        )(own_, [polygon[0]]);
        return shared.some(
          (piece) => Math.abs(ringArea(ringOf(piece[0]))) > 1e-4,
        );
      });
      parts.push({
        floor,
        ring,
        holes: polygon.length - 1,
        rooms: under.length > 0 ? under : porches,
      });
    }
  }
  return parts;
}

/**
 * Verandas and porches on a floor below the top one with any part standing
 * out beyond the floors above. Single-storey plans have none: the main roof
 * already covers every room on the one floor.
 */
export function lowerPorches(rooms: PresetRoom[]): PresetRoom[] {
  const seen = new Set<string>();
  const out: PresetRoom[] = [];
  for (const part of exposedParts(rooms))
    for (const room of part.rooms)
      if (!seen.has(room.id)) {
        seen.add(room.id);
        out.push(room);
      }
  return out;
}

/**
 * Split each edge of the ring where it stops or starts running along the
 * house, so the part against a wall is flashed and the part past the corner
 * of the house is overhung like any other open side.
 */
function splitAlongHouse(
  ring: Ring,
  house: Ring[],
): { a: Pt; b: Pt; abuts: boolean }[] {
  const against = (a: Pt, b: Pt, t: number) => {
    const { nx, ny } = outwardOf(a, b);
    const p = {
      x: a.x + (b.x - a.x) * t + nx * 0.05,
      y: a.y + (b.y - a.y) * t + ny * 0.05,
    };
    return house.some((other) => pointInRing(p, other));
  };
  const edges: { a: Pt; b: Pt; abuts: boolean }[] = [];
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    const len = Math.hypot(b.x - a.x, b.y - a.y);
    if (len < 1e-9) continue;
    const steps = Math.max(4, Math.ceil(len / 0.05));
    const cuts: { t: number; abuts: boolean }[] = [];
    let state = against(a, b, 0.5 / steps);
    cuts.push({ t: 0, abuts: state });
    for (let k = 1; k < steps; k += 1) {
      const next = against(a, b, (k + 0.5) / steps);
      if (next === state) continue;
      // Bisect to the millimetre between the two samples.
      let lo = (k - 0.5) / steps;
      let hi = (k + 0.5) / steps;
      while ((hi - lo) * len > 0.001) {
        const mid = (lo + hi) / 2;
        if (against(a, b, mid) === state) lo = mid;
        else hi = mid;
      }
      // To the millimetre along the side, so a corner lands where drawn.
      cuts.push({
        t: Math.round(((lo + hi) / 2) * len * 1000) / 1000 / len,
        abuts: next,
      });
      state = next;
    }
    for (let c = 0; c < cuts.length; c += 1) {
      const t0 = cuts[c].t;
      const t1 = c + 1 < cuts.length ? cuts[c + 1].t : 1;
      if ((t1 - t0) * len < MIN_EDGE_M && edges.length > 0) continue;
      edges.push({
        a: {
          x: clean(a.x + (b.x - a.x) * t0),
          y: clean(a.y + (b.y - a.y) * t0),
        },
        b: {
          x: clean(a.x + (b.x - a.x) * t1),
          y: clean(a.y + (b.y - a.y) * t1),
        },
        abuts: cuts[c].abuts,
      });
    }
  }
  // Re-join pieces whose ends no longer meet after a skipped sliver.
  for (let i = 0; i < edges.length; i += 1)
    edges[i].b = edges[(i + 1) % edges.length].a;
  return edges;
}

/**
 * A lean-to over one plan ring: a single plane, highest along the house wall
 * it leans on and overhung on every open side. Works for any simple ring,
 * rotated rectangles, L-shaped wraparounds and the part of a porch left
 * after the floor above is taken away.
 */
function leanToOver(
  wallRing: Ring,
  name: string,
  floor: number,
  rooms: PresetRoom[],
  exclude: Set<string>,
  rawSettings: Partial<RoofSettings> | undefined,
): ParametricRoof {
  const main = roofSettingsOf(rawSettings);
  const pitchDeg = Math.min(main.pitchDeg, LEAN_TO_MAX_PITCH_DEG);
  const settings: RoofSettings = { ...main, style: "mono", pitchDeg };
  const ring = ccw(wallRing);
  const house = rooms
    .filter(
      (room) =>
        !exclude.has(room.id) &&
        ((room.floor ?? 0) > floor ||
          ((room.floor ?? 0) === floor &&
            !PORCH_SPACE_TYPES.has(room.spaceType ?? ""))),
    )
    .map(roomCorners);
  const edges = splitAlongHouse(ring, house);
  const o = Math.max(0, main.overhangMm) / 1000;

  // The fall runs away from the longest run of house wall. A porch standing
  // free of the house falls away from the house's middle.
  const byDirection = new Map<
    string,
    { nx: number; ny: number; len: number }
  >();
  for (const edge of edges) {
    if (!edge.abuts) continue;
    const n = outwardOf(edge.a, edge.b);
    const key = `${Math.round(n.nx * 1000)},${Math.round(n.ny * 1000)}`;
    const len = Math.hypot(edge.b.x - edge.a.x, edge.b.y - edge.a.y);
    const entry = byDirection.get(key) ?? { ...n, len: 0 };
    entry.len += len;
    byDirection.set(key, entry);
  }
  let up = [...byDirection.values()].sort((a, b) => b.len - a.len)[0];
  const warnings: string[] = [];
  if (!up) {
    const all = rooms.filter((room) => !exclude.has(room.id)).map(roomCorners);
    const centre = centroidOf(ring);
    const hc = all.length > 0 ? centroidOf(all.flat()) : centre;
    let best = edges[0];
    let bestD = Infinity;
    for (const edge of edges) {
      const d = Math.hypot(
        (edge.a.x + edge.b.x) / 2 - hc.x,
        (edge.a.y + edge.b.y) / 2 - hc.y,
      );
      if (d < bestD) {
        bestD = d;
        best = edge;
      }
    }
    up = { ...outwardOf(best.a, best.b), len: 0 };
    warnings.push(
      `${name} does not touch the house, so its lean-to falls away from the house and stands on its own posts.`,
    );
  }
  const u = { x: -up.nx, y: -up.ny };

  // Offset every edge by its overhang (none against the house) and meet the
  // offset lines at each corner. Where a run of wall ends part-way along a
  // straight side, the overhang steps out there.
  const offs = edges.map((edge) => ({
    ...edge,
    ...outwardOf(edge.a, edge.b),
    d: edge.abuts ? 0 : o,
  }));
  const verts: Pt[] = [];
  const after: boolean[] = []; // whether the grown edge leaving verts[i] abuts
  for (let i = 0; i < offs.length; i += 1) {
    const prev = offs[(i - 1 + offs.length) % offs.length];
    const cur = offs[i];
    const p = cur.a;
    const det = prev.nx * cur.ny - prev.ny * cur.nx;
    if (Math.abs(det) < 1e-9) {
      const a = { x: p.x + prev.nx * prev.d, y: p.y + prev.ny * prev.d };
      const b = { x: p.x + cur.nx * cur.d, y: p.y + cur.ny * cur.d };
      if (Math.hypot(a.x - b.x, a.y - b.y) > 1e-9) {
        verts.push(a);
        after.push(false);
      }
      verts.push(b);
      after.push(cur.abuts);
      continue;
    }
    // n_prev · x = n_prev · a_prev + d_prev ; n_cur · x = n_cur · a_cur + d_cur
    const c1 = prev.nx * prev.a.x + prev.ny * prev.a.y + prev.d;
    const c2 = cur.nx * cur.a.x + cur.ny * cur.a.y + cur.d;
    verts.push({
      x: (c1 * cur.ny - prev.ny * c2) / det,
      y: (prev.nx * c2 - c1 * cur.nx) / det,
    });
    after.push(cur.abuts);
  }
  const grown: Ring = [];
  const flags: boolean[] = [];
  verts.forEach((p, i) => {
    const q = { x: clean(p.x), y: clean(p.y) };
    const last = grown[grown.length - 1];
    if (last && Math.hypot(last.x - q.x, last.y - q.y) < 1e-6) {
      flags[flags.length - 1] = after[i];
      return;
    }
    grown.push(q);
    flags.push(after[i]);
  });
  if (
    grown.length > 1 &&
    Math.hypot(
      grown[0].x - grown[grown.length - 1].x,
      grown[0].y - grown[grown.length - 1].y,
    ) < 1e-6
  ) {
    grown.pop();
    flags.pop();
  }

  const slope = Math.tan((pitchDeg * Math.PI) / 180);
  const cos = Math.cos((pitchDeg * Math.PI) / 180);
  const edgeOf = (i: number) => ({
    a: grown[i],
    b: grown[(i + 1) % grown.length],
  });

  // Which open sides carry a gutter: each one facing away from a run of
  // house wall. A veranda wrapping a corner has two such runs, so it falls
  // away from both walls and its two wings meet at a hip.
  const walls = [...byDirection.values()];
  const longest = walls.reduce((m, w) => Math.max(m, w.len), 0);
  const runs = walls.filter(
    (w) => w.len >= Math.min(1, longest) && w.len >= 0.25 * longest,
  );
  const gutter = grown.map((_, i) => {
    if (flags[i]) return false;
    const { a, b } = edgeOf(i);
    if (Math.hypot(b.x - a.x, b.y - a.y) < 0.05) return false;
    const n = outwardOf(a, b);
    if (runs.length === 0) return n.nx * u.x + n.ny * u.y > 0.5;
    return runs.some((w) => -(n.nx * w.nx + n.ny * w.ny) > 0.7);
  });
  if (!gutter.some(Boolean)) {
    // Nothing faces squarely away from the house: the side that does most.
    let best = -1;
    let bestFacing = -Infinity;
    grown.forEach((_, i) => {
      if (flags[i]) return;
      const { a, b } = edgeOf(i);
      const n = outwardOf(a, b);
      const facing = n.nx * u.x + n.ny * u.y;
      if (facing > bestFacing) {
        bestFacing = facing;
        best = i;
      }
    });
    if (best >= 0) gutter[best] = true;
  }

  // One plane per gutter side, by the weighted straight skeleton: a gutter
  // side moves inward and rises; a wall side and a raked side stand still.
  const region = { outer: grown, holes: [] as Ring[] };
  const skeletonEdges = skeletonEdgesOf(region);
  const grownIndexOf = (p: Pt) => {
    let best = -1;
    let bestD = Infinity;
    grown.forEach((_, i) => {
      const { a, b } = edgeOf(i);
      const d = distanceToSegment(p, a, b).distance;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  };
  const weights = skeletonEdges.map((edge) => {
    // A skeleton edge can be several grown edges in one line; it moves when
    // the middle of it is a gutter side.
    const mid = { x: (edge.a.x + edge.b.x) / 2, y: (edge.a.y + edge.b.y) / 2 };
    const i = grownIndexOf(mid);
    return i >= 0 && gutter[i] ? 1 : 0;
  });
  const skeleton = straightSkeleton(region, weights);

  let faces: ParametricRoof["faces"];
  let creases: ParametricRoof["creases"] = [];
  let heightAt: (p: Pt) => number;
  if (skeleton.ok && skeleton.faces.length > 0) {
    const faceHeight = (edge: number, p: Pt) => {
      const e = skeleton.edges[edge];
      const t = ((p.x - e.a.x) * e.nx + (p.y - e.a.y) * e.ny) / e.weight;
      return slope * Math.max(0, t);
    };
    faces = skeleton.faces.map((face) => {
      const planArea = Math.abs(ringArea(face.ring));
      const e = skeleton.edges[face.edge];
      return {
        edge: Math.max(
          0,
          grownIndexOf({ x: (e.a.x + e.b.x) / 2, y: (e.a.y + e.b.y) / 2 }),
        ),
        pieces: decomposeRegion({ outer: face.ring, holes: [] }).map(
          (piece) => ({
            ring: piece,
            heights: piece.map((p) => clean(faceHeight(face.edge, p))),
          }),
        ),
        planAreaM2: clean(planArea),
        slopedAreaM2: clean(planArea / cos),
        riseM: clean(
          Math.max(0, ...face.ring.map((p) => faceHeight(face.edge, p))),
        ),
      };
    });
    heightAt = (p: Pt) => {
      for (const face of skeleton.faces) {
        const ring = face.ring;
        const on =
          pointInRing(p, ring) ||
          ring.some(
            (q, k) =>
              distanceToSegment(p, q, ring[(k + 1) % ring.length]).distance <
              1e-6,
          );
        if (on) return faceHeight(face.edge, p);
      }
      return 0;
    };
    creases = skeleton.arcs
      .filter(
        (arc) =>
          !arc.flat &&
          skeleton.edges[arc.left].weight > 0 &&
          skeleton.edges[arc.right].weight > 0,
      )
      .map((arc) => {
        const za = slope * arc.ta;
        const zb = slope * arc.tb;
        const planLength = Math.hypot(arc.b.x - arc.a.x, arc.b.y - arc.a.y);
        const level = Math.abs(za - zb) < 1e-6;
        return {
          kind: level
            ? ("ridge" as const)
            : arc.reflex
              ? ("valley" as const)
              : ("hip" as const),
          a: { x: clean(arc.a.x), y: clean(arc.a.y) },
          b: { x: clean(arc.b.x), y: clean(arc.b.y) },
          za: clean(za),
          zb: clean(zb),
          lengthM: clean(Math.hypot(planLength, zb - za)),
        };
      })
      .filter((crease) => crease.lengthM > 1e-6);
  } else {
    // One plane falling away from the longest wall.
    const along = (p: Pt) => p.x * u.x + p.y * u.y;
    const low = Math.max(...grown.map(along));
    heightAt = (p: Pt) => slope * Math.max(0, low - along(p));
    const planArea = Math.abs(ringArea(grown));
    faces = [
      {
        edge: Math.max(0, gutter.indexOf(true)),
        pieces: decomposeRegion({ outer: grown, holes: [] }).map((piece) => ({
          ring: piece,
          heights: piece.map((p) => clean(heightAt(p))),
        })),
        planAreaM2: clean(planArea),
        slopedAreaM2: clean(planArea / cos),
        riseM: clean(Math.max(...grown.map(heightAt))),
      },
    ];
    for (let i = 0; i < grown.length; i += 1) {
      const n = outwardOf(edgeOf(i).a, edgeOf(i).b);
      gutter[i] = !flags[i] && n.nx * u.x + n.ny * u.y > 0.5;
    }
  }
  const rise = clean(faces.reduce((top, face) => Math.max(top, face.riseM), 0));
  const planArea = Math.abs(ringArea(grown));
  const sloped = faces.reduce((sum, face) => sum + face.slopedAreaM2, 0);

  // Every crease and face corner on a side, so a raked side that crosses
  // two planes is measured along both.
  const cornerPoints = faces.flatMap((face) =>
    face.pieces.flatMap((piece) => piece.ring),
  );
  const eaves: RoofEave[] = grown.map((a, i) => {
    const b = grown[(i + 1) % grown.length];
    const lengthM = clean(Math.hypot(b.x - a.x, b.y - a.y));
    const n = outwardOf(a, b);
    const kind: RoofEave["kind"] = flags[i]
      ? "top"
      : gutter[i]
        ? "eave"
        : "verge";
    const stops = [
      { t: 0, p: a },
      { t: 1, p: b },
      ...cornerPoints
        .map((p) => ({ p, hit: distanceToSegment(p, a, b) }))
        .filter((item) => item.hit.distance < 1e-6)
        .map((item) => ({ t: item.hit.t, p: item.p })),
    ].sort((x, y) => x.t - y.t);
    let edgeLength = 0;
    for (let k = 0; k + 1 < stops.length; k += 1) {
      const p = stops[k].p;
      const q = stops[k + 1].p;
      edgeLength += Math.hypot(
        Math.hypot(q.x - p.x, q.y - p.y),
        heightAt(q) - heightAt(p),
      );
    }
    return {
      a,
      b,
      lengthM,
      kind,
      edgeLengthM: clean(kind === "eave" ? lengthM : edgeLength),
      outX: clean(n.nx),
      outY: clean(n.ny),
    };
  });
  const runOf = (kind: RoofEave["kind"]) =>
    clean(
      eaves
        .filter((e) => e.kind === kind)
        .reduce((s, e) => s + e.edgeLengthM, 0),
    );
  const sumOf = (kind: "ridge" | "hip" | "valley") =>
    clean(
      creases
        .filter((crease) => crease.kind === kind)
        .reduce((sum, crease) => sum + crease.lengthM, 0),
    );
  const wallPerimeter = ring.reduce(
    (s, p, i) =>
      s +
      Math.hypot(
        ring[(i + 1) % ring.length].x - p.x,
        ring[(i + 1) % ring.length].y - p.y,
      ),
    0,
  );
  return {
    ok: true,
    errors: [],
    warnings,
    assumptions: [
      `${name || "The porch"} stands out beyond the floor above, so it has its own lean-to at ${pitchDeg}°, flashed against the house wall.`,
    ],
    settings,
    outline: { outer: grown, holes: [] },
    faces,
    creases,
    eaves,
    infills: [],
    riseM: rise,
    planAreaM2: clean(planArea),
    slopedAreaM2: clean(sloped),
    ridgeLengthM: sumOf("ridge"),
    hipLengthM: sumOf("hip"),
    valleyLengthM: sumOf("valley"),
    eavesPerimeterM: clean(eaves.reduce((s, e) => s + e.lengthM, 0)),
    gutterRunM: runOf("eave"),
    vergeLengthM: runOf("verge"),
    topEdgeM: runOf("top"),
    wallPerimeterM: clean(wallPerimeter),
    wallAreaM2: clean(Math.abs(ringArea(ring))),
    // No walls under a lean-to to span: it has rafters, not trusses.
    wallOutline: null,
    topFloor: floor,
    roomsOnTopFloor: 1,
  };
}

/**
 * The lean-to over one porch room, over the part of it that stands out (the
 * whole room when nothing is above it).
 */
export function leanToRoof(
  porch: PresetRoom,
  rooms: PresetRoom[],
  rawSettings: Partial<RoofSettings> | undefined,
): ParametricRoof {
  const part = exposedParts(rooms).find((item) =>
    item.rooms.some((room) => room.id === porch.id),
  );
  const ring = part?.ring ?? roomCorners(porch);
  const exclude = new Set(
    part ? part.rooms.map((room) => room.id) : [porch.id],
  );
  return leanToOver(
    ring,
    porch.name,
    porch.floor ?? 0,
    rooms,
    exclude,
    rawSettings,
  );
}

/**
 * A lean-to's take-off: the main roof's take-off of the same plane, without
 * the truss members a lean-to does not have. Its rafters bear on a ledger
 * against the house wall and a beam on the porch front, so there are no tie
 * beams, struts or ridge beam.
 */
export function leanToTakeoff(
  porch: PorchRoof,
  options: RoofTakeoffOptions = {},
): RoofTakeoff {
  const takeoff = roofTakeoff(porch.roof, options);
  const dropped = new Set(["tie-beams", "king-posts", "struts", "ridge-beam"]);
  const lines = takeoff.lines.filter((line) => !dropped.has(line.key));
  const priced = lines.filter((line) => line.amount !== null);
  return {
    ...takeoff,
    lines,
    subtotal:
      priced.length > 0
        ? Math.round(
            priced.reduce((sum, line) => sum + (line.amount ?? 0), 0) * 100,
          ) / 100
        : null,
    unpriced: takeoff.unpriced.filter((key) => !dropped.has(key)),
  };
}

/** Every part of a lower veranda or porch that stands out, with its lean-to. */
export function porchRoofs(
  rooms: PresetRoom[],
  rawSettings: Partial<RoofSettings> | undefined,
): PorchRoof[] {
  const settings = roofSettingsOf(rawSettings);
  const levels = storeyLevels(rooms);
  return exposedParts(rooms).map((part) => {
    const base = levels.bases[part.floor] ?? 0;
    const name = part.rooms
      .map((room) => room.name)
      .filter(Boolean)
      .join(" & ");
    const roof = leanToOver(
      part.ring,
      name,
      part.floor,
      rooms,
      new Set(part.rooms.map((room) => room.id)),
      settings,
    );
    const eaveM = clean(
      base + Math.max(...part.rooms.map((room) => room.ceilingM || 2.4)),
    );
    // The top of the lean-to meets the wall of the floor above; past sill
    // height it runs across the upstairs windows.
    const upperBase = levels.bases[part.floor + 1];
    if (
      upperBase !== undefined &&
      roof.topEdgeM > 0 &&
      eaveM + roof.riseM > upperBase + SILL_CLEARANCE_M
    )
      roof.warnings.push(
        `The lean-to over ${name || "the porch"} meets the wall ${(eaveM + roof.riseM - upperBase).toFixed(2)} m above the upper floor; check it clears the windows there, or lower its pitch.`,
      );
    if (part.holes > 0)
      roof.warnings.push(
        `Part of the floor above stands inside ${name || "the porch"}; its lean-to is measured around it as if closed.`,
      );
    return {
      roomId: part.rooms[0].id,
      roomName: name,
      roomIds: part.rooms.map((room) => room.id),
      wallRing: part.ring,
      floor: part.floor,
      eaveM,
      roof,
    };
  });
}
