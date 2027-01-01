import { describe, expect, it } from "vitest";
import type { SpaceType } from "@/lib/measurement/types";
import {
  emptyPreset,
  addRoom,
  measuresOf,
  outlineOf,
  parsePreset,
  pointInRoom,
  roomArea,
  roomCorners,
  roomsOverlap,
  setRoomRect,
  setRoomRotation,
  translatePlan,
  validatePreset,
  type PresetDocument,
} from "./preset-document";
import {
  hasCustomPolygon,
  normalizePolygonRing,
  pointInPolygon,
  polygonArea,
  polygonCentroid,
  polygonPerimeter,
  polygonsOverlapArea,
  resetRoomShape,
  stretchDirectionLabel,
  stretchRoomByPoints,
} from "./elastic-stretch";
import { planCostDetailed, planEngineInput } from "./plan-costing";

const ALL_SPACE_TYPES: SpaceType[] = [
  "bedroom",
  "parlour",
  "living_room",
  "dining",
  "kitchen",
  "bathroom",
  "toilet",
  "corridor",
  "store",
  "staircase",
  "office",
  "garage",
  "balcony",
  "veranda",
  "sitout",
  "terrace",
  "porch",
  "other",
];

function makeDoc(...rooms: Array<Partial<Parameters<typeof addRoom>[1]>>): PresetDocument {
  let doc = emptyPreset("Elastic test plan", "NG");
  for (const room of rooms) {
    doc = addRoom(doc, room);
  }
  return doc;
}

describe("elastic stretch geometry", () => {
  it("classifies all 8 compass directions cleanly", () => {
    expect(stretchDirectionLabel({ x: 4, y: 4 }, { x: 1, y: 4 })).toBe("Left");
    expect(stretchDirectionLabel({ x: 4, y: 4 }, { x: 7, y: 4 })).toBe("Right");
    expect(stretchDirectionLabel({ x: 4, y: 4 }, { x: 4, y: 1 })).toBe("Up");
    expect(stretchDirectionLabel({ x: 4, y: 4 }, { x: 4, y: 7 })).toBe("Down");
    expect(stretchDirectionLabel({ x: 4, y: 4 }, { x: 1, y: 1 })).toBe("Up-left");
    expect(stretchDirectionLabel({ x: 4, y: 4 }, { x: 7, y: 1 })).toBe("Up-right");
    expect(stretchDirectionLabel({ x: 4, y: 4 }, { x: 1, y: 7 })).toBe("Down-left");
    expect(stretchDirectionLabel({ x: 4, y: 4 }, { x: 7, y: 7 })).toBe("Down-right");
  });

  it("handles concave polygon area, perimeter, centroid, and point-in-polygon", () => {
    // L-shape: 4x4 square minus 2x2 top-right notch -> area 12 m², perimeter 16 m
    const lShape = normalizePolygonRing([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 2, y: 2 },
      { x: 4, y: 2 },
      { x: 4, y: 4 },
      { x: 0, y: 4 },
    ]);
    expect(lShape).not.toBeNull();
    expect(polygonArea(lShape!)).toBeCloseTo(12, 3);
    expect(polygonPerimeter(lShape!)).toBeCloseTo(16, 3);
    // Inside lower leg, outside carved notch
    expect(pointInPolygon({ x: 3, y: 3 }, lShape!, 0.01)).toBe(true);
    expect(pointInPolygon({ x: 3, y: 1 }, lShape!, 0.01)).toBe(false);
    const c = polygonCentroid(lShape!);
    expect(pointInPolygon(c, lShape!)).toBe(true);
  });

  it("stretches a room in every one of the 8 directions without exemptions", () => {
    const vectors: Array<{
      name: string;
      a: { x: number; y: number };
      b: { x: number; y: number };
      dir: string;
    }> = [
      { name: "Left", a: { x: 5, y: 6.5 }, b: { x: 3.5, y: 6.5 }, dir: "Left" },
      { name: "Right", a: { x: 9, y: 6.5 }, b: { x: 10.5, y: 6.5 }, dir: "Right" },
      { name: "Up", a: { x: 6.5, y: 5 }, b: { x: 6.5, y: 3.5 }, dir: "Up" },
      { name: "Down", a: { x: 6.5, y: 9 }, b: { x: 6.5, y: 10.5 }, dir: "Down" },
      { name: "Up-left", a: { x: 5, y: 5 }, b: { x: 3.5, y: 3.5 }, dir: "Up-left" },
      { name: "Up-right", a: { x: 9, y: 5 }, b: { x: 10.5, y: 3.5 }, dir: "Up-right" },
      { name: "Down-left", a: { x: 5, y: 9 }, b: { x: 3.5, y: 10.5 }, dir: "Down-left" },
      { name: "Down-right", a: { x: 9, y: 9 }, b: { x: 10.5, y: 10.5 }, dir: "Down-right" },
    ];

    for (const vec of vectors) {
      const doc = makeDoc({
        id: "main",
        name: "Living",
        spaceType: "living_room",
        x: 5,
        y: 5,
        w: 4,
        h: 4,
      });
      const res = stretchRoomByPoints(doc, "main", vec.a, vec.b, {
        mode: "area",
        snap: false,
      });
      expect(res.ok, `${vec.name} should succeed`).toBe(true);
      if (!res.ok) continue;
      expect(res.direction).toBe(vec.dir);
      expect(res.addedAreaM2).toBeGreaterThan(0.5);
      const stretched = res.document.rooms[0];
      expect(hasCustomPolygon(stretched)).toBe(true);
      expect(roomArea(stretched)).toBeCloseTo(16 + res.addedAreaM2, 1);
      expect(pointInRoom(stretched, vec.b)).toBe(true);
    }
  });

  it("supports diagonal corner/angle stretch mode cleanly", () => {
    const doc = makeDoc({
      id: "r1",
      name: "Lounge",
      spaceType: "living_room",
      x: 2,
      y: 2,
      w: 4,
      h: 4,
    });
    const res = stretchRoomByPoints(
      doc,
      "r1",
      { x: 6, y: 2 },
      { x: 8, y: 0.5 },
      { mode: "corner", snap: false },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.direction).toBe("Up-right");
    expect(res.addedAreaM2).toBeGreaterThan(0.5);
    const room = res.document.rooms[0];
    expect(hasCustomPolygon(room)).toBe(true);
    expect(roomArea(room)).toBeGreaterThan(16);
    expect(roomCorners(room).length).toBeGreaterThanOrEqual(4);
  });

  it("honors elastic stretch on EVERY room type including porches, verandas, balconies, and terraces", () => {
    for (const spaceType of ALL_SPACE_TYPES) {
      const doc = makeDoc({
        id: "target",
        name: `Space ${spaceType}`,
        spaceType,
        x: 4,
        y: 4,
        w: 3,
        h: 3,
      });
      const res = stretchRoomByPoints(
        doc,
        "target",
        { x: 7, y: 4.2 },
        { x: 8.5, y: 5.8 },
        { mode: "area", snap: false },
      );
      expect(res.ok, `${spaceType} must honor elastic stretch`).toBe(true);
      if (!res.ok) continue;
      expect(res.addedAreaM2).toBeCloseTo(2.4, 1);
      expect(hasCustomPolygon(res.document.rooms[0])).toBe(true);
    }
  });

  it("closes a gap against an offset or angled room without moving or overlapping the neighbor", () => {
    const doc = makeDoc(
      {
        id: "a",
        name: "Living room",
        spaceType: "living_room",
        x: 0,
        y: 0,
        w: 4,
        h: 4,
      },
      {
        id: "b",
        name: "Dining",
        spaceType: "dining",
        x: 5,
        y: 2,
        w: 4,
        h: 4,
        rotationDeg: 30,
      },
    );
    const neighborBefore = JSON.stringify(doc.rooms[1]);

    // Stretch right past the rotated neighbor's edge: engine trims flush against it!
    const res = stretchRoomByPoints(
      doc,
      "a",
      { x: 4, y: 1.5 },
      { x: 7, y: 4 },
      { mode: "area", snap: false },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.clippedByNeighbor).toBe(true);

    const a = res.document.rooms.find((r) => r.id === "a")!;
    const b = res.document.rooms.find((r) => r.id === "b")!;
    // Neighbor NEVER moved or changed angle/size.
    expect(JSON.stringify(b)).toBe(neighborBefore);
    // Exact polygon overlap is essentially zero.
    expect(polygonsOverlapArea(roomCorners(a), roomCorners(b))).toBeLessThan(0.001);
    expect(roomsOverlap(a, b)).toBe(false);
    // No overlap errors in validatePreset!
    const issues = validatePreset(res.document).filter((i) => i.code === "overlap");
    expect(issues).toHaveLength(0);
  });

  it("never double-counts or double-prices floor area, walls, or porch lean-to roofs", () => {
    // Living room 4x4 (16 m²) + gap of 2m + Bedroom 4x4 (16 m²) offset down by 1.5 m, plus Porch 3x2 (6 m²)
    const doc = makeDoc(
      {
        id: "living",
        name: "Living room",
        spaceType: "living_room",
        x: 0,
        y: 0,
        w: 4,
        h: 4,
      },
      {
        id: "bed",
        name: "Bedroom",
        spaceType: "bedroom",
        x: 6,
        y: 1.5,
        w: 4,
        h: 4,
      },
      {
        id: "porch",
        name: "Front Porch",
        spaceType: "porch",
        x: 0,
        y: 4,
        w: 3,
        h: 2,
      },
    );

    const baseMeasures = measuresOf(doc);
    expect(baseMeasures.floorAreaM2).toBeCloseTo(38, 2);
    expect(baseMeasures.roomAreaM2).toBeCloseTo(38, 2);

    // Stretch living room across the 2 m gap right into bedroom edge (y: 1.5..4.0, x: 4..6 -> +5 m²),
    // intentionally dragging past x=6 to x=7.5 to verify neighbor trimming prevents double pricing!
    const stretchLiving = stretchRoomByPoints(
      doc,
      "living",
      { x: 4, y: 1.5 },
      { x: 7.5, y: 4 },
      { mode: "area", snap: false },
    );
    expect(stretchLiving.ok).toBe(true);
    if (!stretchLiving.ok) return;
    expect(stretchLiving.clippedByNeighbor).toBe(true);
    expect(stretchLiving.addedAreaM2).toBeCloseTo(5, 1);

    // Also stretch the porch right to cover the notch under the living room (x: 3..4, y: 4..6 -> +2 m²)
    const stretchPorch = stretchRoomByPoints(
      stretchLiving.document,
      "porch",
      { x: 3, y: 4 },
      { x: 4, y: 6 },
      { mode: "area", snap: false },
    );
    expect(stretchPorch.ok).toBe(true);
    if (!stretchPorch.ok) return;
    expect(stretchPorch.addedAreaM2).toBeCloseTo(2, 1);

    const finalDoc = stretchPorch.document;
    const finalMeasures = measuresOf(finalDoc);

    // Floor area must EQUAL exact sum of non-overlapping room areas: 21 + 16 + 8 = 45 m²
    const sumRoomAreas = finalDoc.rooms.reduce((s, r) => s + roomArea(r), 0);
    expect(sumRoomAreas).toBeCloseTo(45, 1);
    expect(finalMeasures.floorAreaM2).toBeCloseTo(45, 1);
    expect(finalMeasures.roomAreaM2).toBeCloseTo(45, 1);
    expect(finalMeasures.floorAreaM2).toBeCloseTo(finalMeasures.roomAreaM2, 1);

    // Single-counted shared internal walls:
    //   Living/Bedroom share x=6, y=1.5..4 -> 2.5 m
    //   Living/Porch share y=4, x=0..4 -> 4.0 m
    // Total shared internal wall = 6.5 m (NOT 13 m!)
    expect(finalMeasures.internalWallM).toBeCloseTo(6.5, 1);
    // Exact perimeter check via outline union
    expect(finalMeasures.externalWallM).toBeCloseTo(outlineOf(finalDoc.rooms).perimeterM, 2);

    // Verify full plan costing engine runs cleanly and reads single-counted measures!
    const engineInput = planEngineInput(finalDoc, "NG");
    expect(engineInput.internal_wall_length).toBeCloseTo(6.5, 1);
    const { cost, error } = planCostDetailed(finalDoc, "NG");
    expect(error).toBeNull();
    expect(cost).not.toBeNull();
    expect(cost!.grandTotal).not.toBeNull();
    expect(cost!.grandTotal!).toBeGreaterThan(0);
    expect(cost!.floorAreaM2).toBeCloseTo(45, 1);

    // Re-stretching the already-filled gap adds ZERO area (no double pricing on repeat stretch!).
    const repeat = stretchRoomByPoints(
      finalDoc,
      "living",
      { x: 4, y: 1.5 },
      { x: 7.5, y: 4 },
      { mode: "area", snap: false },
    );
    expect(repeat.ok).toBe(false);
  });

  it("preserves stretched geometry through translate, setRoomRect move, rotate, JSON reload, and reset", () => {
    const doc = makeDoc({
      id: "suite",
      name: "Master",
      spaceType: "bedroom",
      x: 2,
      y: 2,
      w: 4,
      h: 4,
    });
    const res = stretchRoomByPoints(
      doc,
      "suite",
      { x: 6, y: 2 },
      { x: 8, y: 4 },
      { mode: "area", snap: false },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    const areaBefore = roomArea(res.document.rooms[0]);

    // Move with setRoomRect
    const moved = setRoomRect(res.document, "suite", { x: 4, y: 3 });
    expect(roomArea(moved.rooms[0])).toBeCloseTo(areaBefore, 2);
    expect(moved.rooms[0].x).toBeCloseTo(4, 2);
    expect(moved.rooms[0].y).toBeCloseTo(3, 2);

    // Translate entire plan
    const shifted = translatePlan(moved, 1.5, 0.5);
    expect(roomArea(shifted.rooms[0])).toBeCloseTo(areaBefore, 2);

    // Rotate stretched polygon
    const rotated = setRoomRotation(shifted, "suite", 30);
    expect(roomArea(rotated.rooms[0])).toBeCloseTo(areaBefore, 2);

    // JSON round-trip preserves exact polygon (not snapped back to rectangle!)
    const reloaded = parsePreset(JSON.stringify(rotated));
    expect(reloaded).not.toBeNull();
    expect(hasCustomPolygon(reloaded!.rooms[0])).toBe(true);
    expect(roomArea(reloaded!.rooms[0])).toBeCloseTo(areaBefore, 2);

    // Reset restores plain rectangle without polygon
    const reset = resetRoomShape(res.document, "suite");
    expect(hasCustomPolygon(reset.rooms[0])).toBe(false);
    expect(reset.rooms[0].w).toBeCloseTo(6, 2);
    expect(reset.rooms[0].h).toBeCloseTo(4, 2);
  });

  it("keeps nested ensuite intact when stretching master bedroom", () => {
    const doc = makeDoc(
      {
        id: "master",
        name: "Master bedroom",
        spaceType: "bedroom",
        x: 0,
        y: 0,
        w: 5,
        h: 4,
      },
      {
        id: "ensuite",
        name: "Ensuite",
        spaceType: "bathroom",
        x: 0,
        y: 0,
        w: 2,
        h: 2,
      },
    );
    const res = stretchRoomByPoints(
      doc,
      "master",
      { x: 5, y: 0 },
      { x: 7, y: 2 },
      { mode: "area", snap: false },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const master = res.document.rooms.find((r) => r.id === "master")!;
    const ensuite = res.document.rooms.find((r) => r.id === "ensuite")!;
    // Master polygon does not lose its nested ensuite corner
    expect(roomArea(master)).toBeCloseTo(24, 1);
    expect(pointInRoom(master, { x: 1, y: 1 })).toBe(true);
    expect(roomArea(ensuite)).toBeCloseTo(4, 2);
  });
});
