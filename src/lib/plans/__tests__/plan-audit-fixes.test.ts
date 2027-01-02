/**
 * Regression pins for the Plan Studio audit of 2026-12-15. Each block names
 * the audit item it holds fixed.
 */
import { describe, expect, it } from "vitest";

import {
  PLAN_EDIT_MAX_ROOM_M,
  customPlotFor,
  emptyPreset,
  moveOutlineSegment,
  outlineOf,
  plotFit,
  snapImported,
  stairIssues,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import { wallIssues, type PresetWall } from "../partition-walls";
import { planSheet } from "../plan-sheet";
import { wallDoorSymbol } from "../preset-marks";
import { openingSchedule } from "../preset-document";
import { removeRoomWall, roomWallsOnFloor } from "../room-walls";

function room(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  extra: Partial<PresetRoom> = {},
): PresetRoom {
  return {
    id,
    name: id,
    spaceType: "bedroom",
    x,
    y,
    w,
    h,
    ceilingM: 3,
    doors: 0,
    windows: 0,
    floor: 0,
    openings: [],
    ...extra,
  };
}

function doc(rooms: PresetRoom[], more: Partial<PresetDocument> = {}) {
  return { ...emptyPreset("Audit"), rooms, ...more } as PresetDocument;
}

describe("rotated rooms are measured by their turned footprint (item 17)", () => {
  // A 10 x 2 m room turned 90 degrees stands 2 m wide and 10 m deep.
  const turned = room("long", 0, 0, 10, 2, { rotationDeg: 90 });

  it("fits a plot by the turned extent", () => {
    const plot = {
      widthM: 6,
      depthM: 6,
      frontSetbackM: 0,
      sideSetbackM: 0,
      rearSetbackM: 0,
    };
    const fit = plotFit(doc([turned], { plot }));
    expect(fit).not.toBeNull();
    expect(fit!.fits).toBe(false);
    expect(fit!.overhang.right).toBe(0);
    expect(fit!.overhang.bottom).toBeGreaterThan(3.9);
  });

  it("sizes a custom plot around the turned extent", () => {
    const plot = customPlotFor(doc([turned]));
    expect(plot.depthM).toBeGreaterThan(plot.widthM);
  });
});

describe("an outline edge drag never makes a room past the limit (item 14)", () => {
  it("holds a room at the maximum size", () => {
    const start = doc([room("big", 0, 0, PLAN_EDIT_MAX_ROOM_M - 1, 4)]);
    const outline = outlineOf(start.rooms);
    const right = outline.segments.find(
      (segment) => segment.axis === "vertical" && segment.at > 1,
    )!;
    const next = moveOutlineSegment(start, right, 5, 0);
    expect(next.rooms[0].w).toBeLessThanOrEqual(PLAN_EDIT_MAX_ROOM_M + 1e-9);
  });
  it("lets a hand-drawn hall grow past the 30 m generated-layout limit", () => {
    const start = doc([room("hall", 0, 0, 40, 4)]);
    const outline = outlineOf(start.rooms);
    const right = outline.segments.find(
      (segment) => segment.axis === "vertical" && segment.at > 1,
    )!;
    const next = moveOutlineSegment(start, right, 5, 0);
    expect(next.rooms[0].w).toBe(45);
  });
});

describe("imperial imports keep their inches (item 15)", () => {
  it("leaves a 10 ft 1 in size where it was", () => {
    // Plans store millimetres, so 121 in is saved as 3.073 m and must come
    // back as 3.073, not pulled to the 3.05 m metric grid.
    const value = (10 * 12 + 1) * 0.0254;
    expect(snapImported(value)).toBeCloseTo(value, 3);
    expect(snapImported(3.073)).toBe(3.073);
  });
  it("still snaps metric sizes to the 50 mm grid", () => {
    expect(snapImported(3.0)).toBe(3);
    expect(snapImported(3.013)).toBeCloseTo(3.0, 6);
  });
});

describe("a detached block is a second building, not a hole (item 16)", () => {
  it("draws the detached room as an island", () => {
    const outline = outlineOf([
      room("house", 0, 0, 6, 6),
      room("shed", 10, 0, 3, 3),
    ]);
    expect(outline.islands?.length ?? 0).toBe(1);
    expect(outline.holes ?? []).toHaveLength(0);
  });
  it("still finds a courtyard as a hole", () => {
    const ring = [
      room("n", 0, 0, 9, 3),
      room("s", 0, 6, 9, 3),
      room("w", 0, 3, 3, 3),
      room("e", 6, 3, 3, 3),
    ];
    const outline = outlineOf(ring);
    expect(outline.holes?.length ?? 0).toBe(1);
    expect(outline.islands ?? []).toHaveLength(0);
  });
});

describe("stairs must land on the stair above (item 17b)", () => {
  const stair = (id: string, x: number, floor: number) =>
    room(id, x, 0, 1.2, 4, { spaceType: "staircase", floor });

  it("warns when the stairs only clip one another", () => {
    const issues = stairIssues(doc([stair("down", 0, 0), stair("up", 1.0, 1)]));
    expect(issues.some((issue) => issue.code === "stair-misaligned")).toBe(
      true,
    );
  });
  it("accepts a stair drawn in the same place", () => {
    const issues = stairIssues(doc([stair("down", 0, 0), stair("up", 0, 1)]));
    expect(issues.some((issue) => issue.code === "stair-misaligned")).toBe(
      false,
    );
  });
});

describe("joining rooms keeps counted openings (item 21)", () => {
  it("keeps the count-only room's windows", () => {
    const placed = room("a", 0, 0, 4, 4, {
      openings: [
        {
          id: "w1",
          category: "window",
          wall: "north",
          offsetMm: 1000,
          widthMm: 1200,
          heightMm: 1200,
          count: 1,
        } as never,
      ],
    });
    const counted = room("b", 4, 0, 4, 4, { windows: 2 });
    const before = doc([placed, counted]);
    const windows = (d: PresetDocument) =>
      openingSchedule(d, "NG")
        .filter((group) => group.category === "window")
        .reduce((sum, group) => sum + group.count, 0);
    const wall = roomWallsOnFloor(before, 0).find(
      (item) => item.axis === "vertical",
    )!;
    const result = removeRoomWall(before, wall.key);
    expect(result.reason).toBeNull();
    expect(windows(result.document)).toBe(windows(before));
  });
});

describe("exported doors hang as the board shows them (item 23)", () => {
  const start = { x: 0, y: 0 };
  const east = { x: 1, y: 0 };
  const base = { offsetMm: 1000, widthMm: 900 };

  it("hinges at the start by default and swings to the in side", () => {
    const door = wallDoorSymbol(start, east, base);
    expect(door.hinge.x).toBeCloseTo(1);
    expect(door.far.x).toBeCloseTo(1.9);
    expect(door.tip.y).toBeCloseTo(0.9);
  });
  it("moves the hinge to the far jamb and the leaf to the out side", () => {
    const door = wallDoorSymbol(start, east, {
      ...base,
      hinge: "end",
      swing: "out",
    });
    expect(door.hinge.x).toBeCloseTo(1.9);
    expect(door.far.x).toBeCloseTo(1);
    expect(door.tip.y).toBeCloseTo(-0.9);
  });
  it("draws the chosen hinge and swing on the sheet", () => {
    const wall: PresetWall = {
      id: "p1",
      x1: 1,
      y1: 1,
      x2: 5,
      y2: 1,
      openings: [
        {
          id: "d1",
          category: "door",
          widthMm: 900,
          offsetMm: 500,
          hinge: "end",
          swing: "out",
        },
      ],
    };
    const sheet = planSheet(
      doc([room("hall", 0, 0, 6, 4)], { partitions: [wall] }),
    );
    expect(sheet.svg).toContain('data-wall-door-leaf="end"');
    expect(sheet.svg).toContain('data-wall-door-swing="out"');
  });
});

describe("the export page holds every hand-drawn wall (item 22)", () => {
  it("draws at a smaller scale when a wall runs past the rooms", () => {
    const rooms = [room("hall", 0, 0, 4, 3)];
    const inside = planSheet(doc(rooms));
    const wall: PresetWall = { id: "p1", x1: 2, y1: 1, x2: 28, y2: 1 };
    const wide = planSheet(doc(rooms, { partitions: [wall] }));
    expect(wide.scale).toBeGreaterThan(inside.scale);
  });
});

describe("a wall end past the building is reported (item 24)", () => {
  it("warns when one end leaves the footprint", () => {
    const d = doc([room("hall", 0, 0, 6, 4)], {
      partitions: [{ id: "p1", x1: 3, y1: 1, x2: 9, y2: 1 }],
    });
    expect(wallIssues(d).map((issue) => issue.code)).toContain(
      "wall-past-building",
    );
  });
  it("is quiet for a wall wholly inside", () => {
    const d = doc([room("hall", 0, 0, 6, 4)], {
      partitions: [{ id: "p1", x1: 1, y1: 1, x2: 5, y2: 1 }],
    });
    expect(wallIssues(d).map((issue) => issue.code)).not.toContain(
      "wall-past-building",
    );
  });
});
