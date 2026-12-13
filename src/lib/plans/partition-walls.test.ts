/**
 * What a wall does when it is drawn, dragged, turned and cut.
 *
 * Every case here is a rule the drawing has to keep: the edge you did not touch
 * stays put, a wall cannot become a stub, an opening cannot hang off the end of
 * its wall or eat into its neighbour, and turning a wall holds it to an angle a
 * builder can set out.
 */
import { describe, expect, it } from "vitest";
import {
  WALL_MIN_LENGTH_M,
  WALL_OPENING_MIN_MM,
  WALL_OPENING_NIB_MM,
  addWall,
  addWallOpening,
  clampOpeningOffset,
  defaultOpeningWidthMm,
  distanceToWall,
  findWall,
  fitOpeningsToWall,
  maxOpeningWidthMm,
  moveWall,
  moveWallEnd,
  moveWallOpening,
  openingsOverlap,
  removeWall,
  removeWallOpening,
  rotateWallBy,
  setWallAngle,
  setWallHeight,
  setWallLength,
  setWallOpeningWidth,
  setWallThickness,
  snapWallAngle,
  wallAngleDeg,
  wallAt,
  wallCentre,
  wallIssues,
  wallLengthM,
  wallLengthMm,
  wallThicknessM,
  wallsOnFloor,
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

const plan = (over: Partial<PresetDocument> = {}): PresetDocument => ({
  ...emptyPreset(),
  rooms: [room()],
  ...over,
});

/** The first wall of a plan with one wall drawn across a 6 x 5 room. */
function withWall() {
  const document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
  const wall = document.partitions?.[0];
  if (!wall) throw new Error("no wall was drawn");
  return { document, wall };
}

describe("drawing a wall", () => {
  it("puts a wall where it was drawn, on the drafting grid", () => {
    const document = addWall(
      plan(),
      { x: 1.97, y: 0.02 },
      { x: 2.03, y: 4.01 },
    );
    const wall = document.partitions?.[0];
    expect(wall).toBeDefined();
    // A hand-drawn wall a few millimetres off vertical is squared onto it.
    expect(wall).toMatchObject({ x1: 2, y1: 0, x2: 2, y2: 4 });
    expect(wallLengthM(wall!)).toBeCloseTo(4, 6);
  });

  it("takes the document's internal thickness and its floor", () => {
    const document = addWall(
      plan({ walls: { externalThicknessMm: 230, internalThicknessMm: 150 } }),
      { x: 1, y: 0 },
      { x: 1, y: 3 },
    );
    expect(document.partitions?.[0].thicknessMm).toBe(150);
    expect(wallThicknessM(document, document.partitions![0])).toBeCloseTo(0.15);
    expect(document.partitions?.[0].floor).toBe(0);
  });

  it("refuses a wall shorter than a nib, and says nothing changed", () => {
    const document = plan();
    expect(addWall(document, { x: 1, y: 1 }, { x: 1.2, y: 1 })).toBe(document);
  });

  it("never stacks two walls in the same place", () => {
    const once = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 3 });
    const twice = addWall(once, { x: 2, y: 0 }, { x: 2, y: 3 });
    // A second press has to give something to place, so the newcomer steps
    // aside rather than landing exactly on the first.
    expect(twice.partitions).toHaveLength(2);
    const [first, second] = twice.partitions!;
    expect(second.x1).not.toBe(first.x1);
    expect(wallLengthMm(second)).toBeCloseTo(wallLengthMm(first), 6);
  });

  it("keeps an angled wall on the millimetre rather than bending it to the grid", () => {
    const document = addWall(plan(), { x: 0, y: 0 }, { x: 3, y: 2.333 });
    const wall = document.partitions![0];
    expect(wall.x2).toBe(3);
    expect(wall.y2).toBe(2.333);
  });

  it("gives every wall its own id, even after one is removed", () => {
    let document = addWall(plan(), { x: 1, y: 0 }, { x: 1, y: 3 });
    document = addWall(document, { x: 2, y: 0 }, { x: 2, y: 3 });
    const ids = document.partitions!.map((wall) => wall.id);
    expect(new Set(ids).size).toBe(2);
    document = removeWall(document, ids[0]);
    document = addWall(document, { x: 3, y: 0 }, { x: 3, y: 3 });
    expect(document.partitions).toHaveLength(2);
    expect(new Set(document.partitions!.map((wall) => wall.id)).size).toBe(2);
  });
});

describe("moving a wall", () => {
  it("moves both ends and keeps the length", () => {
    const { document, wall } = withWall();
    const moved = moveWall(document, wall.id, 0.5, 0);
    const next = findWall(moved, wall.id)!;
    expect(next.x1).toBeCloseTo(2.5);
    expect(next.x2).toBeCloseTo(2.5);
    expect(wallLengthM(next)).toBeCloseTo(wallLengthM(wall));
  });

  it("snaps a move to the grid, so a wall lands where a wall can be", () => {
    const { document, wall } = withWall();
    const moved = moveWall(document, wall.id, 0.13, 0);
    expect(findWall(moved, wall.id)!.x1).toBeCloseTo(2.15);
  });

  it("ignores a move too small to register, rather than writing an edit", () => {
    const { document, wall } = withWall();
    expect(moveWall(document, wall.id, 0.01, 0)).toBe(document);
  });

  it("leaves the other end exactly where it was when one end is dragged", () => {
    const { document, wall } = withWall();
    const dragged = moveWallEnd(document, wall.id, "start", { x: 2.5, y: 0.4 });
    const next = findWall(dragged, wall.id)!;
    expect(next.x2).toBeCloseTo(2);
    expect(next.y2).toBeCloseTo(4);
    expect(next.x1).toBeCloseTo(2.5);
    expect(next.y1).toBeCloseTo(0.4);
  });

  it("holds a dragged end at the shortest wall instead of collapsing it", () => {
    const { document, wall } = withWall();
    const dragged = moveWallEnd(document, wall.id, "start", { x: 2, y: 3.99 });
    expect(wallLengthM(findWall(dragged, wall.id)!)).toBeGreaterThanOrEqual(
      WALL_MIN_LENGTH_M - 1e-6,
    );
  });

  it("fits the openings back onto the wall when a drag shortens it", () => {
    const { document, wall } = withWall();
    const withDoor = addWallOpening(document, wall.id, {
      category: "door",
      widthMm: 900,
      offsetMm: 2400,
    });
    const shortened = moveWallEnd(withDoor, wall.id, "end", { x: 2, y: 2.4 });
    const openings = findWall(shortened, wall.id)!.openings ?? [];
    for (const opening of openings) {
      expect(opening.offsetMm + opening.widthMm).toBeLessThanOrEqual(
        wallLengthMm(findWall(shortened, wall.id)!),
      );
    }
  });
});

describe("turning a wall", () => {
  it("holds a turned wall to fifteen degrees", () => {
    expect(snapWallAngle(7)).toBe(0);
    expect(snapWallAngle(8)).toBe(15);
    expect(snapWallAngle(88)).toBe(90);
    expect(snapWallAngle(-7)).toBe(0);
    expect(snapWallAngle(359)).toBe(0);
  });

  it("turns about the centre and keeps the length", () => {
    const { document, wall } = withWall();
    const turned = rotateWallBy(document, wall.id, 90);
    const next = findWall(turned, wall.id)!;
    expect(wallLengthM(next)).toBeCloseTo(4, 3);
    expect(wallCentre(next).x).toBeCloseTo(wallCentre(wall).x, 3);
    expect(wallCentre(next).y).toBeCloseTo(wallCentre(wall).y, 3);
    expect(wallAngleDeg(next)).toBeCloseTo(0, 3);
  });

  it("sets an absolute angle, so two turns of the same wall do not drift", () => {
    const { document, wall } = withWall();
    const once = setWallAngle(document, wall.id, 45);
    const twice = setWallAngle(once, wall.id, 45);
    expect(wallAngleDeg(findWall(twice, wall.id)!)).toBeCloseTo(45, 3);
  });

  it("can be turned off the detents when a drawing needs an odd angle", () => {
    const { document, wall } = withWall();
    const turned = setWallAngle(document, wall.id, 37, { snap: false });
    expect(wallAngleDeg(findWall(turned, wall.id)!)).toBeCloseTo(37, 1);
  });
});

describe("editing a wall", () => {
  it("changes length about the centre", () => {
    const { document, wall } = withWall();
    const longer = setWallLength(document, wall.id, 6);
    const next = findWall(longer, wall.id)!;
    expect(wallLengthM(next)).toBeCloseTo(6);
    expect(wallCentre(next).y).toBeCloseTo(wallCentre(wall).y);
  });

  it("holds a typed length to what a wall can be", () => {
    const { document, wall } = withWall();
    expect(
      wallLengthM(findWall(setWallLength(document, wall.id, 0.1), wall.id)!),
    ).toBeCloseTo(WALL_MIN_LENGTH_M);
    expect(
      wallLengthM(findWall(setWallLength(document, wall.id, 999), wall.id)!),
    ).toBeLessThanOrEqual(30);
  });

  it("clamps thickness to what can be built", () => {
    const { document, wall } = withWall();
    expect(
      findWall(setWallThickness(document, wall.id, 10), wall.id)!.thicknessMm,
    ).toBe(50);
    expect(
      findWall(setWallThickness(document, wall.id, 4000), wall.id)!.thicknessMm,
    ).toBe(1000);
    expect(
      findWall(setWallThickness(document, wall.id, 150), wall.id)!.thicknessMm,
    ).toBe(150);
  });

  it("sets a height, and clears it back to the ceiling", () => {
    const { document, wall } = withWall();
    const tall = setWallHeight(document, wall.id, 2400);
    expect(findWall(tall, wall.id)!.heightMm).toBe(2400);
    const cleared = setWallHeight(tall, wall.id, null);
    expect(findWall(cleared, wall.id)!.heightMm).toBeUndefined();
  });
});

describe("openings in a wall", () => {
  it("centres a new door and sizes it by what it is", () => {
    const { document, wall } = withWall();
    const withDoor = addWallOpening(document, wall.id, { category: "door" });
    const opening = findWall(withDoor, wall.id)!.openings![0];
    expect(opening.widthMm).toBe(defaultOpeningWidthMm("door"));
    // 4000 mm wall, 900 mm door: 1550 each side.
    expect(opening.offsetMm).toBe(1550);
  });

  it("keeps the nibs at each end", () => {
    const { document, wall } = withWall();
    const withDoor = addWallOpening(document, wall.id, {
      category: "window",
      widthMm: 1500,
      offsetMm: 0,
    });
    expect(findWall(withDoor, wall.id)!.openings![0].offsetMm).toBe(
      WALL_OPENING_NIB_MM,
    );
  });

  it("never lets an opening run off the end of its wall", () => {
    const { document, wall } = withWall();
    const withWindow = addWallOpening(document, wall.id, {
      category: "window",
      widthMm: 5000,
    });
    const opening = findWall(withWindow, wall.id)!.openings![0];
    expect(opening.widthMm).toBe(maxOpeningWidthMm(wall));
    expect(opening.offsetMm + opening.widthMm).toBeLessThanOrEqual(
      wallLengthMm(wall),
    );
  });

  it("slides a second opening clear of the first instead of stacking it", () => {
    const { document, wall } = withWall();
    let next = addWallOpening(document, wall.id, {
      category: "door",
      offsetMm: 1000,
    });
    next = addWallOpening(next, wall.id, {
      category: "window",
      offsetMm: 1000,
    });
    const openings = findWall(next, wall.id)!.openings!;
    expect(openings).toHaveLength(2);
    expect(openingsOverlap(openings[0], openings[1])).toBe(false);
  });

  it("refuses a third opening when the wall has no room left", () => {
    let document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 1.2 });
    const wall = document.partitions![0];
    document = addWallOpening(document, wall.id, {
      category: "door",
      widthMm: 900,
    });
    const before = findWall(document, wall.id)!.openings!.length;
    document = addWallOpening(document, wall.id, {
      category: "door",
      widthMm: 900,
    });
    expect(findWall(document, wall.id)!.openings).toHaveLength(before);
  });

  it("moves an opening along the wall and stops at its neighbour", () => {
    const { document, wall } = withWall();
    let next = addWallOpening(document, wall.id, {
      category: "door",
      widthMm: 900,
      offsetMm: 500,
    });
    next = addWallOpening(next, wall.id, {
      category: "window",
      widthMm: 1200,
      offsetMm: 2000,
    });
    const [door, window] = findWall(next, wall.id)!.openings!;
    const pushed = moveWallOpening(next, wall.id, door.id, 1900);
    const moved = findWall(pushed, wall.id)!.openings!.find(
      (o) => o.id === door.id,
    )!;
    expect(openingsOverlap(moved, window)).toBe(false);
  });

  it("widens an opening without letting it eat its neighbour", () => {
    const { document, wall } = withWall();
    let next = addWallOpening(document, wall.id, {
      category: "door",
      offsetMm: 300,
    });
    next = addWallOpening(next, wall.id, {
      category: "window",
      offsetMm: 2000,
    });
    const [door, window] = findWall(next, wall.id)!.openings!;
    const wider = setWallOpeningWidth(next, wall.id, door.id, 1800);
    const openings = findWall(wider, wall.id)!.openings!;
    expect(openings).toHaveLength(2);
    expect(openingsOverlap(openings[0], openings[1])).toBe(false);
    expect(openings.find((o) => o.id === window.id)).toBeDefined();
  });

  it("removes one opening and leaves the other alone", () => {
    const { document, wall } = withWall();
    let next = addWallOpening(document, wall.id, {
      category: "door",
      offsetMm: 300,
    });
    next = addWallOpening(next, wall.id, {
      category: "window",
      offsetMm: 2000,
    });
    const [door, window] = findWall(next, wall.id)!.openings!;
    const after = removeWallOpening(next, wall.id, door.id);
    expect(findWall(after, wall.id)!.openings).toEqual([window]);
  });

  it("drops an opening that cannot fit when the wall is shortened", () => {
    const wall = {
      id: "wall-1",
      x1: 0,
      y1: 0,
      x2: 0,
      y2: 1,
      openings: [
        { id: "o1", category: "door" as const, widthMm: 900, offsetMm: 50 },
      ],
    };
    expect(fitOpeningsToWall({ ...wall, y2: 0.3 }, wall.openings)).toHaveLength(
      0,
    );
    expect(fitOpeningsToWall({ ...wall, y2: 3 }, wall.openings)).toHaveLength(
      1,
    );
  });

  it("returns no room at all when the wall is too short for an opening", () => {
    const short = { id: "w", x1: 0, y1: 0, x2: 0, y2: 0.35 };
    expect(maxOpeningWidthMm(short)).toBeLessThan(WALL_OPENING_MIN_MM);
    expect(
      clampOpeningOffset(short, { widthMm: 900, offsetMm: 0 }, []),
    ).toBeLessThan(0);
  });
});

describe("finding and checking walls", () => {
  it("picks the wall under the pointer, and only within reach", () => {
    const { document, wall } = withWall();
    const walls = document.partitions!;
    expect(wallAt(walls, { x: 2.1, y: 2 }, 0.2)?.id).toBe(wall.id);
    expect(wallAt(walls, { x: 3, y: 2 }, 0.2)).toBeNull();
    expect(distanceToWall(wall, { x: 2.5, y: 2 })).toBeCloseTo(0.5);
  });

  it("says which floor a wall is on", () => {
    let document = addWall(plan(), { x: 1, y: 0 }, { x: 1, y: 3 });
    document = addWall(document, { x: 2, y: 0 }, { x: 2, y: 3 }, { floor: 1 });
    expect(wallsOnFloor(document, 0)).toHaveLength(1);
    expect(wallsOnFloor(document, 1)).toHaveLength(1);
  });

  it("reports a wall left outside the building", () => {
    const document = addWall(plan(), { x: 20, y: 20 }, { x: 20, y: 24 });
    expect(wallIssues(document).map((issue) => issue.code)).toContain(
      "wall-outside",
    );
  });

  it("reports openings that share a piece of wall", () => {
    const { document, wall } = withWall();
    const broken: PresetDocument = {
      ...document,
      partitions: [
        {
          ...wall,
          openings: [
            { id: "a", category: "door", widthMm: 900, offsetMm: 1000 },
            { id: "b", category: "door", widthMm: 900, offsetMm: 1500 },
          ],
        },
      ],
    };
    expect(wallIssues(broken).map((issue) => issue.code)).toContain(
      "wall-opening-overlap",
    );
  });

  it("reports nothing for a sound drawing", () => {
    const { document, wall } = withWall();
    const withDoor = addWallOpening(document, wall.id, { category: "door" });
    expect(wallIssues(withDoor)).toEqual([]);
  });
});

describe("walls on the printed sheet", () => {
  it("prints a wall and cuts its opening through the poche", async () => {
    const { planSheet } = await import("./plan-sheet");
    const drawn = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
    const withDoor = addWallOpening(drawn, drawn.partitions![0].id, {
      category: "door",
      widthMm: 900,
    });
    const sheet = planSheet(withDoor);
    const wall = withDoor.partitions![0];
    expect(sheet.svg).toContain(`data-wall="${wall.id}"`);
    expect(sheet.svg).toContain(`data-wall-opening="${wall.openings![0].id}"`);
    // The opening is drawn as a cut wider than the wall it goes through.
    const cut = sheet.svg.match(
      new RegExp(
        `data-wall-opening="${wall.openings![0].id}"[^>]*stroke-width="([\\d.]+)"`,
      ),
    );
    expect(Number(cut?.[1])).toBeGreaterThan(0.1);
  });
});
