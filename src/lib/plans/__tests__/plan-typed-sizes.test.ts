/**
 * A size a visitor types is the size stored: on their own unit's grid, held to
 * the room's own floor, and never 0 because a box was cleared.
 */
import { describe, expect, it } from "vitest";
import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import {
  PLAN_ROOM_MAX_M,
  clampRoomDimension,
  editRoom,
} from "@/lib/plans/plan-edit";
import {
  PLAN_EDIT_MAX_ROOM_M,
  PRESET_MAX_ROOM_M,
  PRESET_MIN_SERVICE_ROOM_M,
  presetGridFor,
  setRoomRect,
  validatePreset,
  type PresetDocument,
} from "@/lib/plans/preset-document";
import { planSvg } from "@/lib/plans/plan-svg";

const FT = 0.3048;

function doc(): PresetDocument {
  return {
    id: "p",
    name: "Grid",
    description: "",
    typeKey: null,
    storeys: 1,
    rooms: [
      {
        id: "a",
        name: "Bedroom",
        spaceType: "bedroom",
        x: 0,
        y: 0,
        w: 3.6,
        h: 3,
        ceilingM: 2.7,
        doors: 1,
        windows: 1,
      },
      {
        id: "c",
        name: "Corridor",
        spaceType: "corridor",
        x: 3.6,
        y: 0,
        w: 1.2,
        h: 3,
        ceilingM: 2.7,
        doors: 1,
        windows: 0,
      },
    ],
  } as PresetDocument;
}

describe("sizes typed in Plan Studio", () => {
  it("stores 12 ft on the inch, so it reads back as 12 ft", () => {
    const next = setRoomRect(
      doc(),
      "a",
      { w: 12 * FT },
      presetGridFor("imperial"),
    );
    expect(next.rooms[0].w).toBeCloseTo(3.658, 3);
    expect(Math.round((next.rooms[0].w / FT) * 100) / 100).toBe(12);
  });

  it("keeps the metric grid at 50 mm", () => {
    expect(setRoomRect(doc(), "a", { w: 3.62 }).rooms[0].w).toBe(3.6);
  });

  it("holds a corridor to 1 m, not the 1.5 m habitable floor", () => {
    const next = setRoomRect(doc(), "c", { w: 1.1 });
    expect(next.rooms[1].w).toBe(1.1);
    expect(setRoomRect(doc(), "c", { w: 0.2 }).rooms[1].w).toBe(
      PRESET_MIN_SERVICE_ROOM_M,
    );
    expect(setRoomRect(doc(), "a", { w: 0.2 }).rooms[0].w).toBe(1.5);
  });

  it("caps a side at the single-room limit", () => {
    expect(setRoomRect(doc(), "a", { w: 99 }).rooms[0].w).toBe(
      PLAN_EDIT_MAX_ROOM_M,
    );
    expect(setRoomRect(doc(), "a", { w: 45 }).rooms[0].w).toBe(45);
  });

  it("refuses a 0 m or absurd ceiling", () => {
    const zero = { ...doc(), rooms: [{ ...doc().rooms[0], ceilingM: 0 }] };
    expect(
      validatePreset(zero).some((i) => i.code === "ceiling-out-of-range"),
    ).toBe(true);
    expect(
      validatePreset(doc()).some((i) => i.code === "ceiling-out-of-range"),
    ).toBe(false);
  });
});

describe("sizes typed in the plan editor", () => {
  const programme = findBuildingTypeProgramme("3br-bungalow")!;
  const plan = buildPlanSpecifications(programme, "NG")[0];

  it("accepts the halls the catalogue draws, up to the single-room limit", () => {
    expect(PLAN_ROOM_MAX_M).toBe(PLAN_EDIT_MAX_ROOM_M);
    expect(PLAN_EDIT_MAX_ROOM_M).toBe(60);
    // Generated layouts, plan-reading and published presets share the limit.
    expect(PRESET_MAX_ROOM_M).toBe(60);
    expect(clampRoomDimension(45)).toBe(45);
    expect(clampRoomDimension(99)).toBe(60);
    expect(clampRoomDimension(17.1)).toBe(17.1);
  });

  it("keeps a feet value on the inch", () => {
    const stored = clampRoomDimension(12 * FT, 1.5, presetGridFor("imperial"));
    expect(Math.round((stored / FT) * 100) / 100).toBe(12);
  });

  it("holds a service room to its own floor", () => {
    const index = plan.rooms.findIndex((room) =>
      ["corridor", "toilet", "bathroom", "store"].includes(room.spaceType),
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const edited = editRoom(plan, index, { widthM: 1.1 });
    expect(edited.rooms[index].widthM).toBe(1.1);
  });
});

describe("the drawing's units", () => {
  const programme = findBuildingTypeProgramme("3br-bungalow")!;
  const plan = buildPlanSpecifications(programme, "NG")[0];
  const options = {
    title: plan.name,
    subtitle: plan.typeLabel,
    widthM: plan.footprint.lengthM,
    depthM: plan.footprint.widthM,
    totalAreaM2: plan.floorAreaM2,
  };

  it("prints metres by default", () => {
    const svg = planSvg(plan.geometry, options);
    expect(svg).toContain(" m²");
    expect(svg).not.toContain(" ft");
  });

  it("prints feet and square feet for an imperial reader", () => {
    const svg = planSvg(plan.geometry, { ...options, units: "imperial" });
    expect(svg).toContain(" ft²");
    expect(svg).not.toMatch(/\d m</);
    expect(svg).not.toContain(" m²");
  });
});
