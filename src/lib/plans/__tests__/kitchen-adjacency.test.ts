import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import type { PlacedRoom } from "@/lib/plans/layout";

/**
 * A house is cooked in, served and eaten in along one short route. These
 * checks read the drawn rectangles, so a plan that prices right but puts the
 * kitchen at the end of the bedroom passage fails here.
 */
const plans = BUILDING_TYPE_CATALOGUE.filter(
  (type) => type.residential,
).flatMap((type) =>
  buildPlanSpecifications(type, "NG").map((plan) => ({ type, plan })),
);

/** Two rooms share a wall long enough to hang a door in. */
const shareWall = (a: PlacedRoom, b: PlacedRoom, min = 0.9) => {
  const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
  const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
  const touchX =
    Math.abs(a.x + a.w - b.x) < 0.06 || Math.abs(b.x + b.w - a.x) < 0.06;
  const touchY =
    Math.abs(a.y + a.h - b.y) < 0.06 || Math.abs(b.y + b.h - a.y) < 0.06;
  return (touchX && overlapY >= min) || (touchY && overlapX >= min);
};

const find = (placed: PlacedRoom[], test: (type: string) => boolean) =>
  placed.find((room) => test(room.room.spaceType));

describe("kitchen, dining and living", () => {
  it("has residential plans with kitchens to check", () => {
    // Every plan is a one to three bedroom home, so every plan has a kitchen.
    expect(plans.length).toBeGreaterThanOrEqual(36);
    expect(
      plans.filter(({ plan }) =>
        plan.geometry.placed.some((room) => room.room.spaceType === "kitchen"),
      ).length,
    ).toBe(plans.length);
  });

  it("puts the kitchen against the dining room, or the living room when there is no dining", () => {
    for (const { plan } of plans) {
      const placed = plan.geometry.placed;
      const kitchen = find(placed, (type) => type === "kitchen");
      if (!kitchen) continue;
      const dining = find(placed, (type) => type === "dining");
      const living = find(
        placed,
        (type) => type === "living_room" || type === "parlour",
      );
      const partner = dining ?? living;
      expect(
        partner,
        `${plan.id}: kitchen with no dining or living`,
      ).toBeTruthy();
      expect(
        shareWall(kitchen, partner!),
        `${plan.id}: the kitchen is not beside the ${partner!.room.name}`,
      ).toBe(true);
    }
  });

  it("puts the dining room between the living room and the kitchen", () => {
    for (const { plan } of plans) {
      const placed = plan.geometry.placed;
      const dining = find(placed, (type) => type === "dining");
      const kitchen = find(placed, (type) => type === "kitchen");
      const living = find(
        placed,
        (type) => type === "living_room" || type === "parlour",
      );
      if (!dining || !kitchen || !living) continue;
      expect(shareWall(living, dining), `${plan.id}: living/dining`).toBe(true);
      expect(shareWall(dining, kitchen), `${plan.id}: dining/kitchen`).toBe(
        true,
      );
    }
  });

  it("reaches every bedroom from the lobby, never through the kitchen", () => {
    for (const { plan } of plans) {
      const placed = plan.geometry.placed;
      const kitchen = find(placed, (type) => type === "kitchen");
      if (!kitchen) continue;
      const circulation = placed.filter(
        (room) =>
          room.room.spaceType === "corridor" ||
          room.room.spaceType === "staircase",
      );
      if (!circulation.length) continue;
      for (const bed of placed.filter(
        (room) => room.room.spaceType === "bedroom",
      )) {
        // The lobby on the ground floor, the landing upstairs: a bedroom opens
        // onto the circulation of its own floor.
        const ownFloor = circulation.filter(
          (room) => (room.floor ?? 0) === (bed.floor ?? 0),
        );
        expect(
          ownFloor.some((lobby) => shareWall(bed, lobby, 0.75)),
          `${plan.id}: ${bed.room.name} is not reached from the lobby`,
        ).toBe(true);
      }
    }
  });

  it("opens the kitchen store off the kitchen", () => {
    for (const { plan } of plans) {
      const placed = plan.geometry.placed;
      const kitchen = find(placed, (type) => type === "kitchen");
      const store = placed.find(
        (room) =>
          room.room.spaceType === "store" && !/wardrobe/i.test(room.room.name),
      );
      if (!kitchen || !store) continue;
      expect(shareWall(kitchen, store, 0.75), `${plan.id}: store`).toBe(true);
    }
  });
});
