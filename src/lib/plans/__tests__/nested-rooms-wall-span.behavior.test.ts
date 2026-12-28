import { describe, expect, it } from "vitest";
import {
  addRoom,
  emptyPreset,
  internalWallRun,
  measuresOf,
  roomContains,
  roomNestedPair,
  validatePreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { addWall, addWallOpening, wallLengthMm } from "@/lib/plans/partition-walls";
import {
  addRoomInside,
  promoteRoomWallToPartition,
  roomWallsOnFloor,
} from "@/lib/plans/room-walls";
import {
  addOpeningInWallSection,
  deleteWallSection,
} from "@/lib/plans/wall-shape";

function masterBedroomDoc(): PresetDocument {
  let doc = emptyPreset("Master Suite");
  doc = addRoom(doc, {
    id: "master",
    name: "Master Bedroom",
    spaceType: "bedroom",
    x: 0,
    y: 0,
    w: 5,
    h: 4.5,
  });
  return doc;
}

describe("rooms inside rooms and shared merged walls", () => {
  it("recognises contained rooms without treating partial overlaps as nested", () => {
    const base = masterBedroomDoc();
    const withEnsuite = addRoom(base, {
      id: "ensuite",
      name: "Ensuite",
      spaceType: "bathroom",
      x: 0,
      y: 0,
      w: 2,
      h: 1.8,
    });
    const outer = withEnsuite.rooms[0];
    const inner = withEnsuite.rooms[1];
    expect(roomContains(outer, inner)).toBe(true);
    expect(roomContains(inner, outer)).toBe(false);
    expect(roomNestedPair(outer, inner)?.inner.id).toBe("ensuite");

    const partial = addRoom(base, {
      id: "clash",
      name: "Clash",
      spaceType: "bedroom",
      x: 3,
      y: 2,
      w: 4,
      h: 4,
    });
    expect(roomNestedPair(partial.rooms[0], partial.rooms[1])).toBeNull();
    expect(validatePreset(partial).some((i) => i.code === "overlap" && i.level === "error")).toBe(true);
  });

  it("adds an inner room flush in the corner and warns without blocking as an overlap error", () => {
    const base = masterBedroomDoc();
    const res = addRoomInside(base, "master", { id: "wc", spaceType: "bathroom" });
    expect(res.newRoomId).toBe("wc");
    expect(res.reason).toBeNull();

    const issues = validatePreset(res.document);
    expect(issues.some((i) => i.code === "overlap")).toBe(false);
    expect(issues.some((i) => i.code === "nested-room" && i.level === "warning")).toBe(true);

    // Outer footprint area is not doubled when an inner room sits inside it.
    expect(measuresOf(res.document).floorAreaM2).toBeCloseTo(22.5, 2);

    // Shared merged walls + inner interior partitions are surfaced on the floor.
    const walls = roomWallsOnFloor(res.document, 0);
    expect(walls.length).toBeGreaterThanOrEqual(4);
    expect(internalWallRun(res.document.rooms)).toBeCloseTo(
      res.document.rooms[1].w + res.document.rooms[1].h,
      2,
    );
  });

  it("promotes a shared room wall to an editable partition without double-counting", () => {
    const base = masterBedroomDoc();
    const nested = addRoomInside(base, "master", { id: "wc", spaceType: "bathroom" }).document;
    const shared = roomWallsOnFloor(nested, 0)[0];
    expect(shared).toBeTruthy();

    const beforeInternal = measuresOf(nested).internalWallM;
    const promoted = promoteRoomWallToPartition(nested, shared.key);
    expect(promoted.wallId).toBeTruthy();
    expect(promoted.reason).toBeNull();

    // Promoting again reuses the same partition wall.
    const again = promoteRoomWallToPartition(promoted.document, shared.key);
    expect(again.wallId).toBe(promoted.wallId);
    expect(again.document.partitions?.length).toBe(1);

    // Material quantities do not double-count the shared wall run.
    expect(measuresOf(promoted.document).internalWallM).toBeCloseTo(beforeInternal, 2);
  });

  it("refuses placing a room inside a space that is too small", () => {
    let doc = emptyPreset("Tiny");
    doc = addRoom(doc, { id: "s", name: "WC", spaceType: "bathroom", x: 0, y: 0, w: 1.5, h: 1.5 });
    const res = addRoomInside(doc, "s");
    expect(res.newRoomId).toBeNull();
    expect(res.reason).toMatch(/too small/i);
  });
});

describe("marking a wall span A to B (delete, openings)", () => {
  function oneWallDoc(len = 6): PresetDocument {
    let doc = masterBedroomDoc();
    doc = addWall(doc, { x: 0, y: 2 }, { x: len, y: 2 });
    return doc;
  }

  it("deletes the marked stretch A to B and keeps remaining wall segments and openings", () => {
    let doc = oneWallDoc(6);
    const wallId = doc.partitions![0].id;
    doc = addWallOpening(doc, wallId, { category: "window", widthMm: 800, offsetMm: 4500 });

    const cut = deleteWallSection(doc, { wallId, fromMm: 1500, toMm: 3000 });
    expect(cut.ok).toBe(true);
    expect(cut.wallIds).toHaveLength(2);

    const [left, right] = cut.document.partitions!;
    expect(wallLengthMm(left)).toBe(1500);
    expect(wallLengthMm(right)).toBe(3000);
    // Right opening shifted cleanly by the cut start (4500 - 3000 = 1500 mm).
    expect(right.openings?.[0].offsetMm).toBe(1500);
  });

  it("refuses to delete a stretch whose cut crosses an existing opening", () => {
    let doc = oneWallDoc(6);
    const wallId = doc.partitions![0].id;
    doc = addWallOpening(doc, wallId, { category: "door", widthMm: 900, offsetMm: 1200 });

    const bad = deleteWallSection(doc, { wallId, fromMm: 1500, toMm: 3000 });
    expect(bad.ok).toBe(false);
    expect(bad.reason).toMatch(/crosses/i);
  });

  it("removes the entire wall when the marked span covers the full length", () => {
    const doc = oneWallDoc(4);
    const wallId = doc.partitions![0].id;
    const cut = deleteWallSection(doc, { wallId, fromMm: 0, toMm: 4000 });
    expect(cut.ok).toBe(true);
    expect(cut.wallIds).toHaveLength(0);
    expect(cut.document.partitions).toHaveLength(0);
  });

  it("adds a door, window or opening centered inside the marked span A to B", () => {
    const doc = oneWallDoc(6);
    const wallId = doc.partitions![0].id;

    const withDoor = addOpeningInWallSection(doc, {
      wallId,
      fromMm: 1000,
      toMm: 2200,
      category: "door",
    });
    expect(withDoor.ok).toBe(true);
    const door = withDoor.document.partitions![0].openings![0];
    expect(door.category).toBe("door");
    expect(door.widthMm).toBe(900);
    expect(door.offsetMm).toBe(1150);

    const tooShort = addOpeningInWallSection(doc, {
      wallId,
      fromMm: 1000,
      toMm: 1150,
      category: "window",
    });
    expect(tooShort.ok).toBe(false);
    expect(tooShort.reason).toMatch(/300 mm/i);
  });
});
