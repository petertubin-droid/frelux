import { describe, expect, it } from "vitest";

import { findBuildingTypeProgramme } from "@/lib/measurement/building-type-catalogue";
import { doorSchedule, shareDoorWall } from "@/lib/plans/circulation";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";
import { REFERENCE_PLANS } from "@/lib/plans/reference-plans";

/**
 * The 3 and 2 bedroom bungalows are drawn from the supplied plan, so every
 * published plan for them must be that drawing: the same rooms, in the same
 * places relative to each other, with the doors the drawing shows.
 */
const KEYS = ["3br-bungalow", "2br-bungalow"] as const;

const plansFor = (key: string, market = "NG") =>
  buildPlanSpecifications(findBuildingTypeProgramme(key)!, market);

describe("drawn bungalow plans", () => {
  it("draws every tier and variant with exactly the drawing's rooms", () => {
    for (const key of KEYS) {
      const names = REFERENCE_PLANS[key].rooms.map((room) => room.name).sort();
      for (const plan of plansFor(key)) {
        expect(
          plan.geometry.placed.map((p) => p.room.name).sort(),
          plan.id,
        ).toEqual(names);
        expect(plan.storeys).toBe(1);
      }
    }
  });

  it("places no room through another", () => {
    for (const key of KEYS) {
      for (const plan of plansFor(key)) {
        const placed = plan.geometry.placed;
        for (let i = 0; i < placed.length; i += 1)
          for (let j = i + 1; j < placed.length; j += 1) {
            const a = placed[i];
            const b = placed[j];
            const w = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
            const h = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
            expect(
              w > 0.01 && h > 0.01,
              `${plan.id}: ${a.room.name} / ${b.room.name}`,
            ).toBe(false);
          }
      }
    }
  });

  it("measures the drawing it prints: room areas are the placed rectangles", () => {
    for (const key of KEYS) {
      for (const plan of plansFor(key)) {
        for (const placed of plan.geometry.placed) {
          const bay = placed.room.bayAreaM2 ?? 0;
          expect(
            placed.room.areaM2,
            `${plan.id} ${placed.room.name}`,
          ).toBeCloseTo(placed.w * placed.h + bay, 1);
        }
      }
    }
  });

  it("keeps the drawing's route: porch, ante room, lounge and lobby", () => {
    for (const key of KEYS) {
      for (const plan of plansFor(key)) {
        const placed = plan.geometry.placed;
        const at = (name: string) =>
          placed.findIndex((p) => p.room.name === name);
        const doors = doorSchedule(placed);
        const joined = (a: string, b: string) =>
          doors.some(
            (d) =>
              (d.a === at(a) && d.b === at(b)) ||
              (d.a === at(b) && d.b === at(a)),
          );
        expect(joined("Entrance Porch", "Ante Room"), plan.id).toBe(true);
        expect(joined("Ante Room", "Lounge"), plan.id).toBe(true);
        expect(joined("Ante Room", "Lobby"), plan.id).toBe(true);
        expect(joined("Lounge", "Dining"), plan.id).toBe(true);
        expect(joined("Dining", "Kitchen"), plan.id).toBe(true);
        expect(joined("Kitchen", "Lobby"), plan.id).toBe(true);
        expect(joined("Kitchen", "Store"), plan.id).toBe(true);
        expect(joined("Kitchen", "Back Exit"), plan.id).toBe(true);
        expect(joined("V.W.C. (Visitors' Toilet)", "Ante Room"), plan.id).toBe(
          true,
        );
        expect(joined("Bar", "Dining"), plan.id).toBe(true);
        expect(joined("Master Bedroom", "Lobby"), plan.id).toBe(true);
        expect(joined("Master Toilet & Bath", "Master Bedroom"), plan.id).toBe(
          true,
        );
        expect(joined("Master Closet", "Master Bedroom"), plan.id).toBe(true);
        for (const bed of placed.filter(
          (p) => p.room.spaceType === "bedroom",
        )) {
          expect(
            joined(bed.room.name, "Lobby"),
            `${plan.id} ${bed.room.name}`,
          ).toBe(true);
          expect(bed.room.ensuite, `${plan.id} ${bed.room.name}`).toBe(true);
          const bath = /master/i.test(bed.room.name)
            ? "Master Toilet & Bath"
            : `${bed.room.name} Toilet & Bath`;
          expect(
            shareDoorWall(bed, placed[at(bath)]),
            `${plan.id} ${bath}`,
          ).toBe(true);
        }
      }
    }
  });

  it("gives the 3 bedroom plan three bedrooms and the 2 bedroom plan two, in the same arrangement", () => {
    const beds = (key: string) =>
      plansFor(key)[2].rooms.filter((r) => r.spaceType === "bedroom").length;
    expect(beds("3br-bungalow")).toBe(3);
    expect(beds("2br-bungalow")).toBe(2);
    const shared = (key: string) =>
      new Set(
        plansFor(key)[2]
          .rooms.map((r) => r.name)
          .filter((n) => !/^Bedroom/.test(n)),
      );
    expect(
      [...shared("2br-bungalow")].every((n) => shared("3br-bungalow").has(n)),
    ).toBe(true);
  });

  it("mirrors variant B and sizes economy below standard below luxury", () => {
    for (const key of KEYS) {
      const [ea, eb, sa, , la] = plansFor(key);
      expect(ea.floorAreaM2).toBeLessThan(sa.floorAreaM2);
      expect(sa.floorAreaM2).toBeLessThan(la.floorAreaM2);
      const lounge = (plan: typeof ea) =>
        plan.geometry.placed.find((p) => p.room.name === "Lounge")!;
      // A: lounge on the right; B: on the left.
      expect(lounge(ea).x).toBeGreaterThan(ea.geometry.lengthM / 2);
      expect(lounge(eb).x + lounge(eb).w).toBeLessThan(
        eb.geometry.lengthM / 2 + 0.5,
      );
    }
  });

  it("draws the same rooms in every market, in the market's own walling", () => {
    for (const market of ["NG", "GB", "US", "IN"]) {
      const plan = plansFor("3br-bungalow", market)[2];
      expect(plan.rooms).toHaveLength(
        REFERENCE_PLANS["3br-bungalow"].rooms.length,
      );
      expect(plan.marketCode).toBe(market);
    }
  });
});
