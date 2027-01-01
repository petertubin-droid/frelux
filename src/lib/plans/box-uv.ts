/**
 * Real-size texture coordinates for a box (2026-12-31).
 *
 * A box's own texture coordinates run 0 to 1 across every face, so one brick
 * pattern stretches over a 12 m wall and squeezes onto a 0.4 m pier. These
 * coordinates count tiles instead: a face 3.6 m long with a 0.9 m tile reads
 * 0 to 4, so a brick is a brick on every wall whatever its length.
 *
 * The face order and corner order are three.js BoxGeometry's with one segment
 * per side: +x, -x, +y, -y, +z, -z, four corners each.
 */
export interface TileSize {
  /** Metres one texture repeat covers across the face. */
  widthM: number;
  /** Metres one texture repeat covers up the face. */
  heightM: number;
}

/**
 * Scale a box's 0..1 texture coordinates to real tile counts.
 *
 * `uv` is the box's own coordinate list (48 numbers). The result is a new
 * list; the input is not changed. Sizes at or below zero leave a face's
 * coordinates at 0, never NaN or Infinity.
 */
export function worldBoxUvs(
  uv: ArrayLike<number>,
  size: { w: number; h: number; d: number },
  tile: TileSize,
): Float32Array {
  if (uv.length !== 48) {
    throw new Error(
      `worldBoxUvs expects a one-segment box (48 values), got ${uv.length}`,
    );
  }
  const safe = (value: number) =>
    Number.isFinite(value) && value > 0 ? value : 0;
  const w = safe(size.w);
  const h = safe(size.h);
  const d = safe(size.d);
  const tw = tile.widthM > 0 ? tile.widthM : 1;
  const th = tile.heightM > 0 ? tile.heightM : 1;
  // Face spans across (u) and up (v): sides run along the depth, top and
  // bottom are laid in plan, front and back run along the width.
  const spans: Array<[number, number]> = [
    [d, h],
    [d, h],
    [w, d],
    [w, d],
    [w, h],
    [w, h],
  ];
  const out = new Float32Array(48);
  for (let face = 0; face < 6; face++) {
    const [su, sv] = spans[face];
    for (let corner = 0; corner < 4; corner++) {
      const i = (face * 4 + corner) * 2;
      out[i] = uv[i] * (su / tw);
      out[i + 1] = uv[i + 1] * (sv / th);
    }
  }
  return out;
}

/** Real tile sizes for each facing the 3D view draws at true scale. */
export const TILE_SIZES = {
  /** Four 215 mm bricks with 10 mm joints across, eight 65 mm courses up. */
  brick: { widthM: 0.9, heightM: 0.6 },
  /** Coursed stone, about 300 to 450 mm pieces. */
  stone: { widthM: 1.2, heightM: 0.9 },
  /** Eight 150 mm boards across, one storey of board up. */
  cladding: { widthM: 1.2, heightM: 2.4 },
  /** Interlocking pavers, about 225 by 112 mm. */
  interlock: { widthM: 0.9, heightM: 0.9 },
  /**
   * Concrete flags about 600 by 200 mm. The paving texture repeats twice per
   * unit, so one unit here is two copies of its three-by-six flag grid.
   */
  paving: { widthM: 3.6, heightM: 2.4 },
  /** Plain render or concrete grain; that texture also repeats twice. */
  plaster: { widthM: 3, heightM: 3 },
  /** Road surface grain. */
  asphalt: { widthM: 4, heightM: 4 },
} as const satisfies Record<string, TileSize>;

/**
 * Real-size texture coordinates for upright wall triangles, such as a gable
 * end. `positions` is a flat [x, y, z] list, three corners per triangle, with
 * y up. Each triangle reads across along the wall it stands in (plan x or z,
 * whichever it runs along) and up in metres of height, both counted in tiles,
 * so a gable's brick courses carry on from the wall below at the same size.
 */
export function wallTriangleUvs(
  positions: ArrayLike<number>,
  tile: TileSize,
): Float32Array {
  const count = Math.floor(positions.length / 3);
  const out = new Float32Array(count * 2);
  const tw = tile.widthM > 0 ? tile.widthM : 1;
  const th = tile.heightM > 0 ? tile.heightM : 1;
  for (let t = 0; t + 2 < count; t += 3) {
    const o = t * 3;
    const e1x = positions[o + 3] - positions[o];
    const e1y = positions[o + 4] - positions[o + 1];
    const e1z = positions[o + 5] - positions[o + 2];
    const e2x = positions[o + 6] - positions[o];
    const e2y = positions[o + 7] - positions[o + 1];
    const e2z = positions[o + 8] - positions[o + 2];
    // Horizontal part of the normal: the wall runs square to it.
    const nx = e1y * e2z - e1z * e2y;
    const nz = e1x * e2y - e1y * e2x;
    const len = Math.hypot(nx, nz);
    // Unit direction along the wall in plan.
    const ax = len > 1e-12 ? -nz / len : 1;
    const az = len > 1e-12 ? nx / len : 0;
    for (let c = 0; c < 3; c++) {
      const i = o + c * 3;
      const along = positions[i] * ax + positions[i + 2] * az;
      out[(t + c) * 2] = Number.isFinite(along) ? along / tw : 0;
      out[(t + c) * 2 + 1] = Number.isFinite(positions[i + 1])
        ? positions[i + 1] / th
        : 0;
    }
  }
  return out;
}
