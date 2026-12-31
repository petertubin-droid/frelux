/**
 * Garden trees as modelled plants, not a ball on a stick (2026-12-31).
 *
 * Three species, each built the way it grows:
 *
 * - broadleaf: a tapering trunk with a root flare, forking into limbs and
 *   twigs, carrying an irregular crown of leaf clusters set at the twig ends;
 * - palm: a gently curved, ringed trunk widening at the base, a crown shaft,
 *   a head of arching pinnate fronds with leaflets down both sides of each
 *   rib, and a bunch of coconuts under the crown;
 * - cypress: a short trunk inside a tall, dense, spindle-shaped column.
 *
 * Shapes vary tree to tree from a seed (its place in the yard), so a row of
 * them does not look stamped, yet the same yard always draws the same trees.
 * Leaf colour is per vertex: deeper inside and under the crown, lighter at the
 * sunny top. Crowns are welded and smooth-shaded, and carry hundreds to
 * thousands of single folded leaf blades (more in HD), so a tree reads as
 * leaves rather than as faceted balls. Visual only: never priced or added to
 * the takeoff.
 */
import * as THREE from "three";
import {
  mergeGeometries,
  mergeVertices,
} from "three/examples/jsm/utils/BufferGeometryUtils.js";

export type TreeSpecies = "round" | "palm" | "cypress";

export interface TreeModel {
  species: TreeSpecies;
  /** Trunk, limbs and the palm's crown shaft. */
  bark: THREE.BufferGeometry;
  /** Leaf clusters or fronds, with per-vertex colour. */
  foliage: THREE.BufferGeometry;
  /** Coconuts on a palm; null for the others. */
  fruit: THREE.BufferGeometry | null;
  /** Fronds on a palm, leaf clusters otherwise. */
  leafUnits: number;
  /**
   * Single leaves (broadleaf), scale-leaf sprays (cypress) or folded leaflets
   * (palm) drawn as their own blades, so the crown reads as leaves rather than
   * as faceted balls.
   */
  leafBlades: number;
  heightM: number;
  /** Widest reach of the crown from the trunk, metres. */
  radiusM: number;
}

export interface TreeOptions {
  /** Seed for the tree's own variation; its position in the yard works well. */
  seed: number;
  /** Trunk height to the crown, metres (the compound's planting height). */
  trunkM?: number;
  /** HD adds rounder clusters and more leaflets. */
  hd?: boolean;
}

/** A small, fast, seeded generator (mulberry32). */
export function seededRandom(seed: number): () => number {
  let a = (Math.floor(seed * 2654435761) ^ 0x9e3779b9) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed from a place in the yard. */
export const seedAt = (x: number, z: number) =>
  Math.abs(Math.round(x * 1000) * 73856093 + Math.round(z * 1000) * 19349663) %
  100000;

/** A deterministic value in [-1, 1] for a point: the same point, the same value. */
function hash3(x: number, y: number, z: number, seed: number) {
  const s =
    Math.sin(x * 127.1 + y * 311.7 + z * 74.7 + seed * 0.013) * 43758.5453;
  return (s - Math.floor(s)) * 2 - 1;
}

const UP = new THREE.Vector3(0, 1, 0);

/** A tapered cylinder from a to b, radius ra at a and rb at b. */
function limb(
  a: THREE.Vector3,
  b: THREE.Vector3,
  ra: number,
  rb: number,
  sides: number,
): THREE.BufferGeometry {
  const dir = new THREE.Vector3().subVectors(b, a);
  const length = dir.length();
  const g = new THREE.CylinderGeometry(rb, ra, length, sides, 1, false);
  g.translate(0, length / 2, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(UP, dir.normalize());
  g.applyQuaternion(q);
  g.translate(a.x, a.y, a.z);
  return g;
}

/** Strip every attribute but position and normal so geometries merge. */
function plain(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const out = g.index ? g.toNonIndexed() : g;
  for (const name of Object.keys(out.attributes)) {
    if (name !== "position" && name !== "normal") out.deleteAttribute(name);
  }
  if (!out.getAttribute("normal")) out.computeVertexNormals();
  return out;
}

function merge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const merged = mergeGeometries(parts.map(plain), false);
  return merged ?? new THREE.BufferGeometry();
}

/**
 * One cluster of leaves: a lumpy, slightly flattened ball. The lumps come from
 * the vertex position, so the seams of the polyhedron stay closed.
 */
export function cluster(
  centre: THREE.Vector3,
  radius: number,
  detail: number,
  seed: number,
  squash = 0.82,
): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(1, detail);
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const bump = 1 + 0.22 * hash3(x, y, z, seed) + 0.08 * hash3(z, x, y, seed + 7);
    pos.setXYZ(i, x * radius * bump, y * radius * bump * squash, z * radius * bump);
  }
  g.translate(centre.x, centre.y, centre.z);
  return smooth(g);
}

/**
 * Weld the polyhedron's duplicated corners and recompute the normals, so a
 * cluster is lit as one rounded mass instead of showing every flat facet.
 */
function smooth(g: THREE.BufferGeometry): THREE.BufferGeometry {
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  const welded = mergeVertices(g, 1e-4);
  welded.computeVertexNormals();
  return welded;
}

interface LeafSpec {
  /** Blade length and widest width, metres. */
  length: number;
  width: number;
  /** How far the two halves fold up from the midrib, as a share of width. */
  fold: number;
}

/**
 * Scatter single leaf blades over the outside of a cluster: each blade is a
 * pointed oval folded along its midrib (four triangles), lying roughly along
 * the crown's surface and turned at random about it. Blades crowd the sunny
 * top and thin out underneath, as a real crown does.
 */
function leafBlades(
  centre: THREE.Vector3,
  radius: number,
  count: number,
  rand: () => number,
  spec: LeafSpec,
  squash = 0.82,
  out: number[],
): number {
  const normal = new THREE.Vector3();
  const axis = new THREE.Vector3();
  const across = new THREE.Vector3();
  const helper = new THREE.Vector3();
  let made = 0;
  for (let i = 0; i < count; i += 1) {
    // A direction on the sphere, biased upward (fewer leaves on the shaded underside).
    const y = 1 - 2 * Math.pow(rand(), 0.75);
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const a = rand() * Math.PI * 2;
    normal.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const reach = radius * (0.92 + rand() * 0.2);
    const base = new THREE.Vector3(
      centre.x + normal.x * reach,
      centre.y + normal.y * reach * squash,
      centre.z + normal.z * reach,
    );
    // An axis in the surface plane, tipped outward a little so blades stand off.
    helper.set(rand() - 0.5, rand() - 0.5, rand() - 0.5);
    axis.crossVectors(normal, helper);
    if (axis.lengthSq() < 1e-8) axis.set(1, 0, 0);
    axis.normalize().addScaledVector(normal, 0.35 + rand() * 0.3).normalize();
    across.crossVectors(axis, normal).normalize();
    const len = spec.length * (0.75 + rand() * 0.5);
    const half = (spec.width * (0.8 + rand() * 0.4)) / 2;
    const lift = half * spec.fold;
    const tip = base.clone().addScaledVector(axis, len);
    const mid = base.clone().addScaledVector(axis, len * 0.42);
    const left = mid.clone().addScaledVector(across, half).addScaledVector(normal, lift);
    const right = mid.clone().addScaledVector(across, -half).addScaledVector(normal, lift);
    const rib = base.clone().addScaledVector(axis, len * 0.5);
    for (const [p, q, w] of [
      [base, left, rib],
      [rib, left, tip],
      [base, rib, right],
      [rib, tip, right],
    ] as const) {
      out.push(p.x, p.y, p.z, q.x, q.y, q.z, w.x, w.y, w.z);
    }
    made += 1;
  }
  return made;
}

function bladeGeometry(positions: number[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.computeVertexNormals();
  return g;
}

/** Colour every vertex of the foliage: deeper low and inside, lighter on top. */
function paintFoliage(
  g: THREE.BufferGeometry,
  base: THREE.Color,
  top: THREE.Color,
  minY: number,
  maxY: number,
  seed: number,
  tip?: THREE.Color,
) {
  const pos = g.getAttribute("position") as THREE.BufferAttribute;
  const colors = new Float32Array(pos.count * 3);
  const c = new THREE.Color();
  const span = Math.max(0.01, maxY - minY);
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const h = Math.min(1, Math.max(0, (y - minY) / span));
    c.copy(base).lerp(top, h * 0.85);
    const jitter = 0.07 * hash3(x * 3, y * 3, z * 3, seed);
    c.offsetHSL(jitter * 0.12, jitter * 0.4, jitter * 0.6);
    if (tip) {
      const reach = Math.hypot(x, z);
      if (reach > 1.4) c.lerp(tip, Math.min(0.5, (reach - 1.4) * 0.6));
    }
    colors[i * 3] = c.r;
    colors[i * 3 + 1] = c.g;
    colors[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
}

function bounds(g: THREE.BufferGeometry) {
  g.computeBoundingBox();
  const box = g.boundingBox!;
  return {
    top: box.max.y,
    radius: Math.max(
      Math.abs(box.min.x),
      Math.abs(box.max.x),
      Math.abs(box.min.z),
      Math.abs(box.max.z),
    ),
    minY: box.min.y,
  };
}

function broadleaf(options: TreeOptions): TreeModel {
  const rand = seededRandom(options.seed);
  const hd = options.hd ?? false;
  const sides = hd ? 10 : 7;
  const trunkM = options.trunkM ?? 2.2;
  const bark: THREE.BufferGeometry[] = [];
  const leaves: THREE.BufferGeometry[] = [];
  // Leaves draw from their own stream, so the branching stays as it was.
  const leafRand = seededRandom(options.seed + 991);
  const blades: number[] = [];
  let bladeCount = 0;
  const perCluster = hd ? 110 : 40;
  const broadLeaf: LeafSpec = { length: 0.17, width: 0.08, fold: 0.35 };
  const crownAt = (centre: THREE.Vector3, radius: number, seed: number) => {
    leaves.push(cluster(centre, radius, hd ? 2 : 1, seed));
    bladeCount += leafBlades(
      centre,
      radius,
      Math.round(perCluster * radius * radius * 1.6),
      leafRand,
      broadLeaf,
      0.82,
      blades,
    );
  };

  // Root flare into the trunk, leaning a touch.
  const lean = new THREE.Vector3((rand() - 0.5) * 0.25, 0, (rand() - 0.5) * 0.25);
  const base = new THREE.Vector3(0, 0, 0);
  const fork = new THREE.Vector3(lean.x, trunkM, lean.z);
  bark.push(limb(base, new THREE.Vector3(lean.x * 0.12, 0.35, lean.z * 0.12), 0.32, 0.18, sides));
  bark.push(limb(new THREE.Vector3(lean.x * 0.12, 0.3, lean.z * 0.12), fork, 0.18, 0.13, sides));
  // The leader carries on up through the crown.
  const leaderTop = new THREE.Vector3(lean.x * 1.3, trunkM + 1.7, lean.z * 1.3);
  bark.push(limb(fork, leaderTop, 0.13, 0.05, sides));
  crownAt(new THREE.Vector3(leaderTop.x, leaderTop.y + 0.35, leaderTop.z), 0.95, options.seed);

  const limbs = 5 + Math.floor(rand() * 2);
  let units = 1;
  for (let i = 0; i < limbs; i += 1) {
    const az = (i / limbs) * Math.PI * 2 + (rand() - 0.5) * 0.6;
    const rise = 0.55 + rand() * 0.35; // radians above horizontal
    const length = 1.0 + rand() * 0.45;
    const from = new THREE.Vector3().lerpVectors(fork, leaderTop, rand() * 0.45);
    const dir = new THREE.Vector3(
      Math.cos(az) * Math.cos(rise),
      Math.sin(rise),
      Math.sin(az) * Math.cos(rise),
    );
    const to = from.clone().addScaledVector(dir, length);
    bark.push(limb(from, to, 0.075, 0.035, sides - 2));
    // Two twigs off each limb, each tipped with a leaf cluster.
    for (let t = 0; t < 2; t += 1) {
      const turn = az + (t === 0 ? -0.55 : 0.55) + (rand() - 0.5) * 0.3;
      const tw = new THREE.Vector3(
        Math.cos(turn) * 0.7,
        0.5 + rand() * 0.4,
        Math.sin(turn) * 0.7,
      ).normalize();
      const tipAt = to.clone().addScaledVector(tw, 0.35 + rand() * 0.3);
      bark.push(limb(to, tipAt, 0.035, 0.015, 5));
      crownAt(tipAt, 0.62 + rand() * 0.28, options.seed + i * 13 + t);
      units += 1;
    }
    crownAt(to, 0.7 + rand() * 0.25, options.seed + i * 31);
    units += 1;
  }
  leaves.push(bladeGeometry(blades));
  const foliage = merge(leaves);
  const fb = bounds(foliage);
  paintFoliage(
    foliage,
    new THREE.Color(0x2f5a27),
    new THREE.Color(0x7aa451),
    fb.minY,
    fb.top,
    options.seed,
  );
  return {
    species: "round",
    bark: merge(bark),
    foliage,
    fruit: null,
    leafUnits: units,
    leafBlades: bladeCount,
    heightM: Math.round(fb.top * 100) / 100,
    radiusM: Math.round(fb.radius * 100) / 100,
  };
}

function palm(options: TreeOptions): TreeModel {
  const rand = seededRandom(options.seed);
  const hd = options.hd ?? false;
  const trunkM = options.trunkM ?? 4.6;
  const bendAz = rand() * Math.PI * 2;
  const bend = 0.35 + rand() * 0.35;
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(Math.cos(bendAz) * bend * 0.15, trunkM * 0.35, Math.sin(bendAz) * bend * 0.15),
    new THREE.Vector3(Math.cos(bendAz) * bend * 0.55, trunkM * 0.7, Math.sin(bendAz) * bend * 0.55),
    new THREE.Vector3(Math.cos(bendAz) * bend, trunkM, Math.sin(bendAz) * bend),
  ]);
  const rings = hd ? 64 : 36;
  const radial = hd ? 12 : 8;
  const trunk = new THREE.TubeGeometry(curve, rings, 1, radial, false);
  // Taper from a swollen foot, with the leaf-scar rings standing proud.
  {
    const pos = trunk.getAttribute("position") as THREE.BufferAttribute;
    const per = radial + 1;
    const centre = new THREE.Vector3();
    for (let i = 0; i < pos.count; i += 1) {
      const ring = Math.floor(i / per);
      const t = ring / rings;
      curve.getPointAt(t, centre);
      const r =
        0.13 +
        0.07 * Math.exp(-t * 9) +
        0.012 * (ring % 3 === 0 ? 1 : 0) -
        0.02 * t;
      const v = new THREE.Vector3(pos.getX(i), pos.getY(i), pos.getZ(i)).sub(centre);
      v.multiplyScalar(r / Math.max(1e-6, v.length()));
      pos.setXYZ(i, centre.x + v.x, centre.y + v.y, centre.z + v.z);
    }
    trunk.computeVertexNormals();
  }
  const top = curve.getPointAt(1);
  const bark: THREE.BufferGeometry[] = [trunk];
  // Crown shaft: the smooth green-grey sheath the fronds grow from.
  bark.push(limb(top.clone().add(new THREE.Vector3(0, -0.35, 0)), top.clone().add(new THREE.Vector3(0, 0.25, 0)), 0.15, 0.11, radial));

  const fronds = hd ? 16 : 12;
  const steps = hd ? 30 : 18;
  const positions: number[] = [];
  let leaflets = 0;
  const crown = top.clone().add(new THREE.Vector3(0, 0.22, 0));
  for (let f = 0; f < fronds; f += 1) {
    const az = (f / fronds) * Math.PI * 2 + (rand() - 0.5) * 0.3;
    const lift = f % 3 === 0 ? 0.9 : f % 3 === 1 ? 0.45 : 0.15; // young fronds stand up
    const length = 2.1 + rand() * 0.5;
    const out = new THREE.Vector3(Math.cos(az), 0, Math.sin(az));
    const side = new THREE.Vector3().crossVectors(out, UP).normalize();
    const at = (t: number) =>
      crown
        .clone()
        .addScaledVector(out, length * t)
        .addScaledVector(UP, length * (lift * t - (0.55 + (1 - lift) * 0.35) * t * t));
    for (let s = 1; s <= steps; s += 1) {
      const t0 = (s - 1) / steps;
      const t1 = s / steps;
      const p0 = at(t0);
      const p1 = at(t1);
      // The rib.
      const rib = 0.02 * (1 - t0 * 0.7);
      positions.push(
        p0.x + side.x * rib, p0.y, p0.z + side.z * rib,
        p1.x + side.x * rib, p1.y, p1.z + side.z * rib,
        p1.x - side.x * rib, p1.y, p1.z - side.z * rib,
        p0.x + side.x * rib, p0.y, p0.z + side.z * rib,
        p1.x - side.x * rib, p1.y, p1.z - side.z * rib,
        p0.x - side.x * rib, p0.y, p0.z - side.z * rib,
      );
      if (t0 < 0.08) continue;
      // A leaflet each side, swept forward and drooping: long mid-frond,
      // short at the tip, in a shallow V.
      const leaflet = 0.62 * Math.sin(Math.PI * Math.min(1, t0 * 1.05)) + 0.12;
      const tangent = new THREE.Vector3().subVectors(p1, p0).normalize();
      for (const sign of [-1, 1]) {
        const tip = p0
          .clone()
          .addScaledVector(side, sign * leaflet * 0.9)
          .addScaledVector(tangent, leaflet * 0.45)
          .addScaledVector(UP, -leaflet * 0.35);
        // A folded, lance-shaped leaflet: two halves meeting on a raised
        // midrib, widest a third of the way out, rather than one flat sliver.
        const w = hd ? 0.05 : 0.045;
        const root2 = p0.clone().addScaledVector(tangent, w * 2);
        const keel = new THREE.Vector3()
          .lerpVectors(p0, tip, 0.38)
          .addScaledVector(tangent, w * 1.2)
          .addScaledVector(UP, 0.03);
        positions.push(
          p0.x, p0.y, p0.z, keel.x, keel.y, keel.z, tip.x, tip.y, tip.z,
          keel.x, keel.y, keel.z, root2.x, root2.y, root2.z, tip.x, tip.y, tip.z,
        );
        leaflets += 1;
      }
    }
  }
  const foliage = new THREE.BufferGeometry();
  foliage.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  foliage.computeVertexNormals();
  const fb = bounds(foliage);
  paintFoliage(
    foliage,
    new THREE.Color(0x2e5d22),
    new THREE.Color(0x6f9a3a),
    fb.minY,
    fb.top,
    options.seed,
    new THREE.Color(0xa59a4a),
  );
  // Coconuts bunched under the crown.
  const nuts: THREE.BufferGeometry[] = [];
  const count = 4 + Math.floor(rand() * 3);
  for (let i = 0; i < count; i += 1) {
    const a = (i / count) * Math.PI * 2;
    const g = new THREE.SphereGeometry(0.1, hd ? 12 : 8, hd ? 10 : 6);
    g.scale(1, 1.15, 1);
    g.translate(top.x + Math.cos(a) * 0.17, top.y - 0.15 - (i % 2) * 0.08, top.z + Math.sin(a) * 0.17);
    nuts.push(g);
  }
  return {
    species: "palm",
    bark: merge(bark),
    foliage,
    fruit: merge(nuts),
    leafUnits: fronds,
    leafBlades: leaflets,
    heightM: Math.round(Math.max(fb.top, top.y) * 100) / 100,
    radiusM: Math.round(fb.radius * 100) / 100,
  };
}

function cypress(options: TreeOptions): TreeModel {
  const rand = seededRandom(options.seed);
  const hd = options.hd ?? false;
  const trunkM = options.trunkM ?? 1.2;
  const height = trunkM + 5.4 + rand() * 0.8;
  const maxR = 0.62 + rand() * 0.12;
  const bark = merge([limb(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, height * 0.8, 0), 0.14, 0.05, 7)]);
  const leaves: THREE.BufferGeometry[] = [];
  const start = trunkM * 0.55;
  const leafRand = seededRandom(options.seed + 991);
  const blades: number[] = [];
  let bladeCount = 0;
  const spray: LeafSpec = { length: 0.12, width: 0.045, fold: 0.5 };
  const levels = hd ? 18 : 12;
  let units = 0;
  for (let l = 0; l < levels; l += 1) {
    const t = l / (levels - 1);
    const y = start + (height - start) * t;
    // A spindle: full a third of the way up, narrowing to a point.
    const r = maxR * Math.pow(Math.sin(Math.PI * Math.min(1, 0.18 + t * 0.85)), 0.8) + 0.08;
    const around = t > 0.85 ? 1 : 3;
    for (let k = 0; k < around; k += 1) {
      const a = (k / around) * Math.PI * 2 + l * 0.9;
      const off = around === 1 ? 0 : r * 0.35;
      leaves.push(
        cluster(
          new THREE.Vector3(Math.cos(a) * off, y, Math.sin(a) * off),
          r * (around === 1 ? 1 : 0.8),
          hd ? 2 : 1,
          options.seed + l * 7 + k,
          1.35,
        ),
      );
      // Flat sprays of scale leaves standing off the column.
      const sprayR = r * (around === 1 ? 1 : 0.8);
      bladeCount += leafBlades(
        new THREE.Vector3(Math.cos(a) * off, y, Math.sin(a) * off),
        sprayR,
        Math.round((hd ? 120 : 45) * sprayR),
        leafRand,
        spray,
        1.35,
        blades,
      );
      units += 1;
    }
  }
  leaves.push(bladeGeometry(blades));
  const foliage = merge(leaves);
  const fb = bounds(foliage);
  paintFoliage(
    foliage,
    new THREE.Color(0x1d3b1f),
    new THREE.Color(0x46693a),
    fb.minY,
    fb.top,
    options.seed,
  );
  return {
    species: "cypress",
    bark,
    foliage,
    fruit: null,
    leafUnits: units,
    leafBlades: bladeCount,
    heightM: Math.round(fb.top * 100) / 100,
    radiusM: Math.round(fb.radius * 100) / 100,
  };
}

export function buildTree(species: TreeSpecies, options: TreeOptions): TreeModel {
  if (species === "palm") return palm(options);
  if (species === "cypress") return cypress(options);
  return broadleaf(options);
}
