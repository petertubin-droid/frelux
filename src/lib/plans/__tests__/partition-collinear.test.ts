/**
 * A hand-drawn wall along another wall is the same wall.
 *
 * A wall drawn on a room's edge, or over an earlier hand-drawn wall that was
 * not joined to it, used to be priced again on top of the wall already there,
 * and drawn as a second wall. Every stretch is now built, priced and drawn once.
 */
import { describe, expect, it } from "vitest";

import { addWall, wallIssues } from "../partition-walls";
import {
  emptyPreset,
  measuresOf,
  partitionBuiltLengths,
  partitionOwnSpans,
  partitionSharedSpans,
  roomCorners,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import {
  offThicknessRuns,
  partitionHeightDeduction,
  partitionVoidAreaM2,
  planCost,
  planEngineInput,
} from "../plan-costing";
import { planSheet } from "../plan-sheet";

const room = (
  id: string,
  x: number,
  w: number,
  extra: Partial<PresetRoom> = {},
): PresetRoom => ({
  id,
  name: id,
  spaceType: "bedroom",
  x,
  y: 0,
  w,
  h: 8,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor: 0,
  ...extra,
});

/** Two 5 m by 8 m rooms side by side: one 8 m shared wall at x = 5. */
const pair = (): PresetDocument => ({
  ...emptyPreset("Pair"),
  rooms: [room("a", 0, 5), room("b", 5, 5)],
});

/** One 10 m by 8 m room. */
const single = (): PresetDocument => ({
  ...emptyPreset("Single"),
  rooms: [room("a", 0, 10)],
});

const run = (document: PresetDocument) => measuresOf(document).internalWallM;

describe("a wall on a room wall", () => {
  it("adds nothing when drawn exactly over the wall two rooms share", () => {
    const drawn = addWall(pair(), { x: 5, y: 0 }, { x: 5, y: 8 });
    expect(run(drawn)).toBeCloseTo(run(pair()), 6);
    expect(measuresOf(drawn).grossWallAreaM2).toBeCloseTo(
      measuresOf(pair()).grossWallAreaM2,
      6,
    );
    expect(planEngineInput(drawn, "NG").internal_wall_length).toBeCloseTo(
      planEngineInput(pair(), "NG").internal_wall_length,
      6,
    );
  });

  it("adds nothing when drawn along an outside wall", () => {
    const drawn = addWall(single(), { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(run(drawn)).toBeCloseTo(run(single()), 6);
  });

  it("prices only the part that leaves the room wall", () => {
    const across = addWall(single(), { x: 5, y: 0 }, { x: 5, y: 8 });
    expect(run(across) - run(single())).toBeCloseTo(8, 6);
    const wall = { id: "w", x1: 5, y1: 4, x2: 5, y2: 12, floor: 0 };
    const shared = partitionSharedSpans(pair().rooms, [wall]).get("w")!;
    expect(shared).toEqual([[0, 4]]);
    expect(partitionOwnSpans(wall, shared)).toEqual([[4, 8]]);
  });

  it("does the same for the costed figures: no void, no off-block run", () => {
    const low = addWall(
      pair(),
      { x: 5, y: 0 },
      { x: 5, y: 8 },
      { heightMm: 1200, thicknessMm: 225 },
    );
    // The room wall there stands full height and is in the internal block, so
    // the copy drawn over it takes no face off and changes no footing.
    expect(partitionVoidAreaM2(low, 3)).toBe(partitionVoidAreaM2(pair(), 3));
    expect(partitionHeightDeduction(low, 3)).toBe(0);
    expect(offThicknessRuns(low)).toEqual([]);
    expect(planCost(low, "NG")!.grandTotal).toBeCloseTo(
      planCost(pair(), "NG")!.grandTotal!,
      2,
    );
  });

  it("reads a wall along a turned room's edge as that edge", () => {
    const turned = room("t", 0, 4, { rotationDeg: 30 });
    const [a, b] = roomCorners(turned);
    const wall = { id: "w", x1: a.x, y1: a.y, x2: b.x, y2: b.y, floor: 0 };
    const built = partitionBuiltLengths({
      rooms: [turned],
      partitions: [wall],
    });
    expect(built.get("w")).toBeCloseTo(0, 6);
  });

  it("compares walls on their own floor only", () => {
    const wall = { id: "w", x1: 5, y1: 0, x2: 5, y2: 8, floor: 1 };
    expect(partitionSharedSpans(pair().rooms, [wall]).get("w")).toEqual([]);
  });

  it("ignores a wall that only crosses, touches or runs beside a room wall", () => {
    const wall = { id: "w", x1: 0, y1: 4, x2: 10, y2: 4, floor: 0 };
    expect(partitionSharedSpans(pair().rooms, [wall]).get("w")).toEqual([]);
    const parallel = { id: "p", x1: 5.2, y1: 0, x2: 5.2, y2: 8, floor: 0 };
    expect(partitionSharedSpans(pair().rooms, [parallel]).get("p")).toEqual([]);
  });

  it("warns that the stretch is one wall, and only then", () => {
    const drawn = addWall(pair(), { x: 5, y: 0 }, { x: 5, y: 8 });
    const issue = wallIssues(drawn).find(
      (entry) => entry.code === "wall-on-wall",
    );
    expect(issue?.level).toBe("warning");
    expect(issue?.roomIds).toEqual([drawn.partitions![0].id]);
    // Ends touching the outside wall at a point are not a shared stretch.
    expect(
      wallIssues(addWall(single(), { x: 5, y: 0 }, { x: 5, y: 8 })).some(
        (entry) => entry.code === "wall-on-wall",
      ),
    ).toBe(false);
  });
});

describe("a wall over another hand-drawn wall, not joined", () => {
  it("prices the overlap once, keeping the first wall whole", () => {
    const base = single();
    const doc: PresetDocument = {
      ...base,
      partitions: [
        { id: "first", x1: 5, y1: 0, x2: 5, y2: 5, floor: 0, openings: [] },
        { id: "second", x1: 5, y1: 3, x2: 5, y2: 8, floor: 0, openings: [] },
      ],
    };
    // 0 to 5 and 3 to 8 together cover 8 m, not 10.
    expect(run(doc) - run(base)).toBeCloseTo(8, 6);
    const built = partitionBuiltLengths(doc);
    expect(built.get("first")).toBeCloseTo(5, 6);
    expect(built.get("second")).toBeCloseTo(3, 6);
  });

  it("prices an exact copy of a wall at nothing", () => {
    // The draw tool steps a repeat off the first wall, but a pasted or
    // imported plan can still carry a wall twice.
    const doc = addWall(single(), { x: 5, y: 0 }, { x: 5, y: 8 });
    const copy = { ...doc.partitions![0], id: "copy", openings: [] };
    const twice = { ...doc, partitions: [...doc.partitions!, copy] };
    expect(run(twice)).toBeCloseTo(run(doc), 6);
    expect(partitionBuiltLengths(twice).get("copy")).toBeCloseTo(0, 6);
  });
});

describe("drawing", () => {
  it("prints a wall over a room wall as the one room wall", () => {
    const drawn = addWall(pair(), { x: 5, y: 0 }, { x: 5, y: 8 });
    const id = drawn.partitions![0].id;
    expect(planSheet(drawn).svg).not.toContain(`data-wall="${id}"`);
  });

  it("prints only the own stretch of a wall that overlaps another", () => {
    const doc: PresetDocument = {
      ...single(),
      partitions: [
        { id: "first", x1: 5, y1: 0, x2: 5, y2: 5, floor: 0, openings: [] },
        { id: "second", x1: 5, y1: 3, x2: 5, y2: 8, floor: 0, openings: [] },
      ],
    };
    const svg = planSheet(doc).svg;
    expect(svg.match(/data-wall="second"/g)).toHaveLength(1);
    const line = svg.match(/<line data-wall="second"[^>]*>/)![0];
    // Drawn from 5 m along the screen, not from 3 m where the first wall is.
    const first = svg.match(/<line data-wall="first"[^>]*>/)![0];
    expect(line).not.toEqual(first);
  });
});
