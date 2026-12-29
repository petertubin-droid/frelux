import { describe, expect, it } from "vitest";
import { ringArea, pointInRing, type Pt, type Region } from "../polygon-kernel";
import { roofOutline } from "../roof-parametric";
import {
  ringsOf,
  straightSkeleton,
  type StraightSkeleton,
} from "../straight-skeleton";
import { CGAL_SKELETON_CASES } from "./fixtures/straight-skeleton-cgal";
import type { PresetRoom } from "../preset-document";

const box = (x: number, y: number, w: number, h: number): Region => ({
  outer: [
    { x, y },
    { x: x + w, y },
    { x: x + w, y: y + h },
    { x, y: y + h },
  ],
  holes: [],
});

/** The wavefront time at a point: the plane of the face that holds it. */
function timeAt(skeleton: StraightSkeleton, p: Pt): number | null {
  for (const face of skeleton.faces) {
    if (!pointInRing(p, face.ring)) continue;
    const e = skeleton.edges[face.edge];
    return ((p.x - e.a.x) * e.nx + (p.y - e.a.y) * e.ny) / e.weight;
  }
  return null;
}

const areaOf = (region: Region) => {
  const [outer, ...holes] = ringsOf(region);
  return (
    Math.abs(ringArea(outer)) -
    holes.reduce((s, h) => s + Math.abs(ringArea(h)), 0)
  );
};

/** Every corner of every face sits at the time its own plane gives it. */
function expectContinuous(skeleton: StraightSkeleton) {
  for (const face of skeleton.faces) {
    const e = skeleton.edges[face.edge];
    face.ring.forEach((p, i) => {
      const plane = ((p.x - e.a.x) * e.nx + (p.y - e.a.y) * e.ny) / e.weight;
      expect(Math.abs(plane - face.times[i])).toBeLessThan(1e-3);
    });
  }
}

describe("straight skeleton", () => {
  it("roofs a rectangle with a ridge as long as the length less the width", () => {
    const skeleton = straightSkeleton(box(0, 0, 12, 8));
    expect(skeleton.ok).toBe(true);
    expect(skeleton.faces).toHaveLength(4);
    const level = skeleton.arcs.filter(
      (arc) => Math.abs(arc.ta - arc.tb) < 1e-9,
    );
    expect(level).toHaveLength(1);
    const ridge = level[0];
    expect(
      Math.hypot(ridge.b.x - ridge.a.x, ridge.b.y - ridge.a.y),
    ).toBeCloseTo(4, 9);
    expect(ridge.ta).toBeCloseTo(4, 9);
    expectContinuous(skeleton);
  });

  it("brings a square to one apex at its centre", () => {
    const skeleton = straightSkeleton(box(0, 0, 10, 10));
    expect(skeleton.ok).toBe(true);
    expect(timeAt(skeleton, { x: 5, y: 5.0001 })).toBeCloseTo(5, 3);
    const tops = skeleton.arcs.map((arc) => arc.b);
    for (const top of tops) {
      expect(top.x).toBeCloseTo(5, 9);
      expect(top.y).toBeCloseTo(5, 9);
    }
  });

  it("holds an edge of weight zero still, so the faces beside it rise against it", () => {
    // A gable at each short end: two faces, a ridge the full length.
    const skeleton = straightSkeleton(box(0, 0, 12, 8), [1, 0, 1, 0]);
    expect(skeleton.ok).toBe(true);
    expect(skeleton.faces.map((face) => face.edge).sort()).toEqual([0, 2]);
    const ridge = skeleton.arcs.find(
      (arc) => Math.abs(arc.ta - arc.tb) < 1e-9 && arc.ta > 0,
    )!;
    expect(
      Math.hypot(ridge.b.x - ridge.a.x, ridge.b.y - ridge.a.y),
    ).toBeCloseTo(12, 9);
    for (const face of skeleton.faces)
      expect(Math.abs(ringArea(face.ring))).toBeCloseTo(48, 9);
  });

  it("matches CGAL's straight skeleton at every reference point", () => {
    for (const reference of CGAL_SKELETON_CASES) {
      const [outer, ...holes] = reference.rings.map((ring) =>
        ring.map(([x, y]) => ({ x, y })),
      );
      const skeleton = straightSkeleton({ outer, holes });
      expect(skeleton.ok, reference.name).toBe(true);
      for (const [x, y, time] of reference.samples) {
        const mine = timeAt(skeleton, { x, y });
        expect(mine, `${reference.name} at ${x},${y}`).not.toBeNull();
        expect(
          Math.abs((mine as number) - time),
          `${reference.name} at ${x},${y}`,
        ).toBeLessThan(1e-5);
      }
    }
  });

  it("tiles the outline exactly and stays continuous on 300 random plans", () => {
    let seed = 11;
    const random = () =>
      (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (let k = 0; k < 300; k += 1) {
      const rooms: PresetRoom[] = [];
      const count = 1 + Math.floor(random() * 7);
      for (let i = 0; i < count; i += 1) {
        const w = 2 + Math.round(random() * 16) / 2;
        const h = 2 + Math.round(random() * 16) / 2;
        const prev = rooms[Math.floor(random() * rooms.length)];
        const x = prev
          ? prev.x + Math.round((random() * (prev.w + w) - w) * 2) / 2 + 0.5
          : 0;
        const y = prev
          ? prev.y + Math.round((random() * (prev.h + h) - h) * 2) / 2 + 0.5
          : 0;
        const rotationDeg = random() < 0.2 ? Math.round(random() * 60) : 0;
        rooms.push({
          id: `r${i}`,
          name: `r${i}`,
          spaceType: "bedroom",
          x,
          y,
          w,
          h,
          ceilingM: 3,
          doors: 0,
          windows: 0,
          rotationDeg,
        } as PresetRoom);
      }
      for (const overhang of [0, 750]) {
        const { outline } = roofOutline(rooms, overhang);
        if (!outline) continue;
        const skeleton = straightSkeleton(outline);
        expect(
          skeleton.ok,
          `plan ${k} at ${overhang} mm: ${skeleton.error}`,
        ).toBe(true);
        const faces = skeleton.faces.reduce(
          (s, f) => s + Math.abs(ringArea(f.ring)),
          0,
        );
        expect(Math.abs(faces - areaOf(outline))).toBeLessThan(
          1e-4 * Math.max(1, faces),
        );
        expectContinuous(skeleton);
      }
    }
  });

  it("closes a gap between two collinear walls the same way whichever side it is nudged", () => {
    // A rotated room meets a square one so that two walls lie on one line with
    // a 0.67 m gap between them, and the corners either side of the gap meet
    // at the same instant. CGAL answers this exact case differently from its
    // neighbours nudged 3 mm either way; the roof must not jump like that.
    const rings: [number, number][][] = [
      [
        [5.157773, 2.625589],
        [4.948623, 2.783271],
        [4.854, 4.588],
        [2.704081, 4.475461],
        [2.007, 5.001],
        [1.566136, 4.415895],
        [1.358, 4.405],
        [1.371007, 4.156923],
        [-0.701, 1.407],
        [1.606393, -0.332575],
        [1.646, -1.088],
        [2, -1.06947],
        [2, -5.5],
        [2.484219, -5.5],
        [0.708, -7.694],
        [7.702, -13.358],
        [10, -10.519492],
        [10, -13.5],
        [16.5, -13.5],
        [16.5, -10],
        [10.420571, -10],
        [11.230151, -9],
        [14, -9],
        [14, -2],
        [12, -2],
        [12, 1],
        [10.458206, 1],
        [10.02, 3.483],
      ],
      [
        [4, -2.5],
        [6, -2.5],
        [6, -3.615424],
        [4.798, -2.642],
        [4, -3.627696],
      ],
      [
        [6.5, -4.020343],
        [6.474881, -4],
        [6.5, -4],
      ],
    ];
    const outlineWith = (nudge: number): Region => {
      const [outer, ...holes] = rings.map((ring, r) =>
        ring.map(([x, y], i) => ({
          x: r === 0 && i === 20 ? x + nudge : x,
          y,
        })),
      );
      return { outer, holes };
    };
    const exact = straightSkeleton(outlineWith(0));
    expect(exact.ok, exact.error).toBe(true);
    expectContinuous(exact);
    let seed = 5;
    const random = () =>
      (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    for (const nudge of [-0.003, 0.003]) {
      const near = straightSkeleton(outlineWith(nudge));
      expect(near.ok, near.error).toBe(true);
      for (let s = 0; s < 400; s += 1) {
        const p = { x: random() * 17, y: -14 + random() * 19 };
        const a = timeAt(exact, p);
        const b = timeAt(near, p);
        if (a === null || b === null) continue;
        expect(Math.abs(a - b)).toBeLessThan(0.02);
      }
    }
  });
});
