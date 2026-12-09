import { describe, expect, it } from "vitest";

import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import {
  clampRoomDimension,
  editableRooms,
  editRoom,
  priceEditedPlan,
  PLAN_ROOM_MAX_M,
  PLAN_ROOM_MIN_M,
} from "@/lib/plans/plan-edit";
import { minSideForRoom } from "@/lib/plans/preset-document";
import { doorSchedule, doorsForRoom } from "@/lib/plans/circulation";

const programme = findBuildingTypeProgramme("3br-bungalow");
if (!programme) throw new Error("3br-bungalow missing from the catalogue");
const published = buildPlanSpecifications(programme, "NG").find(
  (plan) => plan.tier === "standard" && plan.variant === "A",
)!;

describe("editing a plan", () => {
  it("re-measures the plan from the room that changed", () => {
    const index = published.rooms.findIndex(
      (room) => room.spaceType === "bedroom",
    );
    expect(index).toBeGreaterThanOrEqual(0);
    const before = published.rooms[index];
    const edited = editRoom(published, index, {
      widthM: before.widthM + 1,
    });
    expect(edited.rooms[index].widthM).toBeCloseTo(before.widthM + 1, 2);
    expect(edited.rooms[index].areaM2).toBeCloseTo(
      Math.round(before.lengthM * (before.widthM + 1) * 100) / 100,
      2,
    );
    // The floor area follows the rooms. It is not exactly the published total
    // plus one room's length, because the published plan measures its cells
    // from the drawn grid and an edited plan measures them from the stated
    // dimensions; the room itself is exact.
    expect(edited.floorAreaM2).toBeGreaterThan(published.floorAreaM2);
    expect(edited.floorAreaM2 - published.floorAreaM2).toBeGreaterThan(
      before.lengthM - 1,
    );
    expect(edited.floorAreaM2 - published.floorAreaM2).toBeLessThan(
      before.lengthM + 1,
    );
  });

  it("keeps the plan the same plan: tier, layout, roof and room count", () => {
    const edited = editRoom(published, 0, { lengthM: 4.5 });
    expect(edited.id).toBe(published.id);
    expect(edited.tier).toBe(published.tier);
    expect(edited.layout).toBe(published.layout);
    expect(edited.roofStyle).toBe(published.roofStyle);
    expect(edited.roomCount).toBe(published.roomCount);
    expect(edited.rooms).toHaveLength(published.rooms.length);
  });

  it("hands the edited rooms to the engines through the preset", () => {
    const index = published.rooms.findIndex(
      (room) => room.spaceType === "bedroom",
    );
    const target = published.rooms[index];
    const edited = editRoom(published, index, { widthM: target.widthM + 1 });
    const presetRoom = edited.preset.rooms.find((room) =>
      room.label.startsWith(target.name.split(" ")[0]),
    );
    expect(presetRoom, "the preset carries the room").toBeTruthy();
    const widths = edited.preset.rooms.map((room) => room.widthM);
    expect(widths).toContain(edited.rooms[index].widthM);
    expect(widths).not.toEqual(published.preset.rooms.map((r) => r.widthM));
  });

  it("prices the edited plan from its own rooms", () => {
    const index = published.rooms.findIndex(
      (room) => room.spaceType === "bedroom",
    );
    const before = priceEditedPlan(published, "NG");
    const edited = editRoom(published, index, {
      widthM: published.rooms[index].widthM + 2,
    });
    const after = priceEditedPlan(edited, "NG");
    expect(before).not.toBeNull();
    expect(after).not.toBeNull();
    // The price is recomputed from the edited rooms rather than read from a
    // cache, so it moves. It does not necessarily rise: widening one room
    // re-packs the plan, and a more compact arrangement can carry more floor
    // area on less partition wall. The monotonic case is a building that grows
    // everywhere, which the next test holds.
    expect(after!.total).not.toBe(before!.total);
    expect(edited.floorAreaM2).toBeGreaterThan(published.floorAreaM2);
    expect(after!.perM2).toBeGreaterThan(0);
  });

  it("prices a building that grows everywhere above the published one", () => {
    const before = priceEditedPlan(published, "NG")!;
    const grown = published.rooms.reduce(
      (plan, _room, position) =>
        editRoom(plan, position, {
          lengthM: published.rooms[position].lengthM * 1.1,
          widthM: published.rooms[position].widthM * 1.1,
        }),
      published,
    );
    const after = priceEditedPlan(grown, "NG")!;
    expect(grown.floorAreaM2).toBeGreaterThan(published.floorAreaM2);
    expect(after.total).toBeGreaterThan(before.total);
  });

  it("keeps the access rules after an edit", () => {
    const index = published.rooms.findIndex(
      (room) => room.spaceType === "bedroom",
    );
    const edited = editRoom(published, index, {
      lengthM: published.rooms[index].lengthM + 1.5,
      widthM: published.rooms[index].widthM + 0.5,
    });
    const schedule = doorSchedule(edited.geometry.placed);
    edited.geometry.placed.forEach((entry, position) => {
      if (
        entry.room.spaceType !== "toilet" &&
        entry.room.spaceType !== "bathroom"
      )
        return;
      for (const door of doorsForRoom(schedule, position)) {
        const other = edited.geometry.placed[door.other].room;
        expect(other.spaceType, edited.id).not.toBe("kitchen");
        expect(other.spaceType, edited.id).not.toBe("dining");
      }
    });
  });

  it("clamps a dimension to what the plans can build", () => {
    expect(clampRoomDimension(0.4)).toBe(PLAN_ROOM_MIN_M);
    expect(clampRoomDimension(999)).toBe(PLAN_ROOM_MAX_M);
    expect(clampRoomDimension(Number.NaN)).toBe(PLAN_ROOM_MIN_M);
    expect(clampRoomDimension(3.03)).toBe(3.05);
    // A room is held to its own floor: 1.5 m habitable, 1 m for a corridor,
    // store or wet room.
    const edited = editRoom(published, 0, { lengthM: 0.1 });
    expect(edited.rooms[0].lengthM).toBe(minSideForRoom(published.rooms[0]));
  });

  it("lists every room, marking circulation", () => {
    const rows = editableRooms(published);
    expect(rows).toHaveLength(published.rooms.length);
    expect(rows.some((row) => row.circulation)).toBe(true);
    expect(
      rows
        .filter((row) => row.circulation)
        .every((row) =>
          ["corridor", "staircase", "veranda", "balcony"].includes(
            row.spaceType,
          ),
        ),
    ).toBe(true);
  });
});
