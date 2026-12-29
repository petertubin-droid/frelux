/**
 * Engine & persistence regression tests for:
 * 1. Empty board auto-save & restore (`studio-autosave.ts`).
 * 2. Standalone walls measured, validated, and costed through Build-to-Roof.
 * 3. Nested rooms (e.g. toilet inside a bedroom) & merged walls counted once
 *    in both axis-aligned and rotated layouts, and never duplicated in `roomWallsOnFloor`.
 */
import { beforeEach, describe, expect, it } from "vitest";
import {
  addRoom,
  emptyPreset,
  internalWallRun,
  measuresOf,
  validatePreset,
} from "@/lib/plans/preset-document";
import { addWall, addWallOpening } from "@/lib/plans/partition-walls";
import { addRoomInside, roomWallsOnFloor } from "@/lib/plans/room-walls";
import { planCost } from "@/lib/plans/plan-costing";
import {
  AUTOSAVE_STORAGE_KEY,
  readAutosaveDraft,
  writeAutosaveDraft,
} from "@/lib/plans/studio-autosave";

describe("studio-autosave empty board persistence", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("saves and restores an explicitly empty board", () => {
    const empty = emptyPreset("Untitled plan", "NG");
    const res = writeAutosaveDraft(
      empty,
      0,
      new Date("2026-12-28T15:00:00.000Z"),
      {
        allowEmpty: true,
      },
    );
    expect(res.ok).toBe(true);
    const restored = readAutosaveDraft();
    expect(restored).not.toBeNull();
    expect(restored!.allowEmpty).toBe(true);
    expect(restored!.document.rooms).toHaveLength(0);
    expect(restored!.document.partitions ?? []).toHaveLength(0);
  });

  it("still ignores legacy empty payloads that do not opt into allowEmpty", () => {
    window.localStorage.setItem(
      AUTOSAVE_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        savedAt: "2026-12-28T15:00:00.000Z",
        floor: 0,
        document: emptyPreset("Untitled plan", "NG"),
      }),
    );
    expect(readAutosaveDraft()).toBeNull();
  });
});

describe("standalone walls measured, validated, and costed", () => {
  it("measures default height, bounding dimensions, and produces no blocking error", () => {
    let doc = emptyPreset("Standalone", "NG");
    doc = addWall(doc, { x: 0, y: 0 }, { x: 6, y: 0 }, { floor: 0 });
    const measures = measuresOf(doc);
    expect(measures.internalWallM).toBeCloseTo(6, 3);
    expect(measures.internalWallAreaM2).toBeCloseTo(18, 3);
    expect(measures.grossWallAreaM2).toBeCloseTo(18, 3);
    expect(measures.widthM).toBeCloseTo(6, 3);

    const issues = validatePreset(doc);
    expect(issues.filter((i) => i.level === "error")).toHaveLength(0);
  });

  it("prices standalone walls with zero rooms via the Build-to-Roof engine", () => {
    let doc = emptyPreset("Wall Only", "NG");
    doc = addWall(
      doc,
      { x: 0, y: 0 },
      { x: 6, y: 0 },
      { floor: 0, heightMm: 3000 },
    );
    const cost = planCost(doc, "NG");
    expect(cost).not.toBeNull();
    expect(cost!.priced).toBe(true);
    expect(cost!.floorAreaM2).toBe(0);
    expect(cost!.grossWallAreaM2).toBeCloseTo(18, 3);
    expect(cost!.grandTotal).not.toBeNull();
    expect(cost!.grandTotal!).toBeGreaterThan(0);
    expect(cost!.blocks).not.toBeNull();
    expect(cost!.blocks!).toBeGreaterThan(0);

    // Adding a plain opening reduces net wall area while keeping the wall costable.
    const wallId = doc.partitions![0].id;
    const withOpening = addWallOpening(doc, wallId, {
      category: "opening",
      widthMm: 1000,
      heightMm: 2000,
      offsetMm: 2000,
    });
    const costWithOpening = planCost(withOpening, "NG");
    expect(costWithOpening).not.toBeNull();
    expect(costWithOpening!.netWallAreaM2).toBeCloseTo(16, 2);
  });
});

describe("nested rooms and merged walls counted once", () => {
  it("counts merged walls once for a toilet tucked inside a bedroom corner", () => {
    let doc = emptyPreset("Nested Ensuite", "NG");
    doc = addRoom(doc, {
      id: "master",
      name: "Master bedroom",
      spaceType: "bedroom",
      x: 0,
      y: 0,
      w: 6,
      h: 5,
    });
    doc = addRoom(doc, {
      id: "toilet",
      name: "Toilet",
      spaceType: "toilet",
      x: 0,
      y: 0,
      w: 2,
      h: 2,
    });
    const m = measuresOf(doc);
    // Floor area follows the outer 6x5 bedroom footprint (30 m2), not 34 m2.
    expect(m.floorAreaM2).toBeCloseTo(30, 3);
    // Outer perimeter is 22 m (flush toilet walls merged into exterior walls).
    expect(m.externalWallM).toBeCloseTo(22, 3);
    // Only the two interior toilet edges (2 m + 2 m = 4 m) count as internal walls.
    expect(m.internalWallM).toBeCloseTo(4, 3);
    // Adding a partition directly along the merged edge never double-counts it.
    const withDup = addWall(doc, { x: 2, y: 0 }, { x: 2, y: 2 }, { floor: 0 });
    expect(measuresOf(withDup).internalWallM).toBeCloseTo(4, 3);
  });

  it("counts rotated nested rooms accurately without cancelling their interior walls", () => {
    let doc = emptyPreset("Rotated Nested", "NG");
    doc = addRoom(doc, {
      id: "master",
      name: "Master",
      spaceType: "bedroom",
      x: 0,
      y: 0,
      w: 6,
      h: 5,
      rotationDeg: 30,
    });
    // Strictly inside master (all 4 edges of 2x2 toilet = 8 m internal wall).
    doc = addRoom(doc, {
      id: "wc-center",
      name: "WC",
      spaceType: "toilet",
      x: 2,
      y: 1.5,
      w: 2,
      h: 2,
      rotationDeg: 30,
    });
    expect(internalWallRun(doc.rooms)).toBeCloseTo(8, 1);

    // Flush with master's corner (2 flush edges on perimeter + 2 interior = 4 m).
    const cornerDoc = addRoomInside(
      addRoom(emptyPreset("Rotated Corner", "NG"), {
        id: "master",
        name: "Master",
        spaceType: "bedroom",
        x: 0,
        y: 0,
        w: 6,
        h: 5,
        rotationDeg: 30,
      }),
      "master",
      { id: "wc", spaceType: "toilet" },
    ).document;
    const wc = cornerDoc.rooms.find((r) => r.id === "wc")!;
    expect(internalWallRun(cornerDoc.rooms)).toBeCloseTo(wc.w + wc.h, 1);
  });

  it("does not emit duplicate RoomWalls when a nested toilet shares an adjacent room wall", () => {
    let doc = emptyPreset("Shared Nested", "NG");
    doc = addRoom(doc, {
      id: "a",
      name: "Living",
      spaceType: "living_room",
      x: 0,
      y: 0,
      w: 6,
      h: 5,
    });
    doc = addRoom(doc, {
      id: "b",
      name: "Dining",
      spaceType: "dining",
      x: 6,
      y: 0,
      w: 4,
      h: 5,
    });
    // Toilet inside Living, flush against the shared wall x = 6.
    doc = addRoom(doc, {
      id: "wc",
      name: "Toilet",
      spaceType: "toilet",
      x: 4,
      y: 0,
      w: 2,
      h: 2,
    });
    const wallsAtX6 = roomWallsOnFloor(doc, 0).filter(
      (wall) => wall.axis === "vertical" && Math.abs(wall.at - 6) < 0.01,
    );
    expect(wallsAtX6).toHaveLength(1);
  });
});
