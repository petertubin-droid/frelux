/**
 * Two partition walls that sit in line are one wall.
 *
 * A screen drawn in two passes, or a nib that ends where a longer screen
 * begins, is one wall to the person building it: one thickness, one finish, one
 * line in the schedule. These cases pin the join down, including the openings
 * that must not move and the pairs that must be left alone.
 */
import { describe, expect, it } from "vitest";
import {
  WALL_MAX_LENGTH_M,
  WALL_OPENING_NIB_MM,
  joinWallsInLine,
  mergeWallsInLine,
  wallLengthMm,
  wallsInLine,
  type PresetWall,
} from "./partition-walls";
import { emptyPreset, type PresetDocument, type PresetRoom } from "./preset-document";

const room = (over: Partial<PresetRoom> = {}): PresetRoom => ({
  id: "room-1",
  name: "Lounge",
  spaceType: "parlour",
  x: 0,
  y: 0,
  w: 6,
  h: 5,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  ...over,
});

const plan = (
  partitions: PresetWall[],
  over: Partial<PresetDocument> = {},
): PresetDocument => ({
  ...emptyPreset(),
  rooms: [room()],
  partitions,
  ...over,
});

const wall = (over: Partial<PresetWall> = {}): PresetWall => ({
  id: "wall-1",
  x1: 0,
  y1: 2,
  x2: 2,
  y2: 2,
  ...over,
});

describe("wallsInLine", () => {
  it("joins two walls that meet end to end on one line", () => {
    expect(
      wallsInLine(wall(), wall({ id: "wall-2", x1: 2, x2: 4 })),
    ).toBe(true);
  });

  it("joins walls that overlap rather than only touch", () => {
    expect(
      wallsInLine(wall(), wall({ id: "wall-2", x1: 1.5, x2: 4 })),
    ).toBe(true);
  });

  it("leaves a gap alone", () => {
    expect(
      wallsInLine(wall(), wall({ id: "wall-2", x1: 2.5, x2: 4 })),
    ).toBe(false);
  });

  it("leaves a parallel wall on another line alone", () => {
    expect(
      wallsInLine(wall(), wall({ id: "wall-2", x1: 2, x2: 4, y1: 2.5, y2: 2.5 })),
    ).toBe(false);
  });

  it("leaves a wall that turns away alone", () => {
    expect(
      wallsInLine(wall(), wall({ id: "wall-2", x1: 2, y1: 2, x2: 2, y2: 4 })),
    ).toBe(false);
  });

  it("leaves a wall on another floor alone", () => {
    expect(
      wallsInLine(wall(), wall({ id: "wall-2", x1: 2, x2: 4, floor: 1 })),
    ).toBe(false);
  });
});

describe("mergeWallsInLine", () => {
  it("makes one wall of the two halves, as long as both", () => {
    const merged = mergeWallsInLine(wall(), wall({ id: "wall-2", x1: 2, x2: 4 }));
    expect(merged).not.toBeNull();
    expect(merged).toMatchObject({ id: "wall-1", x1: 0, y1: 2, x2: 4, y2: 2 });
    expect(wallLengthMm(merged!)).toBe(4000);
  });

  it("keeps an opening where it sits on the finished run", () => {
    const first = wall();
    const second = wall({
      id: "wall-2",
      x1: 2,
      x2: 4,
      openings: [
        { id: "op-1", category: "door", widthMm: 900, offsetMm: 1000 },
      ],
    });
    const merged = mergeWallsInLine(first, second);
    expect(merged?.openings).toHaveLength(1);
    // 2 m of first wall, then 1 m into the second: 3 m along the run.
    expect(merged?.openings?.[0]).toMatchObject({ offsetMm: 3000, widthMm: 900 });
  });

  it("keeps openings from both halves, each in its own place", () => {
    const first = wall({
      openings: [{ id: "op-a", category: "window", widthMm: 1200, offsetMm: 400 }],
    });
    const second = wall({
      id: "wall-2",
      x1: 2,
      x2: 4,
      openings: [{ id: "op-b", category: "door", widthMm: 900, offsetMm: 500 }],
    });
    const merged = mergeWallsInLine(first, second);
    expect(merged?.openings?.map((opening) => opening.offsetMm)).toEqual([
      400, 2500,
    ]);
  });

  it("holds an opening clear of the end of the joined wall", () => {
    const first = wall();
    const second = wall({
      id: "wall-2",
      x1: 2,
      x2: 4,
      openings: [{ id: "op-1", category: "door", widthMm: 900, offsetMm: 1000 }],
    });
    const merged = mergeWallsInLine(first, second);
    const opening = merged?.openings?.[0];
    expect(opening).toBeDefined();
    expect(
      (opening?.offsetMm ?? 0) + (opening?.widthMm ?? 0),
    ).toBeLessThanOrEqual(4000 - WALL_OPENING_NIB_MM);
  });

  it("joins angled walls that continue one another", () => {
    const first = wall({ x1: 0, y1: 0, x2: 2, y2: 2 });
    const second = wall({ id: "wall-2", x1: 2, y1: 2, x2: 4, y2: 4 });
    const merged = mergeWallsInLine(first, second);
    expect(merged).toMatchObject({ x1: 0, y1: 0, x2: 4, y2: 4 });
  });

  it("refuses a run longer than a wall may be", () => {
    const long = WALL_MAX_LENGTH_M;
    const first = wall({ x1: 0, x2: long });
    const second = wall({ id: "wall-2", x1: long, x2: long + 1 });
    expect(mergeWallsInLine(first, second)).toBeNull();
  });
});

describe("joinWallsInLine", () => {
  it("folds three walls in line into one", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 1.5 }),
      wall({ id: "wall-2", x1: 1.5, x2: 3 }),
      wall({ id: "wall-3", x1: 3, x2: 4.5 }),
    ]);
    const result = joinWallsInLine(document);
    expect(result.document.partitions).toHaveLength(1);
    expect(wallLengthMm(result.document.partitions![0])).toBe(4500);
    expect(result.joined).toHaveLength(2);
    expect(result.refused).toEqual([]);
  });

  it("keeps the run the same length it was: joining is not a measurement", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2 }),
      wall({ id: "wall-2", x1: 2, x2: 4 }),
      wall({ id: "wall-3", x1: 0, y1: 4, x2: 3, y2: 4 }),
    ]);
    const before = (document.partitions ?? []).reduce(
      (total, entry) => total + wallLengthMm(entry),
      0,
    );
    const result = joinWallsInLine(document);
    const after = (result.document.partitions ?? []).reduce(
      (total, entry) => total + wallLengthMm(entry),
      0,
    );
    expect(after).toBe(before);
  });

  it("leaves walls that are not in line exactly as they were", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2 }),
      wall({ id: "wall-2", x1: 3, x2: 5 }),
      wall({ id: "wall-3", x1: 0, y1: 4, x2: 0, y2: 6 }),
    ]);
    const result = joinWallsInLine(document);
    expect(result.joined).toEqual([]);
    expect(result.document.partitions).toHaveLength(3);
  });

  it("refuses to join walls built at different thicknesses", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2, thicknessMm: 115 }),
      wall({ id: "wall-2", x1: 2, x2: 4, thicknessMm: 230 }),
    ]);
    const result = joinWallsInLine(document);
    expect(result.joined).toEqual([]);
    expect(result.document.partitions).toHaveLength(2);
    expect(result.refused).toHaveLength(1);
    expect(result.refused[0].reason).toMatch(/thickness/i);
  });

  it("refuses to join walls built to different heights", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2, heightMm: 3000 }),
      wall({ id: "wall-2", x1: 2, x2: 4, heightMm: 2400 }),
    ]);
    const result = joinWallsInLine(document);
    expect(result.joined).toEqual([]);
    expect(result.refused[0].reason).toMatch(/height/i);
  });

  it("reports a join it cannot make rather than forcing it", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: WALL_MAX_LENGTH_M }),
      wall({ id: "wall-2", x1: WALL_MAX_LENGTH_M, x2: WALL_MAX_LENGTH_M + 1 }),
    ]);
    const result = joinWallsInLine(document);
    expect(result.document.partitions).toHaveLength(2);
    expect(result.refused[0].reason).toMatch(/longer than/i);
  });

  it("changes nothing when there is nothing in line to join", () => {
    const document = plan([wall()]);
    const result = joinWallsInLine(document);
    expect(result.document).toEqual(document);
    expect(result.joined).toEqual([]);
  });
});
