/**
 * A hand-drawn wall is part of the building, not a sketch on top of it.
 *
 * These cases hold the gaps the first wall release left open: the wall is
 * measured and priced, its doors and windows reach the schedule, it travels
 * with its floor when floors are copied, removed or scaled, it moves with the
 * plan when the plan is pulled back onto the grid, and a drag cannot leave it
 * standing outside the building.
 */
import { describe, expect, it } from "vitest";
import {
  addWall,
  addWallOpening,
  moveWall,
  moveWallEnd,
} from "./partition-walls";
import {
  copyFloor,
  emptyPreset,
  measuresOf,
  measuresOfFloor,
  openingSchedule,
  removeFloor,
  scaleFloorPlan,
  shiftToOrigin,
  type PresetDocument,
  type PresetRoom,
} from "./preset-document";
import { planCost } from "./plan-costing";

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

const firstWall = (document: PresetDocument) => {
  const wall = document.partitions?.[0];
  if (!wall) throw new Error("no wall was drawn");
  return wall;
};

describe("a drawn wall is measured and priced", () => {
  it("adds its run and both faces of its area to the internal walls", () => {
    const bare = plan();
    const walled = addWall(bare, { x: 2, y: 0 }, { x: 2, y: 4 });
    const before = measuresOf(bare);
    const after = measuresOf(walled);
    expect(after.internalWallM).toBeCloseTo(before.internalWallM + 4, 6);
    // 4 m at the 3 m ceiling.
    expect(after.internalWallAreaM2).toBeCloseTo(
      before.internalWallAreaM2 + 12,
      6,
    );
    expect(after.grossWallAreaM2).toBeCloseTo(before.grossWallAreaM2 + 12, 6);
    // The building outline is untouched by a wall inside it.
    expect(after.floorAreaM2).toBe(before.floorAreaM2);
    expect(after.externalWallM).toBe(before.externalWallM);
  });

  it("uses the wall's own height when one is set", () => {
    const walled = addWall(
      plan(),
      { x: 2, y: 0 },
      { x: 2, y: 4 },
      { heightMm: 1200 },
    );
    expect(measuresOf(walled).internalWallAreaM2).toBeCloseTo(
      measuresOf(plan()).internalWallAreaM2 + 4.8,
      6,
    );
  });

  it("counts a wall on the floor it stands on, and only there", () => {
    const twoFloors = plan({
      rooms: [room(), room({ id: "room-2", floor: 1 })],
      storeys: 2,
    });
    const walled = addWall(
      twoFloors,
      { x: 2, y: 0 },
      { x: 2, y: 4 },
      { floor: 1 },
    );
    expect(measuresOfFloor(walled, 0).internalWallM).toBe(
      measuresOfFloor(twoFloors, 0).internalWallM,
    );
    expect(measuresOfFloor(walled, 1).internalWallM).toBeCloseTo(
      measuresOfFloor(twoFloors, 1).internalWallM + 4,
      6,
    );
    expect(measuresOf(walled).internalWallM).toBeCloseTo(
      measuresOf(twoFloors).internalWallM + 4,
      6,
    );
  });

  it("raises the engine's block count when a wall is drawn", () => {
    const bare = planCost(plan(), "NG");
    const walled = planCost(
      addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 }),
      "NG",
    );
    expect(bare?.blocks).toBeGreaterThan(0);
    expect(walled?.blocks ?? 0).toBeGreaterThan(bare?.blocks ?? 0);
    expect(walled?.grossWallAreaM2 ?? 0).toBeGreaterThan(
      bare?.grossWallAreaM2 ?? 0,
    );
  });

  it("schedules a partition's door and window but not a plain opening", () => {
    let document = addWall(
      plan(),
      { x: 2, y: 0 },
      { x: 2, y: 4 },
      { note: "store" },
    );
    const id = firstWall(document).id;
    document = addWallOpening(document, id, { category: "door" });
    document = addWallOpening(document, id, { category: "window" });
    document = addWallOpening(document, id, { category: "opening" });
    const fromWall = openingSchedule(document, "NG").filter((group) =>
      (group.room ?? "").startsWith("Wall"),
    );
    expect(fromWall.map((group) => group.category).sort()).toEqual([
      "internal_door",
      "window",
    ]);
    for (const group of fromWall) {
      expect(group.count).toBe(1);
      expect(group.widthMm).toBeGreaterThan(0);
      expect(group.heightMm).toBeGreaterThan(0);
      expect(group.level).toBe("Floor 1");
    }
  });
});

describe("openings on a drawn wall never share wall", () => {
  it("finds a free place for each new opening, and refuses when the wall is full", () => {
    let document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
    const id = firstWall(document).id;
    for (let i = 0; i < 6; i += 1) {
      document = addWallOpening(document, id, { category: "door" });
    }
    const openings = firstWall(document).openings ?? [];
    // The first door goes in the middle of the 4 m wall, leaving 1.5 m either
    // side: room for one more 900 mm door each side, and no fourth.
    expect(openings).toHaveLength(3);
    const spans = openings
      .map((opening) => [opening.offsetMm, opening.offsetMm + opening.widthMm])
      .sort((a, b) => a[0] - b[0]);
    expect(spans[0][0]).toBeGreaterThanOrEqual(50);
    expect(spans[spans.length - 1][1]).toBeLessThanOrEqual(3950);
    for (let i = 1; i < spans.length; i += 1) {
      expect(spans[i][0]).toBeGreaterThan(spans[i - 1][1]);
    }
  });
});

describe("a drawn wall travels with its floor", () => {
  const twoFloors = () => {
    const document = plan({
      rooms: [room(), room({ id: "room-2", floor: 1 })],
      storeys: 2,
    });
    let walled = addWall(document, { x: 2, y: 0 }, { x: 2, y: 4 });
    walled = addWallOpening(walled, firstWall(walled).id, { category: "door" });
    return walled;
  };

  it("copies a floor's walls and their doors, with fresh ids", () => {
    const document = twoFloors();
    const copied = copyFloor(document, 0, 1);
    const upstairs = (copied.partitions ?? []).filter(
      (wall) => wall.floor === 1,
    );
    expect(upstairs).toHaveLength(1);
    expect(upstairs[0]).toMatchObject({ x1: 2, y1: 0, x2: 2, y2: 4 });
    expect(upstairs[0].id).not.toBe(firstWall(document).id);
    expect(upstairs[0].openings).toHaveLength(1);
    expect(upstairs[0].openings?.[0].id).not.toBe(
      firstWall(document).openings?.[0].id,
    );
    const ids = (copied.partitions ?? []).map((wall) => wall.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("replaces the walls the target floor had, like its rooms", () => {
    let document = twoFloors();
    document = addWall(document, { x: 4, y: 0 }, { x: 4, y: 3 }, { floor: 1 });
    const copied = copyFloor(document, 0, 1);
    const upstairs = (copied.partitions ?? []).filter(
      (wall) => wall.floor === 1,
    );
    expect(upstairs).toHaveLength(1);
    expect(upstairs[0].x1).toBe(2);
  });

  it("removes a floor's walls with it and drops the walls above", () => {
    let document = plan({
      rooms: [
        room(),
        room({ id: "r2", floor: 1 }),
        room({ id: "r3", floor: 2 }),
      ],
      storeys: 3,
    });
    document = addWall(document, { x: 2, y: 0 }, { x: 2, y: 4 }, { floor: 1 });
    document = addWall(document, { x: 3, y: 0 }, { x: 3, y: 4 }, { floor: 2 });
    const removed = removeFloor(document, 1);
    expect(removed.partitions).toHaveLength(1);
    expect(removed.partitions?.[0]).toMatchObject({ x1: 3, floor: 1 });
  });

  it("scales a floor's walls with its rooms and keeps doors on them", () => {
    let document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
    document = addWallOpening(document, firstWall(document).id, {
      category: "door",
    });
    const scaled = scaleFloorPlan(document, 0, 0.5);
    const wall = firstWall(scaled);
    expect(wall).toMatchObject({ x1: 1, y1: 0, x2: 1, y2: 2 });
    const door = wall.openings?.[0];
    expect(door).toBeDefined();
    expect((door?.offsetMm ?? 0) + (door?.widthMm ?? 0)).toBeLessThanOrEqual(
      2000 - 50,
    );
    expect(door?.offsetMm ?? 0).toBeGreaterThanOrEqual(50);
  });

  it("moves with the plan when the plan is pulled back onto the grid", () => {
    const document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
    const offGrid: PresetDocument = {
      ...document,
      rooms: document.rooms.map((entry) => ({
        ...entry,
        x: entry.x - 1,
        y: entry.y - 0.5,
      })),
      partitions: document.partitions?.map((wall) => ({
        ...wall,
        x1: wall.x1 - 1,
        x2: wall.x2 - 1,
        y1: wall.y1 - 0.5,
        y2: wall.y2 - 0.5,
      })),
    };
    const shifted = shiftToOrigin(offGrid);
    expect(shifted.rooms[0]).toMatchObject({ x: 0, y: 0 });
    expect(firstWall(shifted)).toMatchObject({ x1: 2, y1: 0, x2: 2, y2: 4 });
  });
});

describe("a drag keeps a wall on the building", () => {
  it("stops a wall at the outside wall instead of carrying it off the plan", () => {
    const document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
    const id = firstWall(document).id;
    const pushed = moveWall(document, id, 10, 10);
    expect(firstWall(pushed)).toMatchObject({ x1: 6, x2: 6, y1: 1, y2: 5 });
    const pulled = moveWall(document, id, -10, -10);
    expect(firstWall(pulled)).toMatchObject({ x1: 0, x2: 0, y1: 0, y2: 4 });
  });

  it("still moves a wall freely inside the building", () => {
    const document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
    const moved = moveWall(document, firstWall(document).id, 1.5, 0.5);
    expect(firstWall(moved)).toMatchObject({
      x1: 3.5,
      x2: 3.5,
      y1: 0.5,
      y2: 4.5,
    });
  });

  it("holds a dragged end on the outline", () => {
    const document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
    const dragged = moveWallEnd(document, firstWall(document).id, "end", {
      x: 2,
      y: 9,
    });
    expect(firstWall(dragged)).toMatchObject({ x2: 2, y2: 5 });
  });

  it("lets a wall loaded outside the building be brought back", () => {
    const document = addWall(plan(), { x: 2, y: 0 }, { x: 2, y: 4 });
    const outside: PresetDocument = {
      ...document,
      partitions: [{ ...firstWall(document), x1: 9, x2: 9 }],
    };
    const back = moveWall(outside, firstWall(outside).id, -5, 0);
    expect(firstWall(back).x1).toBe(4);
    // ...but not pushed further away.
    expect(moveWall(outside, firstWall(outside).id, 2, 0)).toBe(outside);
  });
});
