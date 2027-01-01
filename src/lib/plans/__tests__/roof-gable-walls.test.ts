/**
 * Gable walls as built (2027-01-01): the 3D view fills each gable end on the
 * wall line under the verge, up to the roof's underside, facing out. Before,
 * the gable was drawn at the verge with its face turned inward, so from
 * outside the open end showed the underside of the roof.
 */
import { describe, expect, it } from "vitest";
import { buildParametricRoof } from "../roof-parametric";
import { roofModelFromParametric } from "../roof-shell";
import { roofDressing } from "../roof-dressing";
import { wallTriangleUvs } from "../box-uv";
import type { PresetRoom } from "../preset-document";

const room = (
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  spaceType = "living_room",
) =>
  ({
    id,
    name: id,
    spaceType,
    x,
    y,
    w,
    h,
    ceilingM: 3,
    doors: 0,
    windows: 0,
    floor: 0,
  }) as unknown as PresetRoom;

const TAN25 = Math.tan((25 * Math.PI) / 180);
const model = (rooms: PresetRoom[], style: "hip" | "gable", overhangMm = 750) =>
  roofModelFromParametric(
    buildParametricRoof(rooms, { style, pitchDeg: 25, overhangMm }),
    { eaveM: 3 },
  );

const tris = (flat: number[]) => {
  const out: number[][][] = [];
  for (let i = 0; i < flat.length; i += 9)
    out.push([
      flat.slice(i, i + 3),
      flat.slice(i + 3, i + 6),
      flat.slice(i + 6, i + 9),
    ]);
  return out;
};
const normal = ([a, b, c]: number[][]) => {
  const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
  return [
    e1[1] * e2[2] - e1[2] * e2[1],
    e1[2] * e2[0] - e1[0] * e2[2],
    e1[0] * e2[1] - e1[1] * e2[0],
  ];
};
const area = (t: number[][]) => Math.hypot(...normal(t)) / 2;

describe("gable walls in the 3D roof model", () => {
  // 10 m long, 6 m deep: the ridge runs along x, the gables stand at x = 0 and x = 10.
  const rooms = [room("a", 0, 0, 10, 6)];

  it("stands each gable on the wall line, not out at the verge", () => {
    const walls = tris(model(rooms, "gable").gableWalls ?? []);
    expect(walls.length).toBeGreaterThan(0);
    const xs = new Set(walls.flat().map((p) => Math.round(p[0] * 1000) / 1000));
    expect([...xs].sort((a, b) => a - b)).toEqual([0, 10]);
    // Within the wall's own length, never past its corners.
    for (const p of walls.flat()) {
      expect(p[2]).toBeGreaterThanOrEqual(-1e-6);
      expect(p[2]).toBeLessThanOrEqual(6 + 1e-6);
      expect(p[1]).toBeGreaterThanOrEqual(3 - 1e-6);
    }
  });

  it("fills up to the roof's underside: apex at the ridge, corners at the overhang's rise", () => {
    const pts = tris(model(rooms, "gable").gableWalls ?? [])
      .flat()
      .filter((p) => Math.abs(p[0]) < 1e-6);
    const top = Math.max(...pts.map((p) => p[1]));
    expect(top).toBeCloseTo(3 + (3 + 0.75) * TAN25, 2);
    const corner = Math.max(
      ...pts.filter((p) => Math.abs(p[2]) < 1e-6).map((p) => p[1]),
    );
    expect(corner).toBeCloseTo(3 + 0.75 * TAN25, 2);
    // Its area is the pentagon under the roof: a band and a triangle.
    const wallArea = tris(model(rooms, "gable").gableWalls ?? [])
      .filter((t) => t.every((p) => Math.abs(p[0]) < 1e-6))
      .reduce((s, t) => s + area(t), 0);
    expect(wallArea).toBeCloseTo(6 * 0.75 * TAN25 + (6 * 3 * TAN25) / 2, 2);
  });

  it("faces every triangle out of the building", () => {
    for (const t of tris(model(rooms, "gable").gableWalls ?? [])) {
      const n = normal(t);
      const x = t[0][0];
      expect(Math.sign(n[0])).toBe(x < 5 ? -1 : 1);
    }
  });

  it("still fills the gable with no overhang, facing out", () => {
    const walls = tris(model(rooms, "gable", 0).gableWalls ?? []);
    expect(walls.length).toBeGreaterThan(0);
    for (const t of walls)
      expect(Math.sign(normal(t)[0])).toBe(t[0][0] < 5 ? -1 : 1);
  });

  it("fills the gable over an open porch on the porch's front line", () => {
    // A house with an open porch standing out at its gable end.
    const withPorch = [
      room("house", 0, 0, 10, 6),
      room("porch", 10, 0, 2.5, 6, "porch"),
    ];
    const walls = tris(model(withPorch, "gable").gableWalls ?? []).flat();
    expect(walls.some((p) => Math.abs(p[0] - 12.5) < 1e-6 && p[1] > 3.5)).toBe(
      true,
    );
  });

  it("keeps the verge outline, so barge boards still go up the gables", () => {
    const m = model(rooms, "gable");
    expect(m.gables.length).toBeGreaterThan(0);
    const dressing = roofDressing(m, { overhangM: 0.75, groundY: -0.24 });
    expect(JSON.stringify(dressing)).toMatch(/barge|verge/i);
  });

  it("has none on a hipped roof", () => {
    expect(model(rooms, "hip").gableWalls).toBeUndefined();
  });
});

describe("wallTriangleUvs", () => {
  it("counts tiles along the wall and up it, at true size", () => {
    // A triangle in the x = 0 wall, 1.8 m along z and 1.2 m up.
    const uv = wallTriangleUvs([0, 0, 0, 0, 0, 1.8, 0, 1.2, 0], {
      widthM: 0.9,
      heightM: 0.6,
    });
    const us = [uv[0], uv[2], uv[4]].map(Math.abs);
    expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(2, 5);
    expect(uv[5]).toBeCloseTo(2, 5);
  });

  it("never returns NaN for a degenerate triangle", () => {
    const uv = wallTriangleUvs([1, 1, 1, 1, 1, 1, 1, 1, 1], {
      widthM: 0.9,
      heightM: 0.6,
    });
    expect([...uv].every(Number.isFinite)).toBe(true);
  });
});
