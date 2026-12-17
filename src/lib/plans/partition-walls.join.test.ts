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
  joinWallWithNeighbours,
  joinWallsInLine,
  mergeWallsInLine,
  wallLengthMm,
  wallsInLine,
  type PresetWall,
} from "./partition-walls";
import {
  emptyPreset,
  type PresetDocument,
  type PresetRoom,
} from "./preset-document";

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
    expect(wallsInLine(wall(), wall({ id: "wall-2", x1: 2, x2: 4 }))).toBe(
      true,
    );
  });

  it("joins walls that overlap rather than only touch", () => {
    expect(wallsInLine(wall(), wall({ id: "wall-2", x1: 1.5, x2: 4 }))).toBe(
      true,
    );
  });

  it("leaves a gap alone", () => {
    expect(wallsInLine(wall(), wall({ id: "wall-2", x1: 2.5, x2: 4 }))).toBe(
      false,
    );
  });

  it("leaves a parallel wall on another line alone", () => {
    expect(
      wallsInLine(
        wall(),
        wall({ id: "wall-2", x1: 2, x2: 4, y1: 2.5, y2: 2.5 }),
      ),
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
    const merged = mergeWallsInLine(
      wall(),
      wall({ id: "wall-2", x1: 2, x2: 4 }),
    );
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
    expect(merged?.openings?.[0]).toMatchObject({
      offsetMm: 3000,
      widthMm: 900,
    });
  });

  it("keeps openings from both halves, each in its own place", () => {
    const first = wall({
      openings: [
        { id: "op-a", category: "window", widthMm: 1200, offsetMm: 400 },
      ],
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
      openings: [
        { id: "op-1", category: "door", widthMm: 900, offsetMm: 1000 },
      ],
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

/**
 * The cases a verification pass turned up. Each one is a way the join could be
 * wrong while the happy path still looked right.
 */
describe("joinWallsInLine: walls drawn against each other", () => {
  it("joins two walls drawn in opposite directions", () => {
    // The second wall was dragged from its far end back towards the first.
    const first = wall({ id: "wall-1", x1: 0, x2: 2 });
    const second = wall({ id: "wall-2", x1: 4, x2: 2 });
    const result = joinWallsInLine(plan([first, second]));
    expect(result.document.partitions).toHaveLength(1);
    const merged = result.document.partitions![0];
    expect(wallLengthMm(merged)).toBe(4000);
    expect(Math.min(merged.x1, merged.x2)).toBe(0);
    expect(Math.max(merged.x1, merged.x2)).toBe(4);
  });

  it("keeps an opening's place when its wall was drawn backwards", () => {
    const first = wall({ id: "wall-1", x1: 0, x2: 2 });
    const second = wall({
      id: "wall-2",
      x1: 4,
      x2: 2,
      // 1 m along wall-2 from x 4, so the door spans x 3.0 back to x 2.1.
      // On the finished run from x 0 its near edge is at 2.1 m, not 3.0 m:
      // 3.0 m moved the door its own width along the wall (2026-12-17).
      openings: [
        { id: "op-1", category: "door", widthMm: 900, offsetMm: 1000 },
      ],
    });
    const merged = joinWallsInLine(plan([first, second])).document
      .partitions![0];
    expect(merged.openings?.[0]).toMatchObject({
      offsetMm: 2100,
      widthMm: 900,
    });
  });

  /** The two jambs of an opening on the plan, hinge jamb first. */
  const jambs = (w: PresetWall, id: string) => {
    const opening = (w.openings ?? []).find((entry) => entry.id === id)!;
    const length = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    const at = (mm: number) => ({
      x:
        Math.round((w.x1 + ((w.x2 - w.x1) / length) * (mm / 1000)) * 1000) /
        1000,
      y:
        Math.round((w.y1 + ((w.y2 - w.y1) / length) * (mm / 1000)) * 1000) /
        1000,
    });
    const near = at(opening.offsetMm);
    const far = at(opening.offsetMm + opening.widthMm);
    return opening.hinge === "end"
      ? { hinge: far, latch: near }
      : { hinge: near, latch: far };
  };
  /** Which side of the wall a door's leaf swings to, as a plan direction. */
  const swingSide = (w: PresetWall, id: string) => {
    const opening = (w.openings ?? []).find((entry) => entry.id === id)!;
    const length = Math.hypot(w.x2 - w.x1, w.y2 - w.y1);
    // The board's normal for a wall: (-uy, ux), flipped for "out".
    const nx = -(w.y2 - w.y1) / length;
    const ny = (w.x2 - w.x1) / length;
    const side = opening.swing === "out" ? -1 : 1;
    return { x: Math.sign(nx * side) || 0, y: Math.sign(ny * side) || 0 };
  };

  it("keeps a door on a backwards wall on the same jambs, swinging the same way", () => {
    for (const hinge of ["start", "end"] as const) {
      for (const swing of ["in", "out"] as const) {
        const first = wall({ id: "wall-1", x1: 0, x2: 3 });
        const second = wall({
          id: "wall-2",
          x1: 7,
          x2: 3,
          openings: [
            {
              id: "d",
              category: "door",
              widthMm: 900,
              offsetMm: 1200,
              hinge,
              swing,
            },
          ],
        });
        const merged = joinWallWithNeighbours(plan([first, second]), "wall-1")
          .document.partitions![0];
        expect(merged).toMatchObject({ x1: 0, x2: 7 });
        expect(jambs(merged, "d")).toEqual(jambs(second, "d"));
        expect(swingSide(merged, "d")).toEqual(swingSide(second, "d"));
      }
    }
  });

  it("keeps a backwards first wall's openings in place when it is the one kept", () => {
    const first = wall({
      id: "wall-1",
      x1: 3,
      x2: 0,
      openings: [
        { id: "w", category: "window", widthMm: 1200, offsetMm: 600 },
        {
          id: "d",
          category: "door",
          widthMm: 900,
          offsetMm: 400,
          hinge: "start",
        },
      ].slice(0, 1) as PresetWall["openings"],
    });
    const second = wall({
      id: "wall-2",
      x1: 3,
      x2: 6,
      openings: [
        {
          id: "d",
          category: "door",
          widthMm: 900,
          offsetMm: 1000,
          hinge: "start",
          swing: "in",
        },
      ],
    });
    const merged = joinWallWithNeighbours(plan([first, second]), "wall-1")
      .document.partitions![0];
    // Kept wall-1's direction: from x 6 back to x 0.
    expect(merged).toMatchObject({ x1: 6, x2: 0 });
    expect(jambs(merged, "w")).toEqual(jambs(first, "w"));
    expect(jambs(merged, "d")).toEqual(jambs(second, "d"));
    expect(swingSide(merged, "d")).toEqual(swingSide(second, "d"));
  });

  it("takes the union when one wall already contains the other", () => {
    const first = wall({ id: "wall-1", x1: 0, x2: 4 });
    const second = wall({ id: "wall-2", x1: 1, x2: 2 });
    const result = joinWallsInLine(plan([first, second]));
    expect(result.document.partitions).toHaveLength(1);
    expect(wallLengthMm(result.document.partitions![0])).toBe(4000);
  });

  it("is stable: joining an already joined drawing changes nothing", () => {
    const once = joinWallsInLine(
      plan([
        wall({ id: "wall-1", x1: 0, x2: 2 }),
        wall({ id: "wall-2", x1: 2, x2: 4 }),
      ]),
    ).document;
    const twice = joinWallsInLine(once);
    expect(twice.document).toEqual(once);
    expect(twice.joined).toEqual([]);
  });
});

describe("joinWallsInLine: heights a draughtsman would call the same", () => {
  it("joins a wall with no stated height to one at the room's ceiling", () => {
    // The room's ceiling is 3 m, so an explicit 3000 mm is the same wall.
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2, heightMm: 3000 }),
      wall({ id: "wall-2", x1: 2, x2: 4 }),
    ]);
    const result = joinWallsInLine(document);
    expect(result.joined).toHaveLength(1);
    expect(result.document.partitions).toHaveLength(1);
    expect(result.refused).toEqual([]);
  });

  it("still refuses walls built to genuinely different heights", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2, heightMm: 3000 }),
      wall({ id: "wall-2", x1: 2, x2: 4, heightMm: 2400 }),
    ]);
    const result = joinWallsInLine(document);
    expect(result.joined).toEqual([]);
    expect(result.refused[0].reason).toMatch(/height/i);
  });
});

describe("joinWallsInLine: openings on the finished run", () => {
  it("never leaves an opening hanging into the nib at the end of the wall", () => {
    const first = wall({ id: "wall-1", x1: 0, x2: 1.5 });
    const second = wall({
      id: "wall-2",
      x1: 1.5,
      x2: 3,
      openings: [{ id: "op-1", category: "door", widthMm: 2950, offsetMm: 0 }],
    });
    const merged = joinWallsInLine(plan([first, second])).document
      .partitions![0];
    const lengthMm = wallLengthMm(merged);
    for (const opening of merged.openings ?? []) {
      expect(opening.offsetMm).toBeGreaterThanOrEqual(WALL_OPENING_NIB_MM);
      expect(opening.offsetMm + opening.widthMm).toBeLessThanOrEqual(
        lengthMm - WALL_OPENING_NIB_MM,
      );
    }
  });

  it("keeps everything about an opening except its position", () => {
    const first = wall({ id: "wall-1", x1: 0, x2: 2 });
    const second = wall({
      id: "wall-2",
      x1: 2,
      x2: 4,
      openings: [
        {
          id: "op-1",
          category: "window",
          label: "Awning window",
          widthMm: 1200,
          heightMm: 900,
          sillMm: 1000,
          offsetMm: 500,
        },
      ],
    });
    const merged = joinWallsInLine(plan([first, second])).document
      .partitions![0];
    expect(merged.openings?.[0]).toMatchObject({
      id: "op-1",
      category: "window",
      label: "Awning window",
      widthMm: 1200,
      heightMm: 900,
      sillMm: 1000,
      offsetMm: 2500,
    });
  });
});

describe("joinWallWithNeighbours", () => {
  it("joins the chosen wall and leaves an unrelated pair alone", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2, y1: 2, y2: 2 }),
      wall({ id: "wall-2", x1: 2, x2: 4, y1: 2, y2: 2 }),
      wall({ id: "wall-3", x1: 0, x2: 2, y1: 4, y2: 4 }),
      wall({ id: "wall-4", x1: 2, x2: 4, y1: 4, y2: 4 }),
    ]);
    const result = joinWallWithNeighbours(document, "wall-1");
    expect(result.document.partitions).toHaveLength(3);
    const kept = result.document.partitions!.find(
      (entry) => entry.id === "wall-1",
    );
    expect(wallLengthMm(kept!)).toBe(4000);
    // The unrelated pair on the other line is untouched.
    expect(
      result.document.partitions!.some((entry) => entry.id === "wall-3"),
    ).toBe(true);
    expect(
      result.document.partitions!.some((entry) => entry.id === "wall-4"),
    ).toBe(true);
  });

  it("keeps going through the chosen wall until nothing else meets it", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 1 }),
      wall({ id: "wall-2", x1: 1, x2: 2 }),
      wall({ id: "wall-3", x1: 2, x2: 3 }),
    ]);
    const result = joinWallWithNeighbours(document, "wall-1");
    expect(result.document.partitions).toHaveLength(1);
    expect(wallLengthMm(result.document.partitions![0])).toBe(3000);
  });

  it("changes nothing when the chosen wall has no neighbour in line", () => {
    const document = plan([
      wall({ id: "wall-1", x1: 0, x2: 2 }),
      wall({ id: "wall-2", x1: 3, x2: 5 }),
    ]);
    const result = joinWallWithNeighbours(document, "wall-1");
    expect(result.document).toEqual(document);
    expect(result.joined).toEqual([]);
  });
});
