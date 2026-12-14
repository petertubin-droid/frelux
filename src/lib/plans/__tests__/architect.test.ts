import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { doorSchedule, shareDoorWall } from "@/lib/plans/circulation";
import type { PlacedRoom } from "@/lib/plans/layout";
import { buildPlanSpecifications } from "@/lib/plans/plan-presets";

/**
 * What an architect checks on every house in the catalogue before it goes to a
 * client: nothing overlaps, the outline steps rather than running as one box,
 * the kitchen has a second way in, the better tiers are entered through an ante
 * room, a storey house is drawn on every floor with the upper floor standing on
 * the one below, and every room is reached from the front door through doors
 * hung in real shared walls.
 */
const homes = BUILDING_TYPE_CATALOGUE.filter(
  (type) => type.residential,
).flatMap((type) =>
  buildPlanSpecifications(type, "NG").map((plan) => ({ type, plan })),
);

const floorOf = (room: PlacedRoom) => room.floor ?? 0;

/** Distinct left and right outside-wall lines down the ground floor. */
function outlineCorners(placed: PlacedRoom[], floor: number): number {
  const rooms = placed.filter(
    (room) =>
      floorOf(room) === floor &&
      room.room.spaceType !== "veranda" &&
      room.room.spaceType !== "balcony",
  );
  const ys = new Set<number>();
  for (const room of rooms) {
    ys.add(Math.round(room.y * 20));
    ys.add(Math.round((room.y + room.h) * 20));
  }
  const sortedY = [...ys].sort((a, b) => a - b);
  const lefts = new Set<number>();
  const rights = new Set<number>();
  for (let i = 0; i < sortedY.length - 1; i += 1) {
    const mid = (sortedY[i] + sortedY[i + 1]) / 40;
    const band = rooms.filter((room) => room.y < mid && room.y + room.h > mid);
    if (!band.length) continue;
    lefts.add(Math.round(Math.min(...band.map((room) => room.x)) * 20));
    rights.add(
      Math.round(Math.max(...band.map((room) => room.x + room.w)) * 20),
    );
  }
  return lefts.size + rights.size;
}

describe("architect's checks across every residential plan", () => {
  it("covers every residential type in six plans", () => {
    expect(homes.length).toBe(
      BUILDING_TYPE_CATALOGUE.filter((type) => type.residential).length * 6,
    );
  });

  it("never overlaps two rooms on the same floor", () => {
    for (const { plan } of homes) {
      const placed = plan.geometry.placed;
      for (let i = 0; i < placed.length; i += 1) {
        for (let j = i + 1; j < placed.length; j += 1) {
          const a = placed[i];
          const b = placed[j];
          if (floorOf(a) !== floorOf(b)) continue;
          const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
          const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
          expect(
            ox > 0.05 && oy > 0.05,
            `${plan.id}: ${a.room.name} overlaps ${b.room.name}`,
          ).toBe(false);
        }
      }
    }
  });

  it("places every room in the brief", () => {
    for (const { plan } of homes) {
      expect(plan.geometry.placed.length, plan.id).toBe(plan.rooms.length);
    }
  });

  it("steps the outline with push-outs instead of one straight box", () => {
    // Two left and two right lines would be a plain rectangle. A flat
    // inside a block can only step where it has no neighbour, so there a
    // splayed bay counts towards the articulation.
    const plain = homes
      .filter(
        ({ type, plan }) =>
          outlineCorners(plan.geometry.placed, 0) +
            (/apartment|studio/.test(type.key)
              ? (plan.geometry.bays ?? []).length
              : 0) <=
          3,
      )
      .map(({ plan }) => plan.id);
    expect(plain).toEqual([]);
  });

  it("gives nearly every home, and every luxury home, a bay window", () => {
    const withBay = homes.filter(
      ({ plan }) => (plan.geometry.bays ?? []).length,
    );
    expect(withBay.length / homes.length).toBeGreaterThan(0.9);
    for (const { plan } of homes.filter((h) => h.plan.tier === "luxury")) {
      expect((plan.geometry.bays ?? []).length, plan.id).toBeGreaterThan(0);
    }
  });

  it("gives the kitchen a second door, onto the lobby, besides the dining room", () => {
    for (const { plan } of homes) {
      const placed = plan.geometry.placed;
      const kitchen = placed.findIndex((r) => r.room.spaceType === "kitchen");
      if (kitchen < 0) continue;
      const others = doorSchedule(placed)
        .filter((d) => d.a === kitchen || d.b === kitchen)
        .map((d) => placed[d.a === kitchen ? d.b : d.a].room.spaceType)
        .filter((type) => type !== "dining");
      expect(
        others.includes("corridor"),
        `${plan.id}: kitchen does not open to the lobby`,
      ).toBe(true);
    }
  });

  it("enters every standard and luxury house through an ante room", () => {
    for (const { type, plan } of homes) {
      // A studio is a single room with a sleeping area in it, so it enters
      // straight into the living space; every other house enters through an
      // ante room.
      if (
        plan.tier === "economy" ||
        type.bedrooms === 0 ||
        type.key === "studio"
      )
        continue;
      const placed = plan.geometry.placed;
      const ante = placed.find((room) => /ante/i.test(room.room.name));
      expect(ante, `${plan.id}: no ante room`).toBeTruthy();
      const porch = placed.find((room) =>
        /entrance|porch|sitout/i.test(room.room.name),
      );
      if (porch) expect(shareDoorWall(ante!, porch), plan.id).toBe(true);
      const living = placed.find(
        (room) =>
          room.room.spaceType === "living_room" ||
          room.room.spaceType === "parlour",
      );
      if (living) expect(shareDoorWall(ante!, living), plan.id).toBe(true);
    }
  });

  it("draws every floor of a storey house, the upper one standing on the lower", () => {
    const storeyed = homes.filter(
      ({ plan }) => (plan.geometry.storeys ?? 1) > 1,
    );
    expect(storeyed.length).toBeGreaterThan(0);
    for (const { type, plan } of storeyed) {
      const placed = plan.geometry.placed;
      // A porch or covered veranda is roofed on columns and carries what
      // stands over it; open ground does not.
      const ground = placed.filter(
        (r) => floorOf(r) === 0 && r.room.spaceType !== "balcony",
      );
      const upper = placed.filter(
        (r) => floorOf(r) === 1 && r.room.spaceType !== "balcony",
      );
      expect(upper.length, `${plan.id}: no upper floor`).toBeGreaterThan(0);
      expect(
        placed.some((r) => r.room.spaceType === "staircase"),
        `${plan.id}: no stair`,
      ).toBe(true);
      for (const room of upper) {
        let supported = 0;
        for (const below of ground) {
          const ox =
            Math.min(room.x + room.w, below.x + below.w) -
            Math.max(room.x, below.x);
          const oy =
            Math.min(room.y + room.h, below.y + below.h) -
            Math.max(room.y, below.y);
          if (ox > 0 && oy > 0) supported += ox * oy;
        }
        expect(
          supported / (room.w * room.h),
          `${plan.id}: ${room.room.name} hangs over nothing`,
        ).toBeGreaterThan(0.6);
      }
      if (type.key.includes("duplex")) {
        expect(
          upper.filter((r) => r.room.spaceType === "bedroom").length,
          plan.id,
        ).toBeGreaterThan(0);
      }
    }
  });

  it("reaches every room from the front door through real doors", () => {
    for (const { plan } of homes) {
      const placed = plan.geometry.placed;
      const schedule = doorSchedule(placed);
      for (const door of schedule) {
        expect(
          shareDoorWall(placed[door.a], placed[door.b]),
          `${plan.id}: ${placed[door.a].room.name} to ${placed[door.b].room.name} has no wall`,
        ).toBe(true);
      }
      const links = new Map<number, number[]>();
      const join = (a: number, b: number) => {
        links.set(a, [...(links.get(a) ?? []), b]);
        links.set(b, [...(links.get(b) ?? []), a]);
      };
      for (const door of schedule) join(door.a, door.b);
      // The stair joins the floors, every landing above the ground.
      placed.forEach((stair, s) => {
        if (stair.room.spaceType !== "staircase") return;
        placed.forEach((room, l) => {
          if (floorOf(room) >= 1 && room.room.spaceType === "corridor")
            join(s, l);
        });
      });
      const start = placed.findIndex((r) =>
        /entrance|porch|sitout/i.test(r.room.name),
      );
      expect(start, `${plan.id}: no entrance`).toBeGreaterThanOrEqual(0);
      const seen = new Set([start]);
      const queue = [start];
      while (queue.length) {
        const at = queue.pop()!;
        for (const next of links.get(at) ?? []) {
          if (!seen.has(next)) {
            seen.add(next);
            queue.push(next);
          }
        }
      }
      placed.forEach((room, i) => {
        expect(
          seen.has(i),
          `${plan.id}: ${room.room.name} cannot be reached`,
        ).toBe(true);
      });
    }
  });

  it("prices the bay floor with the room it opens from", () => {
    for (const { plan } of homes) {
      for (const bay of plan.geometry.bays ?? []) {
        const host = plan.rooms.find((room) => room.name === bay.room);
        expect(host?.bayAreaM2 ?? 0, plan.id).toBeGreaterThan(0);
      }
    }
  });
});
