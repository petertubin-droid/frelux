/**
 * The 3D shell built like a real house: each door and window style made the
 * way it is made, and porches, verandas, sit-outs, balconies and terraces
 * open to the air with posts, beams, balustrades and a step, never walled in.
 * Figures are worked by hand from the drawing.
 */
import { describe, expect, it } from "vitest";
import { emptyPreset, type PresetDocument } from "../preset-document";
import {
  BALUSTER_PITCH_M,
  buildPresetShell,
  COLUMN_M,
  FRAME_M,
  LEAF_M,
  LOUVRE_PITCH_M,
  openEdgesOf,
  STEP_GOING_M,
} from "../preset-shell-scene";
import { isOpenSpace } from "../plan-walls";
import { materialSpec } from "../shell-style";

type Room = PresetDocument["rooms"][number];
type Opening = NonNullable<Room["openings"]>[number];
const room = (over: Partial<Room>): Room =>
  ({
    id: "r",
    name: "Room",
    spaceType: "bedroom",
    x: 0,
    y: 0,
    w: 6,
    h: 4,
    ceilingM: 3,
    doors: 0,
    windows: 0,
    floor: 0,
    ...over,
  }) as Room;
const plan = (rooms: Room[]) =>
  ({ ...emptyPreset("Shell", "NG"), rooms }) as PresetDocument;

/** A one-room house with one opening on its north wall (y = 0). */
const withOne = (opening: Partial<Opening>) =>
  buildPresetShell(
    plan([
      room({
        openings: [
          {
            id: "o",
            category: "window",
            wall: "north",
            offsetMm: 1000,
            widthMm: 1200,
            heightMm: 1200,
            sillMm: 900,
            ...opening,
          } as Opening,
        ],
      }),
    ]),
  ).fills;

const of = (fills: ReturnType<typeof withOne>, kind: string) =>
  fills.filter((f) => f.kind === kind);

describe("windows are made the way each style is made", () => {
  it("splits a 1800 mm casement into three sashes with two mullions and a stay each", () => {
    const fills = withOne({ widthMm: 1800 });
    expect(of(fills, "glass")).toHaveLength(3);
    expect(of(fills, "handle")).toHaveLength(3);
    // Mullions run the full light height between the sashes.
    const lightH = 1.2 - 2 * FRAME_M;
    const mullions = of(fills, "frame").filter(
      (f) =>
        Math.abs(f.w - FRAME_M * 0.8) < 1e-6 && Math.abs(f.h - lightH) < 1e-6,
    );
    expect(mullions).toHaveLength(2);
  });

  it("stands a window on a sill proud of both faces of the wall", () => {
    const [sill] = of(withOne({}), "sill");
    expect(sill).toBeDefined();
    // 40 mm past each jamb, 40 mm deep, right under the opening.
    expect(sill.x).toBeCloseTo(0.96, 3);
    expect(sill.w).toBeCloseTo(1.28, 3);
    expect(sill.y + sill.h).toBeCloseTo(0.9, 3);
    // Deeper than the 225 mm wall it sits in.
    expect(sill.d).toBeGreaterThan(0.225);
  });

  it("puts a slider's two sashes on two tracks", () => {
    const glass = of(withOne({ style: "sliding" }), "glass");
    expect(glass).toHaveLength(2);
    expect(glass[0].z).not.toBeCloseTo(glass[1].z, 3);
    // They overlap by a frame's width where they meet.
    expect(glass[0].x + glass[0].w).toBeGreaterThan(glass[1].x - 2 * FRAME_M);
  });

  it("stacks a louvre's glass blades at 100 mm", () => {
    const glass = of(withOne({ style: "louvre", widthMm: 600 }), "glass");
    // 1200 mm less head and bottom rail leaves 1100 mm: eleven blades.
    expect(glass).toHaveLength(
      Math.floor((1.2 - 2 * FRAME_M) / LOUVRE_PITCH_M + 1e-9),
    );
    const ys = glass.map((g) => g.y).sort((a, b) => a - b);
    expect(ys[1] - ys[0]).toBeCloseTo(LOUVRE_PITCH_M, 3);
  });

  it("glazes a fixed light as one sheet", () => {
    const glass = of(withOne({ style: "fixed" }), "glass");
    expect(glass).toHaveLength(1);
    expect(glass[0].w).toBeCloseTo(1.2 - 2 * FRAME_M, 3);
  });
});

describe("doors are hung the way each style is hung", () => {
  const door = (over: Partial<Opening>) =>
    withOne({
      category: "internal_door",
      widthMm: 900,
      heightMm: 2100,
      sillMm: 0,
      ...over,
    });

  it("gives a single leaf two raised panels and its lever on the latch side", () => {
    const fills = door({});
    const leaves = of(fills, "door").filter((f) => f.d === LEAF_M);
    const panels = of(fills, "door").filter((f) => f.d > LEAF_M);
    expect(leaves).toHaveLength(1);
    expect(panels).toHaveLength(2);
    // Hinged at the start (x = 1.0), so the lever is near the far jamb.
    const lever = of(fills, "handle").find((h) => h.w > 0.1)!;
    expect(lever.x).toBeGreaterThan(1.45);
    expect(lever.y).toBeCloseTo(1.0, 3);
    // Proud of both faces of the leaf.
    expect(lever.d).toBeGreaterThan(LEAF_M + 0.1);
  });

  it("moves the lever when the hinge moves to the other jamb", () => {
    const lever = of(door({ hinge: "end" }), "handle").find((h) => h.w > 0.1)!;
    expect(lever.x + lever.w).toBeLessThan(1.45);
  });

  it("meets a pair of leaves in the middle with a lever on each", () => {
    const fills = door({ style: "double", widthMm: 1500 });
    const leaves = of(fills, "door").filter((f) => f.d === LEAF_M);
    expect(leaves).toHaveLength(2);
    const inner = 1.5 - 2 * FRAME_M;
    expect(leaves[0].w).toBeCloseTo(inner / 2 - 0.002, 3);
    expect(of(fills, "handle").filter((h) => h.w > 0.1)).toHaveLength(2);
  });

  it("glazes a sliding door in two framed panels on two tracks", () => {
    const fills = door({ style: "sliding", widthMm: 1800 });
    expect(of(fills, "door")).toHaveLength(0);
    const glass = of(fills, "glass");
    expect(glass).toHaveLength(2);
    expect(glass[0].z).not.toBeCloseTo(glass[1].z, 3);
  });

  it("folds a bifold into its leaves with one handle", () => {
    const fills = door({ style: "bifold", widthMm: 1800 });
    expect(of(fills, "door").filter((f) => f.d === LEAF_M)).toHaveLength(3);
    expect(of(fills, "handle").filter((h) => h.w > 0.1)).toHaveLength(1);
  });

  it("leaves an archway open: no frame, no leaf", () => {
    expect(door({ style: "archway" })).toHaveLength(0);
  });

  it("gives handles brushed metal and sills a stone finish", () => {
    expect(materialSpec("handle", "render").metalness).toBeGreaterThan(0.5);
    expect(materialSpec("sill", "render").color).not.toBe(
      materialSpec("wall", "render").color,
    );
  });
});

describe("outdoor spaces are open to the air", () => {
  const house = room({ id: "h", spaceType: "living_room" });

  it("counts every outdoor type as open", () => {
    for (const type of ["veranda", "balcony", "sitout", "terrace", "porch"]) {
      expect(isOpenSpace(type)).toBe(true);
    }
    expect(isOpenSpace("bedroom")).toBe(false);
  });

  it("holds a 6 m veranda's roof on three posts and builds no wall round it", () => {
    const veranda = room({ id: "v", spaceType: "veranda", y: 4, h: 2 });
    const shell = buildPresetShell(plan([house, veranda]));
    const posts = shell.boxes.filter((b) => b.kind === "column");
    // Open on the south (6 m: two bays) and both 2 m ends. The corners at
    // the house stand on its wall: posts at x = 0, 3 and 6 along y = 6.
    expect(posts).toHaveLength(3);
    const xs = posts.map((p) => p.x + p.w / 2).sort((a, b) => a - b);
    expect(xs[0]).toBeCloseTo(COLUMN_M / 2, 3);
    expect(xs[1]).toBeCloseTo(3, 3);
    expect(xs[2]).toBeCloseTo(6 - COLUMN_M / 2, 3);
    for (const p of posts) expect(p.z + p.d).toBeCloseTo(6, 3);
    // A beam along each open side.
    expect(
      shell.boxes.filter((b) => b.kind === "lintel" && b.z + b.d > 4.3),
    ).toHaveLength(3);
    // No wall south of the house's own south wall.
    const walls = shell.boxes.filter((b) => b.kind === "wall");
    expect(walls.every((w) => w.z + w.d <= 4 + 0.23)).toBe(true);
    expect(shell.boxes.some((b) => b.kind === "rail")).toBe(false);
  });

  it("walls in neither a porch nor a sit-out, and steps a porch down to the ground", () => {
    const porch = room({
      id: "p",
      spaceType: "porch",
      x: 2,
      y: 4,
      w: 2,
      h: 1.5,
    });
    const shell = buildPresetShell(plan([house, porch]));
    expect(
      shell.boxes
        .filter((b) => b.kind === "wall")
        .every((w) => w.z + w.d <= 4 + 0.23),
    ).toBe(true);
    const steps = shell.boxes.filter((b) => b.kind === "step");
    expect(steps).toHaveLength(1);
    // Along the 2 m front, one going beyond it, below the floor.
    expect(steps[0].w).toBeCloseTo(2, 3);
    expect(steps[0].z).toBeCloseTo(5.5, 3);
    expect(steps[0].d).toBeCloseTo(STEP_GOING_M, 3);
    expect(steps[0].y + steps[0].h).toBeLessThan(0);
    // Posts at its two free corners.
    expect(shell.boxes.filter((b) => b.kind === "column")).toHaveLength(2);
  });

  it("opens a front door placed from the porch through the house wall", () => {
    const porch = room({
      id: "p",
      spaceType: "porch",
      x: 2,
      y: 4,
      w: 2,
      h: 1.5,
      openings: [
        {
          id: "front",
          category: "entrance_door",
          wall: "north",
          offsetMm: 500,
          widthMm: 1000,
          heightMm: 2100,
          sillMm: 0,
        } as Opening,
      ],
    });
    const shell = buildPresetShell(plan([house, porch]));
    expect(
      shell.fills.some(
        (f) => f.category === "entrance_door" && f.kind === "door",
      ),
    ).toBe(true);
    // The house wall at y = 4 has a gap from x = 2.5 to 3.5 at floor level.
    const southWall = shell.boxes.filter(
      (b) =>
        b.kind === "wall" && Math.abs(b.z + b.d / 2 - 4) < 0.01 && b.y < 0.01,
    );
    for (const w of southWall) {
      const overlaps = w.x < 3.5 - 1e-3 && w.x + w.w > 2.5 + 1e-3;
      expect(overlaps).toBe(false);
    }
  });

  it("rails a balcony on an upper floor and puts no posts on it", () => {
    const upper = room({ id: "u", floor: 1 });
    const balcony = room({
      id: "b",
      spaceType: "balcony",
      floor: 1,
      y: 4,
      h: 1.2,
    });
    const shell = buildPresetShell(plan([house, upper, balcony]));
    expect(shell.boxes.some((b) => b.kind === "column")).toBe(false);
    const rails = shell.boxes.filter((b) => b.kind === "rail");
    // Top and bottom rail on three open sides, balusters at 150 mm.
    const tops = rails.filter((r) => r.h === 0.05);
    expect(tops).toHaveLength(3);
    const front = Math.floor(6 / BALUSTER_PITCH_M) - 1;
    expect(rails.length).toBeGreaterThan(front);
    // A metre high, standing on the upper floor.
    const top = tops[0];
    expect(top.y + top.h).toBeCloseTo(3 + 1.0, 3);
  });

  it("finds only the sides that do not meet the house", () => {
    const veranda = room({ id: "v", spaceType: "veranda", y: 4, h: 2 });
    const edges = openEdgesOf(veranda, [house]);
    expect(edges).toHaveLength(3);
    expect(edges.some((e) => !e.vertical && e.at === 4)).toBe(false);
  });
});
