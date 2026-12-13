import { describe, expect, it } from "vitest";

import {
  FURNITURE_CATALOGUE,
  addFurniture,
  carryFurnitureWithRoom,
  doorClearance,
  duplicateFurniture,
  furnitureFootprint,
  furnitureInRoom,
  furnitureIssues,
  furnitureLabelFor,
  furnitureName,
  furnitureOnFloor,
  furnitureSizeFor,
  furnitureSymbol,
  moveFurniture,
  nudgeFurniture,
  parseFurniture,
  removeFurniture,
  rotateFurniture,
  updateFurniture,
  withoutRoomFurniture,
} from "@/lib/plans/furniture";
import {
  emptyPreset,
  measuresOf,
  openingSchedule,
  parsePreset,
  removeFloor,
  scaleFloorPlan,
  serializePreset,
  setRoomRect,
  shiftToOrigin,
  validatePreset,
  type PresetDocument,
  type PresetRoom,
} from "@/lib/plans/preset-document";

const room = (over: Partial<PresetRoom> = {}): PresetRoom => ({
  id: "bed",
  name: "Bedroom",
  spaceType: "bedroom" as PresetRoom["spaceType"],
  x: 0,
  y: 0,
  w: 4,
  h: 4,
  ceilingM: 3,
  doors: 0,
  windows: 0,
  floor: 0,
  openings: [],
  ...over,
});

const doc = (
  rooms: PresetRoom[],
  over: Partial<PresetDocument> = {},
): PresetDocument => ({
  ...emptyPreset("Furnished", "NG"),
  rooms,
  ...over,
});

describe("furniture catalogue", () => {
  it("has a unique kind, a name and a real size for every piece", () => {
    const kinds = new Set(FURNITURE_CATALOGUE.map((spec) => spec.kind));
    expect(kinds.size).toBe(FURNITURE_CATALOGUE.length);
    for (const spec of FURNITURE_CATALOGUE) {
      expect(spec.label.length).toBeGreaterThan(1);
      expect(spec.w).toBeGreaterThanOrEqual(0.2);
      expect(spec.h).toBeGreaterThanOrEqual(0.2);
      expect(spec.w).toBeLessThanOrEqual(6);
      expect(
        furnitureSymbol({ kind: spec.kind, w: spec.w, h: spec.h }),
      ).toBeInstanceOf(Array);
    }
  });

  it("sizes and names beds in North America's inch sizes, metric elsewhere", () => {
    expect(furnitureSizeFor("bed_queen", "US")).toEqual({ w: 1.52, h: 2.03 });
    expect(furnitureSizeFor("bed_queen", "NG")).toEqual({ w: 1.5, h: 2.0 });
    expect(furnitureLabelFor("bed_single", "CA")).toBe("Twin bed");
    expect(furnitureLabelFor("bed_single", "GB")).toBe("Single bed");
    expect(furnitureSizeFor("sofa_3", "US")).toEqual(
      furnitureSizeFor("sofa_3", "DE"),
    );
  });
});

describe("placing and editing furniture", () => {
  it("centres a new piece in the chosen room, on that room's floor, on the grid", () => {
    const upstairs = room({ id: "up", floor: 1, x: 1, y: 1 });
    const { document, id } = addFurniture(
      doc([room(), upstairs]),
      "bed_double",
      {
        roomId: "up",
      },
    );
    const item = document.furniture!.find((entry) => entry.id === id)!;
    expect(item.floor).toBe(1);
    const centreX = item.x + item.w / 2;
    expect(centreX).toBeCloseTo(3, 1);
    expect(Math.round(item.x / 0.05) * 0.05).toBeCloseTo(item.x, 6);
    expect(furnitureOnFloor(document, 1)).toHaveLength(1);
    expect(furnitureOnFloor(document, 0)).toHaveLength(0);
  });

  it("turns a piece that only fits its room the other way", () => {
    const corridor = room({
      id: "c",
      w: 2.6,
      h: 1.2,
      spaceType: "corridor" as PresetRoom["spaceType"],
    });
    const { document, id } = addFurniture(doc([corridor]), "bookshelf", {
      roomId: "c",
    });
    expect(document.furniture![0].rotationDeg).toBeUndefined();
    const narrow = room({ id: "n", w: 1.2, h: 3 });
    const placed = addFurniture(doc([narrow]), "sofa_3", { roomId: "n" });
    expect(placed.document.furniture![0].rotationDeg).toBe(90);
    expect(id).toMatch(/^furniture-/);
  });

  it("moves, nudges, turns, resizes, renames, copies and removes", () => {
    const added = addFurniture(doc([room()]), "armchair", {
      roomId: "bed",
    });
    let document = added.document;
    const id = added.id;
    document = moveFurniture(document, id, 0.52, 0.48);
    expect(document.furniture![0]).toMatchObject({ x: 0.5, y: 0.5 });
    document = nudgeFurniture(document, id, 0.05, 0);
    expect(document.furniture![0].x).toBeCloseTo(0.55);
    document = rotateFurniture(document, id);
    document = rotateFurniture(document, id, 270);
    expect(document.furniture![0].rotationDeg).toBeUndefined();
    document = rotateFurniture(document, id, -90);
    expect(document.furniture![0].rotationDeg).toBe(270);
    document = updateFurniture(document, id, {
      w: 50,
      h: 0.01,
      label: "  Reading chair  ",
    });
    expect(document.furniture![0]).toMatchObject({
      w: 6,
      h: 0.2,
      label: "Reading chair",
    });
    document = updateFurniture(document, id, { label: "" });
    expect(document.furniture![0].label).toBeUndefined();
    const copied = duplicateFurniture(document, id);
    expect(copied.document.furniture).toHaveLength(2);
    expect(copied.id).not.toBe(id);
    document = removeFurniture(copied.document, id);
    expect(document.furniture!.map((item) => item.id)).toEqual([copied.id]);
    // Unknown ids change nothing.
    expect(removeFurniture(document, "nope")).toBe(document);
  });

  it("turns the footprint about the piece's centre", () => {
    const item = {
      id: "f",
      kind: "bed_king" as const,
      x: 1,
      y: 1,
      w: 1.8,
      h: 2,
      rotationDeg: 90 as const,
    };
    expect(furnitureFootprint(item)).toEqual({ x: 0.9, y: 1.1, w: 2, h: 1.8 });
  });
});

describe("furniture moves with its room and the plan", () => {
  it("carries a room's furniture when the room is moved, not when it is resized", () => {
    const start = addFurniture(
      doc([room(), room({ id: "next", x: 4 })]),
      "bed_double",
      { roomId: "bed" },
    ).document;
    const moved = setRoomRect(start, "bed", { x: 0, y: 5 });
    const carried = carryFurnitureWithRoom(start, moved, "bed");
    expect(carried.furniture![0].y - start.furniture![0].y).toBeCloseTo(5);
    const resized = setRoomRect(start, "bed", { w: 5 });
    expect(carryFurnitureWithRoom(start, resized, "bed").furniture).toEqual(
      start.furniture,
    );
  });

  it("goes with the plan when the plan is shifted back onto the origin or scaled", () => {
    const start = addFurniture(doc([room({ x: -1, y: -2 })]), "wardrobe", {
      roomId: "bed",
    }).document;
    const shifted = shiftToOrigin(start);
    expect(shifted.furniture![0].x - start.furniture![0].x).toBeCloseTo(1);
    expect(shifted.furniture![0].y - start.furniture![0].y).toBeCloseTo(2);
    const base = addFurniture(doc([room()]), "wardrobe", {
      roomId: "bed",
    }).document;
    const scaled = scaleFloorPlan(base, 0, 1.5);
    const before = base.furniture![0];
    const after = scaled.furniture![0];
    expect(after.w).toBe(before.w);
    expect(after.x + after.w / 2).toBeCloseTo(
      (before.x + before.w / 2) * 1.5,
      1,
    );
  });

  it("drops a removed floor's furniture and moves the floors above down", () => {
    let plan = doc(
      [room(), room({ id: "f1", floor: 1 }), room({ id: "f2", floor: 2 })],
      { storeys: 3 },
    );
    plan = addFurniture(plan, "desk", { roomId: "f1" }).document;
    plan = addFurniture(plan, "bed_single", { roomId: "f2" }).document;
    const after = removeFloor(plan, 1);
    expect(after.furniture!.map((item) => [item.kind, item.floor])).toEqual([
      ["bed_single", 1],
    ]);
  });

  it("finds and removes the furniture standing in a room", () => {
    let plan = doc([room(), room({ id: "next", x: 4 })]);
    plan = addFurniture(plan, "bed_double", { roomId: "bed" }).document;
    plan = addFurniture(plan, "desk", { roomId: "next" }).document;
    expect(furnitureInRoom(plan, "bed").map((item) => item.kind)).toEqual([
      "bed_double",
    ]);
    expect(
      withoutRoomFurniture(plan, "bed").furniture!.map((item) => item.kind),
    ).toEqual(["desk"]);
  });
});

describe("furniture checks", () => {
  it("warns about a piece outside every room and one through a wall", () => {
    let plan = doc([room()]);
    plan = addFurniture(plan, "sofa_3", { at: { x: 10, y: 10 } }).document;
    plan = addFurniture(plan, "bed_king", { at: { x: 3.8, y: 2 } }).document;
    const codes = furnitureIssues(plan).map((issue) => issue.code);
    expect(codes.filter((code) => code === "furniture-outside")).toHaveLength(
      2,
    );
    expect(
      furnitureIssues(plan).every((issue) => issue.level === "warning"),
    ).toBe(true);
  });

  it("warns about overlapping pieces, but lets a chair tuck under a desk", () => {
    let plan = doc([room()]);
    plan = addFurniture(plan, "desk", { at: { x: 2, y: 2 } }).document;
    plan = addFurniture(plan, "office_chair", { at: { x: 2, y: 2 } }).document;
    expect(furnitureIssues(plan)).toEqual([]);
    plan = addFurniture(plan, "armchair", { at: { x: 2, y: 2 } }).document;
    expect(furnitureIssues(plan).map((issue) => issue.code)).toContain(
      "furniture-overlap",
    );
  });

  it("warns about a piece in a door's swing, on the side the door opens to", () => {
    const withDoor = room({
      openings: [
        {
          id: "d",
          category: "internal_door",
          widthMm: 900,
          heightMm: 2100,
          count: 1,
          wall: "south",
          offsetMm: 1000,
        },
      ],
    });
    let plan = doc([withDoor]);
    plan = addFurniture(plan, "armchair", { at: { x: 1.45, y: 3.5 } }).document;
    expect(furnitureIssues(plan).map((issue) => issue.code)).toContain(
      "furniture-blocks-door",
    );
    const outward = {
      ...withDoor,
      openings: [{ ...withDoor.openings![0], swing: "out" as const }],
    };
    const clear = { ...plan, rooms: [outward] };
    expect(furnitureIssues(clear).map((issue) => issue.code)).not.toContain(
      "furniture-blocks-door",
    );
  });

  it("sizes the clear zone by door style", () => {
    const host = room();
    const base = {
      id: "d",
      category: "internal_door" as const,
      widthMm: 1600,
      heightMm: 2100,
      count: 1,
      wall: "north" as const,
      offsetMm: 500,
    };
    expect(doorClearance(host, base)!.h).toBeCloseTo(1.6);
    expect(doorClearance(host, { ...base, style: "double" })!.h).toBeCloseTo(
      0.8,
    );
    expect(doorClearance(host, { ...base, style: "pocket" })!.h).toBeCloseTo(
      0.6,
    );
    expect(doorClearance(host, { ...base, category: "window" })).toBeNull();
  });

  it("never changes a measure or a price", () => {
    const bare = doc([room({ doors: 1, windows: 2 })]);
    const furnished = addFurniture(bare, "bed_king", {
      roomId: "bed",
    }).document;
    expect(measuresOf(furnished)).toEqual(measuresOf(bare));
    expect(openingSchedule(furnished)).toEqual(openingSchedule(bare));
    expect(validatePreset(furnished)).toEqual(validatePreset(bare));
  });
});

describe("saving furniture", () => {
  it("round-trips through export and import with the walls and the plot", () => {
    let plan = doc([room()], {
      walls: { externalThicknessMm: 230, internalThicknessMm: 115 },
      plot: {
        widthM: 15,
        depthM: 30,
        frontSetbackM: 3,
        sideSetbackM: 1.5,
        rearSetbackM: 2,
        presetKey: "custom",
      },
    });
    plan = addFurniture(plan, "bed_king", { roomId: "bed" }).document;
    plan = rotateFurniture(plan, plan.furniture![0].id);
    plan = updateFurniture(plan, plan.furniture![0].id, { label: "Guest bed" });
    const restored = parsePreset(serializePreset(plan))!;
    expect(restored.furniture).toEqual(plan.furniture);
    expect(restored.walls).toEqual(plan.walls);
    expect(restored.plot).toEqual(plan.plot);
    expect(furnitureName(restored.furniture![0])).toBe("Guest bed");
  });

  it("drops malformed furniture and impossible walls or plots instead of failing the import", () => {
    expect(
      parseFurniture([
        null,
        { kind: "spaceship", x: 0, y: 0, w: 1, h: 1 },
        { kind: "wc", x: "a", y: 0, w: 1, h: 1 },
        {
          id: "same",
          kind: "wc",
          x: 0,
          y: 0,
          w: 0.4,
          h: 0.7,
          rotationDeg: 95,
          floor: -3,
        },
        { id: "same", kind: "basin", x: 1, y: 0, w: 99, h: 0.45 },
      ]).map((item) => [
        item.kind,
        item.rotationDeg,
        item.floor,
        item.w,
        item.id === "same",
      ]),
    ).toEqual([
      ["wc", 90, undefined, 0.4, true],
      ["basin", undefined, undefined, 6, false],
    ]);
    const raw = JSON.parse(serializePreset(doc([room()])));
    raw.walls = { externalThicknessMm: -5, internalThicknessMm: 150 };
    raw.plot = { widthM: 0, depthM: 10 };
    raw.furniture = "not a list";
    const restored = parsePreset(JSON.stringify(raw))!;
    expect(restored.walls).toBeUndefined();
    expect(restored.plot).toBeUndefined();
    expect(restored.furniture).toBeUndefined();
  });
});
