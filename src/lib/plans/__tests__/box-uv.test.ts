/** Real-size texture coordinates: a brick is the same size on every wall. */
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { TILE_SIZES, worldBoxUvs } from "@/lib/plans/box-uv";

const uvOf = (w: number, h: number, d: number) =>
  new THREE.BoxGeometry(w, h, d).getAttribute("uv").array;

/** Largest u and v on one face (0 +x, 1 -x, 2 +y, 3 -y, 4 +z, 5 -z). */
const faceMax = (uv: ArrayLike<number>, face: number) => {
  let u = 0;
  let v = 0;
  for (let c = 0; c < 4; c++) {
    const i = (face * 4 + c) * 2;
    u = Math.max(u, uv[i]);
    v = Math.max(v, uv[i + 1]);
  }
  return [u, v];
};

describe("worldBoxUvs", () => {
  it("counts tiles along each face of a wall", () => {
    const size = { w: 3.6, h: 3, d: 0.23 };
    const out = worldBoxUvs(uvOf(3.6, 3, 0.23), size, TILE_SIZES.brick);
    // Front and back run along the width and up the height.
    expect(faceMax(out, 4)[0]).toBeCloseTo(4, 5);
    expect(faceMax(out, 4)[1]).toBeCloseTo(5, 5);
    expect(faceMax(out, 5)).toEqual(faceMax(out, 4));
    // The ends run along the depth.
    expect(faceMax(out, 0)[0]).toBeCloseTo(0.23 / 0.9, 5);
    // The top is laid in plan: width by depth.
    expect(faceMax(out, 2)[0]).toBeCloseTo(4, 5);
    expect(faceMax(out, 2)[1]).toBeCloseTo(0.23 / 0.6, 5);
  });

  it("draws the same brick on a long wall and a short pier", () => {
    const tile = TILE_SIZES.brick;
    const wall = worldBoxUvs(uvOf(12, 3, 0.23), { w: 12, h: 3, d: 0.23 }, tile);
    const pier = worldBoxUvs(uvOf(0.45, 3, 0.45), { w: 0.45, h: 3, d: 0.45 }, tile);
    // Tiles per metre are identical: 1 / 0.9 across, 1 / 0.6 up.
    expect(faceMax(wall, 4)[0] / 12).toBeCloseTo(faceMax(pier, 4)[0] / 0.45, 6);
    expect(faceMax(wall, 4)[1] / 3).toBeCloseTo(faceMax(pier, 4)[1] / 3, 6);
  });

  it("matches three.js corner order, so a rotated box keeps its pattern", () => {
    const base = uvOf(2, 1, 1);
    const out = worldBoxUvs(base, { w: 2, h: 1, d: 1 }, { widthM: 1, heightM: 1 });
    // Same zero corners as the original, only scaled.
    for (let i = 0; i < 48; i++) {
      if (base[i] === 0) expect(out[i]).toBe(0);
      else expect(out[i]).toBeGreaterThan(0);
    }
  });

  it("never returns NaN or Infinity for a zero-size box or a zero tile", () => {
    const out = worldBoxUvs(uvOf(1, 1, 1), { w: 0, h: Number.NaN, d: -1 }, { widthM: 0, heightM: -2 });
    expect(Array.from(out).every(Number.isFinite)).toBe(true);
    expect(Array.from(out).every((v) => v === 0)).toBe(true);
  });

  it("refuses a segmented box rather than scramble it", () => {
    const segmented = new THREE.BoxGeometry(1, 1, 1, 2, 2, 2).getAttribute("uv").array;
    expect(() => worldBoxUvs(segmented, { w: 1, h: 1, d: 1 }, TILE_SIZES.brick)).toThrow();
  });

  it("does not change the input", () => {
    const base = uvOf(3, 2, 1);
    const copy = Array.from(base);
    worldBoxUvs(base, { w: 3, h: 2, d: 1 }, TILE_SIZES.stone);
    expect(Array.from(base)).toEqual(copy);
  });

  it("states real unit sizes for brick, boards and pavers", () => {
    // 215 mm brick + 10 mm joint = 225 mm, four across; 65 + 10 = 75 mm, eight up.
    expect(TILE_SIZES.brick.widthM).toBeCloseTo(0.225 * 4, 6);
    expect(TILE_SIZES.brick.heightM).toBeCloseTo(0.075 * 8, 6);
    // Eight 150 mm boards.
    expect(TILE_SIZES.cladding.widthM).toBeCloseTo(0.15 * 8, 6);
    // Herringbone: an 8 by 8 unit grid of 112.5 mm units.
    expect(TILE_SIZES.interlock.widthM / 8).toBeCloseTo(0.1125, 6);
  });
});
