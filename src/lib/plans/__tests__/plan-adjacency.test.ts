import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";

/**
 * The drawing has to be a building, not a diagram of one. These assertions are
 * geometric: they read the placed rectangles, so a layout change that measures
 * right but places a room through a wall, or leaves every bedroom on one side of
 * a corridor as long as the house, fails here.
 */
const bungalows = BUILDING_TYPE_CATALOGUE.filter(
  (type) => type.residential && /bungalow/.test(type.key),
);

const plans = bungalows.flatMap((type) =>
  buildPlanSpecifications(type).map((plan) => ({ type, plan })),
);

const near = (a: number, b: number) => Math.abs(a - b) < 0.12;

describe("plan geometry", () => {
  it("places every room inside the footprint and none through another", () => {
    for (const { type, plan } of plans) {
      const { placed, lengthM, widthM } = plan.geometry;
      for (const room of placed) {
        expect(
          room.x,
          `${type.key} ${plan.tier} ${room.room.name}`,
        ).toBeGreaterThanOrEqual(-0.01);
        expect(
          room.y,
          `${type.key} ${plan.tier} ${room.room.name}`,
        ).toBeGreaterThanOrEqual(-0.01);
        expect(
          room.x + room.w,
          `${type.key} ${plan.tier} ${room.room.name}`,
        ).toBeLessThanOrEqual(lengthM + 0.01);
        expect(
          room.y + room.h,
          `${type.key} ${plan.tier} ${room.room.name}`,
        ).toBeLessThanOrEqual(widthM + 0.01);
        expect(room.w).toBeGreaterThan(0);
        expect(room.h).toBeGreaterThan(0);
      }
      for (let i = 0; i < placed.length; i += 1) {
        for (let j = i + 1; j < placed.length; j += 1) {
          const a = placed[i];
          const b = placed[j];
          const overlapX = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const overlapY = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          expect(
            overlapX > 0.05 && overlapY > 0.05,
            `${type.key} ${plan.tier}: ${a.room.name} overlaps ${b.room.name}`,
          ).toBe(false);
        }
      }
    }
  });

  it("puts bedrooms on both sides of the lobby", () => {
    for (const { type, plan } of plans.filter(
      (entry) => entry.type.bedrooms >= 2,
    )) {
      const { placed } = plan.geometry;
      const lobby = placed.find((room) => room.room.spaceType === "corridor");
      expect(lobby, type.key).toBeTruthy();
      const beds = placed.filter((room) => room.room.spaceType === "bedroom");
      const left = beds.filter((room) => room.x + room.w <= lobby!.x + 0.01);
      const right = beds.filter((room) => room.x >= lobby!.x + lobby!.w - 0.01);
      expect(
        left.length,
        `${type.key} ${plan.tier}: no bedroom left of the lobby`,
      ).toBeGreaterThan(0);
      if (beds.length > 1) {
        expect(
          right.length,
          `${type.key} ${plan.tier}: no bedroom right of the lobby`,
        ).toBeGreaterThan(0);
      }
    }
  });

  it("keeps the house wider than it is long once the bedrooms fold", () => {
    for (const { type, plan } of plans.filter(
      (entry) => entry.plan.tier !== "economy",
    )) {
      // A single-loaded corridor makes the plan run away from its own width.
      expect(
        plan.footprint.widthM,
        `${type.key} ${plan.tier} is ${plan.footprint.lengthM} m deep`,
      ).toBeLessThan(30);
    }
  });

  it("sits a bedroom beside the kitchen and the general toilet at the lobby end", () => {
    for (const { type, plan } of plans.filter(
      (entry) => entry.plan.tier === "economy" && entry.type.bedrooms >= 2,
    )) {
      const { placed } = plan.geometry;
      const kitchen = placed.find((room) => room.room.spaceType === "kitchen");
      const general = placed.find((room) => /^general/i.test(room.room.name));
      const lobby = placed.find((room) => room.room.spaceType === "corridor");
      expect(kitchen, type.key).toBeTruthy();
      expect(
        general,
        `${type.key}: economy has no general toilet`,
      ).toBeTruthy();
      expect(lobby, type.key).toBeTruthy();

      const besideKitchen = placed.some(
        (room) =>
          room.room.spaceType === "bedroom" &&
          (near(room.x + room.w, kitchen!.x) ||
            near(room.x, kitchen!.x + kitchen!.w)),
      );
      expect(besideKitchen, `${type.key}: no bedroom beside the kitchen`).toBe(
        true,
      );

      // The general toilet closes the lobby: it touches the spine and reaches
      // its far end.
      const touchesLobby =
        near(general!.x + general!.w, lobby!.x) ||
        near(general!.x, lobby!.x + lobby!.w);
      expect(
        touchesLobby,
        `${type.key}: the general toilet does not open onto the lobby`,
      ).toBe(true);
      const lobbyEnd = lobby!.y + lobby!.h;
      expect(
        Math.abs(general!.y + general!.h - lobbyEnd) < 0.6 ||
          Math.abs(general!.y - lobbyEnd) < 0.6,
        `${type.key}: the general toilet is not at the end of the lobby`,
      ).toBe(true);
    }
  });
});
