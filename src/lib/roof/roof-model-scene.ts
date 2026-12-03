/**
 * Headless geometry for the 3D roof model.
 *
 * Builds the walls and the roof planes of a rectangular building as plain
 * triangles (x along the building length, z across it, y up, origin at the
 * centre of the footprint at ground level), so the scene can be tested without
 * WebGL and the React component only hands the arrays to three.js.
 *
 * The roof planes are the same planes decomposeRoofPlanes measures: gable,
 * hip (ridge on the longer side, pyramid when square), mono-pitch and flat.
 */

export type SceneRoofType = "gable" | "hip" | "mono_pitch" | "flat";

export interface RoofSceneInput {
  lengthM: number;
  widthM: number;
  overhangM: number;
  pitchDeg: number;
  roofType: SceneRoofType;
  eaveHeightM?: number;
}

type V = [number, number, number];

export interface RoofSceneModel {
  /** Flat [x,y,z,...] triangle list for the roof covering. */
  roof: number[];
  /** Flat triangle list for walls and gable ends. */
  walls: number[];
  /** Ridge and hip lines, pairs of points. */
  lines: number[];
  /** Largest extent, for the camera. */
  extentM: number;
  ridgeHeightM: number;
}

const tri = (out: number[], a: V, b: V, c: V) => out.push(...a, ...b, ...c);
const quad = (out: number[], a: V, b: V, c: V, d: V) => {
  tri(out, a, b, c);
  tri(out, a, c, d);
};

export function buildRoofScene(input: RoofSceneInput): RoofSceneModel {
  const L = Math.max(0.1, input.lengthM);
  const W = Math.max(0.1, input.widthM);
  const oh = Math.max(0, input.overhangM);
  const h = Math.max(0.5, input.eaveHeightM ?? 3);
  const pitch = input.roofType === "flat" ? 0 : input.pitchDeg;
  const tan = Math.tan((pitch * Math.PI) / 180);
  const Le = L + 2 * oh;
  const We = W + 2 * oh;
  const x0 = -Le / 2;
  const x1 = Le / 2;
  const z0 = -We / 2;
  const z1 = We / 2;
  const roof: number[] = [];
  const walls: number[] = [];
  const lines: number[] = [];

  // Walls: the footprint box from the ground to the eave.
  const wx = L / 2;
  const wz = W / 2;
  quad(walls, [-wx, 0, -wz], [wx, 0, -wz], [wx, h, -wz], [-wx, h, -wz]);
  quad(walls, [wx, 0, wz], [-wx, 0, wz], [-wx, h, wz], [wx, h, wz]);
  quad(walls, [-wx, 0, wz], [-wx, 0, -wz], [-wx, h, -wz], [-wx, h, wz]);
  quad(walls, [wx, 0, -wz], [wx, 0, wz], [wx, h, wz], [wx, h, -wz]);

  // The eave plane sits at wall-top height at the wall line; the overhang
  // drops below it along the slope, as a real eave does.
  let ridgeHeight = h;
  if (input.roofType === "gable") {
    const rise = (We / 2) * tan;
    const eaveY = h - oh * tan;
    const top = eaveY + rise;
    ridgeHeight = top;
    quad(roof, [x0, eaveY, z0], [x1, eaveY, z0], [x1, top, 0], [x0, top, 0]);
    quad(roof, [x1, eaveY, z1], [x0, eaveY, z1], [x0, top, 0], [x1, top, 0]);
    // Gable end walls up to the underside of the roof at the wall line.
    const gableTop = h + wz * tan;
    tri(walls, [-wx, h, -wz], [-wx, h, wz], [-wx, gableTop, 0]);
    tri(walls, [wx, h, wz], [wx, h, -wz], [wx, gableTop, 0]);
    lines.push(x0, top, 0, x1, top, 0);
  } else if (input.roofType === "hip") {
    const alongX = Le >= We;
    const long = alongX ? Le : We;
    const short = alongX ? We : Le;
    const rise = (short / 2) * tan;
    const eaveY = h - oh * tan;
    const top = eaveY + rise;
    ridgeHeight = top;
    const r = (long - short) / 2;
    // Ridge endpoints on the long axis.
    const p: V = alongX ? [-r, top, 0] : [0, top, -r];
    const q: V = alongX ? [r, top, 0] : [0, top, r];
    const c00: V = [x0, eaveY, z0];
    const c10: V = [x1, eaveY, z0];
    const c11: V = [x1, eaveY, z1];
    const c01: V = [x0, eaveY, z1];
    if (alongX) {
      quad(roof, c00, c10, q, p); // front trapezoid
      quad(roof, c11, c01, p, q); // back trapezoid
      tri(roof, c01, c00, p); // left end
      tri(roof, c10, c11, q); // right end
    } else {
      quad(roof, c10, c11, q, p);
      quad(roof, c01, c00, p, q);
      tri(roof, c00, c10, p);
      tri(roof, c11, c01, q);
    }
    if (r > 0) lines.push(...p, ...q);
    const near = (c: V): V => {
      const dp = Math.hypot(c[0] - p[0], c[2] - p[2]);
      const dq = Math.hypot(c[0] - q[0], c[2] - q[2]);
      return dp <= dq ? p : q;
    };
    for (const c of [c00, c10, c11, c01]) lines.push(...c, ...near(c));
  } else if (input.roofType === "mono_pitch") {
    const eaveY = h - oh * tan;
    const top = eaveY + We * tan;
    ridgeHeight = top;
    quad(roof, [x0, eaveY, z0], [x1, eaveY, z0], [x1, top, z1], [x0, top, z1]);
    // Side walls rise with the slope to the roof underside.
    const highWall = h + W * tan;
    tri(walls, [-wx, h, -wz], [-wx, h, wz], [-wx, highWall, wz]);
    tri(walls, [wx, h, wz], [wx, h, -wz], [wx, highWall, wz]);
    quad(walls, [wx, h, wz], [-wx, h, wz], [-wx, highWall, wz], [wx, highWall, wz]);
  } else {
    quad(roof, [x0, h, z0], [x0, h, z1], [x1, h, z1], [x1, h, z0]);
    ridgeHeight = h;
  }

  return {
    roof,
    walls,
    lines,
    extentM: Math.max(Le, We, ridgeHeight),
    ridgeHeightM: ridgeHeight,
  };
}

/** Sum of the triangle areas in a flat triangle list. */
export function triangleListArea(list: number[]): number {
  let total = 0;
  for (let i = 0; i + 8 < list.length; i += 9) {
    const ax = list[i + 3] - list[i];
    const ay = list[i + 4] - list[i + 1];
    const az = list[i + 5] - list[i + 2];
    const bx = list[i + 6] - list[i];
    const by = list[i + 7] - list[i + 1];
    const bz = list[i + 8] - list[i + 2];
    const cx = ay * bz - az * by;
    const cy = az * bx - ax * bz;
    const cz = ax * by - ay * bx;
    total += Math.hypot(cx, cy, cz) / 2;
  }
  return total;
}
