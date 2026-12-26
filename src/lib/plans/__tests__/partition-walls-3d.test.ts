// Hand-drawn walls in 3D, hand-worked: a 4.0 m wall, 150 mm thick, 3.0 m high.
import { describe, expect, it } from "vitest";
import {
  buildPresetShell,
  partitionWallBoxes,
} from "@/lib/plans/preset-shell-scene";
import {
  addRoom,
  emptyPreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import type { PresetWall } from "@/lib/plans/partition-walls";

const WALLS = { externalThicknessMm: 225, internalThicknessMm: 150 };

function doc(partitions: PresetWall[], ceilingM = 3): PresetDocument {
  let d = emptyPreset("T");
  // A room well away from the walls, so nothing is shared with a room wall.
  d = addRoom(d, { id: "r", name: "Room", x: 20, y: 20, w: 3, h: 3 });
  d = { ...d, rooms: d.rooms.map((r) => ({ ...r, ceilingM, openings: [] })) };
  return { ...d, partitions };
}

const wall = (patch: Partial<PresetWall> = {}): PresetWall => ({
  id: "w1",
  x1: 0,
  y1: 0,
  x2: 4,
  y2: 0,
  ...patch,
});

const volume = (boxes: { w: number; d: number; h: number }[]) =>
  boxes.reduce((sum, b) => sum + b.w * b.d * b.h, 0);

describe("partitionWallBoxes", () => {
  it("a plain wall is one box: 4.0 × 0.15 × 3.0 m = 1.8 m³", () => {
    const d = doc([wall()]);
    const fills: never[] = [];
    const boxes = partitionWallBoxes(
      d,
      d.partitions![0],
      0,
      WALLS,
      fills,
      "NG",
    );
    expect(boxes).toHaveLength(1);
    expect(boxes[0]).toMatchObject({
      kind: "wall",
      x: 0,
      z: -0.075,
      y: 0,
      w: 4,
      d: 0.15,
      h: 3,
    });
    expect(boxes[0].rotY).toBeUndefined();
    expect(volume(boxes)).toBeCloseTo(1.8, 6);
  });

  it("uses the wall's own thickness and height", () => {
    const d = doc([wall({ thicknessMm: 100, heightMm: 1200 })]);
    const boxes = partitionWallBoxes(d, d.partitions![0], 0, WALLS, [], "NG");
    expect(boxes[0]).toMatchObject({ d: 0.1, h: 1.2 });
  });

  it("a 900 × 2100 door at 1.0 m: wall 1.0 m, lintel 0.9 × 0.9 m, wall 2.1 m, and a door leaf", () => {
    const d = doc([
      wall({
        openings: [
          {
            id: "o",
            category: "door",
            widthMm: 900,
            heightMm: 2100,
            offsetMm: 1000,
          },
        ],
      }),
    ]);
    const fills: Parameters<typeof partitionWallBoxes>[4] = [];
    const boxes = partitionWallBoxes(
      d,
      d.partitions![0],
      0,
      WALLS,
      fills,
      "NG",
    );
    const walls = boxes
      .filter((b) => b.kind === "wall")
      .map((b) => b.w)
      .sort();
    expect(walls).toEqual([1, 2.1]);
    const lintel = boxes.find((b) => b.kind === "lintel")!;
    expect(lintel).toMatchObject({ x: 1, w: 0.9, y: 2.1, h: 0.9 });
    // Wall volume: (4 × 3 − 0.9 × 2.1) × 0.15 = 1.5165 m³.
    expect(volume(boxes)).toBeCloseTo(1.5165, 6);
    expect(fills.some((f) => f.kind === "door")).toBe(true);
    expect(fills.every((f) => f.category === "internal_door")).toBe(true);
  });

  it("a 1200 × 1200 window on a 900 sill: wall under the sill, lintel over the head, glass in it", () => {
    const d = doc([
      wall({
        openings: [
          {
            id: "o",
            category: "window",
            widthMm: 1200,
            heightMm: 1200,
            sillMm: 900,
            offsetMm: 1400,
          },
        ],
      }),
    ]);
    const fills: Parameters<typeof partitionWallBoxes>[4] = [];
    const boxes = partitionWallBoxes(
      d,
      d.partitions![0],
      0,
      WALLS,
      fills,
      "NG",
    );
    const under = boxes.find((b) => b.kind === "wall" && b.h === 0.9)!;
    expect(under).toMatchObject({ x: 1.4, w: 1.2, y: 0 });
    expect(boxes.find((b) => b.kind === "lintel")).toMatchObject({
      y: 2.1,
      h: 0.9,
      w: 1.2,
    });
    // (12 − 1.44) × 0.15 = 1.584 m³.
    expect(volume(boxes)).toBeCloseTo(1.584, 6);
    expect(fills.some((f) => f.kind === "glass")).toBe(true);
  });

  it("a plain opening is a hole with nothing in it", () => {
    const d = doc([
      wall({
        openings: [
          {
            id: "o",
            category: "opening",
            widthMm: 900,
            heightMm: 2100,
            offsetMm: 0,
          },
        ],
      }),
    ]);
    const fills: Parameters<typeof partitionWallBoxes>[4] = [];
    partitionWallBoxes(d, d.partitions![0], 0, WALLS, fills, "NG");
    expect(fills).toHaveLength(0);
  });

  it("frameless glass in a drawn wall has glass in its floor and head channels, no jambs", () => {
    const d = doc([
      wall({
        openings: [
          {
            id: "o",
            category: "window",
            widthMm: 2000,
            heightMm: 3000,
            sillMm: 0,
            offsetMm: 1000,
            style: "frameless_tall",
          },
        ],
      }),
    ]);
    const fills: Parameters<typeof partitionWallBoxes>[4] = [];
    partitionWallBoxes(d, d.partitions![0], 0, WALLS, fills, "NG");
    expect(fills.some((f) => f.kind === "glass")).toBe(true);
    // Only the two hidden channels, full width; no jamb or mullion.
    const frames = fills.filter((f) => f.kind === "frame");
    expect(frames).toHaveLength(2);
    expect(frames.every((f) => f.w === 2)).toBe(true);
  });

  it("a wall at 90° is turned: centre on its line, rotY 90", () => {
    const d = doc([wall({ x1: 2, y1: 1, x2: 2, y2: 4 })]);
    const [box] = partitionWallBoxes(d, d.partitions![0], 0, WALLS, [], "NG");
    expect(box.rotY).toBe(90);
    // Centre (2, 2.5); local size 3.0 along × 0.15 across.
    expect(box.x + box.w / 2).toBeCloseTo(2, 6);
    expect(box.z + box.d / 2).toBeCloseTo(2.5, 6);
    expect(box.w).toBe(3);
  });

  it("a wall at 45° keeps its true length: 3 × 4 → 5 m", () => {
    const d = doc([wall({ x1: 0, y1: 0, x2: 3, y2: 4 })]);
    const [box] = partitionWallBoxes(d, d.partitions![0], 0, WALLS, [], "NG");
    expect(box.w).toBe(5);
    expect(box.rotY).toBeCloseTo((Math.atan2(4, 3) * 180) / Math.PI, 2);
    expect(box.x + box.w / 2).toBeCloseTo(1.5, 6);
    expect(box.z + box.d / 2).toBeCloseTo(2, 6);
  });

  it("leaves out a stretch a room wall already builds", () => {
    const d = doc([wall()]);
    const boxes = partitionWallBoxes(d, d.partitions![0], 0, WALLS, [], "NG", [
      [1, 3],
    ]);
    expect(boxes.map((b) => [b.x, b.w])).toEqual([
      [0, 1],
      [3, 1],
    ]);
  });
});

describe("buildPresetShell with drawn walls", () => {
  it("adds drawn walls on their floor, at that floor's height, and counts their openings", () => {
    const d = doc([
      wall({
        openings: [{ id: "o", category: "door", widthMm: 900, offsetMm: 500 }],
      }),
      wall({ id: "w2", floor: 1, x1: 0, y1: 2, x2: 3, y2: 2 }),
    ]);
    const withUpper = {
      ...d,
      rooms: [...d.rooms, { ...d.rooms[0], id: "u", floor: 1 }],
    };
    const shell = buildPresetShell(withUpper, "NG");
    const upper = shell.boxes.filter(
      (b) => b.kind === "wall" && b.z === 1.925 && b.w === 3,
    );
    expect(upper).toHaveLength(1);
    // Ground floor is 3.0 m high, so the upper wall stands on 3.0.
    expect(upper[0].y).toBe(3);
    expect(shell.summary.openings).toBe(1);
  });

  it("a drawing with only drawn walls still builds them", () => {
    const d = { ...emptyPreset("T"), partitions: [wall()] };
    const shell = buildPresetShell(d, "NG");
    expect(shell.boxes.filter((b) => b.kind === "wall")).toHaveLength(1);
  });

  it("a reshaped (curved) wall shows as its pieces", () => {
    const pieces: PresetWall[] = [
      wall({
        id: "a",
        x1: 0,
        y1: 0,
        x2: 1,
        y2: -0.5,
        shape: { group: "g", kind: "curve" },
      }),
      wall({
        id: "b",
        x1: 1,
        y1: -0.5,
        x2: 2,
        y2: 0,
        shape: { group: "g", kind: "curve" },
      }),
    ];
    const shell = buildPresetShell(doc(pieces), "NG");
    expect(shell.boxes.filter((b) => b.kind === "wall" && b.rotY)).toHaveLength(
      2,
    );
  });
});
