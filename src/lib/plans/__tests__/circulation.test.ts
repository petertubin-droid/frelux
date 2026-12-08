import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { doorSchedule, doorsForRoom } from "@/lib/plans/circulation";

const plans = BUILDING_TYPE_CATALOGUE.flatMap((type) =>
  buildPlanSpecifications(type, "NG").map((plan) => ({ plan, type })),
);

const WET = new Set(["bathroom", "toilet"]);
const CIRCULATION = new Set(["corridor", "staircase"]);

describe("plan circulation", () => {
  it("has plans to check", () => {
    expect(plans.length).toBeGreaterThan(0);
  });

  it("never opens a wet room onto a kitchen, a dining room or another bedroom", () => {
    for (const { plan } of plans) {
      const schedule = doorSchedule(plan.geometry.placed);
      plan.geometry.placed.forEach((entry, index) => {
        if (!WET.has(entry.room.spaceType)) return;
        for (const door of doorsForRoom(schedule, index)) {
          const other = plan.geometry.placed[door.other].room;
          expect(
            other.spaceType,
            `${plan.id}: ${entry.room.name} opens onto ${other.name} (${other.spaceType})`,
          ).not.toBe("kitchen");
          expect(
            other.spaceType,
            `${plan.id}: ${entry.room.name} opens onto the dining room`,
          ).not.toBe("dining");
          if (other.spaceType === "bedroom") {
            expect(
              entry.room.ensuite,
              `${plan.id}: ${entry.room.name} opens onto ${other.name} without being an ensuite`,
            ).toBe(true);
          }
        }
      });
    }
  });

  it("reaches bedrooms through the lobby when the plan has one", () => {
    for (const { plan } of plans) {
      const placed = plan.geometry.placed;
      const schedule = doorSchedule(placed);
      const lobbies = placed
        .map((entry, index) => ({ entry, index }))
        .filter(({ entry }) => CIRCULATION.has(entry.room.spaceType))
        .map(({ index }) => index);
      if (lobbies.length === 0) continue;
      placed.forEach((entry, index) => {
        if (entry.room.spaceType !== "bedroom") return;
        const doors = doorsForRoom(schedule, index);
        expect(
          doors.some((door) => lobbies.includes(door.other)),
          `${plan.id}: ${entry.room.name} does not open onto the lobby`,
        ).toBe(true);
      });
    }
  });

  it("leaves no room sealed", () => {
    for (const { plan } of plans) {
      const schedule = doorSchedule(plan.geometry.placed);
      plan.geometry.placed.forEach((entry, index) => {
        expect(
          doorsForRoom(schedule, index).length,
          `${plan.id}: ${entry.room.name} has no door`,
        ).toBeGreaterThan(0);
      });
    }
  });

  it("counts the doors the drawing shows in the schedule the contractor orders", () => {
    for (const { plan } of plans) {
      const schedule = doorSchedule(plan.geometry.placed);
      // A porch is open, so a pair touching a veranda or balcony bills no
      // leaf: the door belongs to the room inside.
      const open = new Set(
        plan.geometry.placed
          .map((entry, index) => ({ entry, index }))
          .filter(
            ({ entry }) =>
              entry.room.spaceType === "veranda" ||
              entry.room.spaceType === "balcony",
          )
          .map(({ index }) => index),
      );
      // One leaf per pair, billed to the end that is not a porch.
      const drawn = schedule.reduce((total, pair) => {
        const a = open.has(pair.a);
        const b = open.has(pair.b);
        if (a && b) return total;
        return total + (a || b ? 1 : 2);
      }, 0);
      expect(
        plan.geometry.placed.reduce(
          (total, _, index) => total + doorsForRoom(schedule, index).length,
          0,
        ),
        plan.id,
      ).toBe(schedule.length * 2);
      const scheduled = plan.rooms.reduce(
        (total, room) => total + room.doors,
        0,
      );
      expect(
        scheduled,
        `${plan.id}: door schedule disagrees with the plan`,
      ).toBe(drawn);
    }
  });

  it("puts the entrance route through the living room", () => {
    for (const { plan } of plans) {
      const placed = plan.geometry.placed;
      const schedule = doorSchedule(placed);
      const entrances = schedule.filter((pair) => pair.kind === "entrance");
      for (const pair of entrances) {
        const ends = [placed[pair.a].room, placed[pair.b].room];
        expect(
          ends.some(
            (room) =>
              room.spaceType === "parlour" ||
              room.spaceType === "living_room" ||
              CIRCULATION.has(room.spaceType),
          ),
          `${plan.id}: the entrance does not reach the living room`,
        ).toBe(true);
      }
    }
  });
});
