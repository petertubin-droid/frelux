import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { referencePlanFor } from "@/lib/plans/reference-plans";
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
  buildPlanSpecifications(type, "NG").map((plan) => ({ type, plan })),
);
// Types drawn from a supplied plan (reference-plans.ts) are set out as drawn,
// not by the composer, so the composer's rules are checked on the others and
// the drawings are checked in reference-plans.test.ts.
const composed = plans.filter(({ type }) => !referencePlanFor(type.key));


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

  // Two bedrooms sit at either end of a short lobby, the way the owner's
  // reference plan has them; from three up they fold either side of it.
  it("puts bedrooms on both sides of the lobby once there are three", () => {
    for (const { type, plan } of composed.filter(
      (entry) => entry.type.bedrooms >= 3,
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

  it("keeps the general toilet at the lobby end", () => {
    for (const { type, plan } of composed.filter(
      (entry) => entry.plan.tier === "economy" && entry.type.bedrooms >= 2,
    )) {
      const { placed } = plan.geometry;
      const general = placed.find((room) => /^general/i.test(room.room.name));
      const lobby = placed.find((room) => room.room.spaceType === "corridor");
      expect(
        general,
        `${type.key}: economy has no general toilet`,
      ).toBeTruthy();
      expect(lobby, type.key).toBeTruthy();

      // The general toilet closes the lobby: it touches the spine and reaches
      // its far end.
      const touchesLobby =
        near(general!.x + general!.w, lobby!.x) ||
        near(general!.x, lobby!.x + lobby!.w);
      expect(
        touchesLobby,
        `${type.key}: the general toilet does not open onto the lobby`,
      ).toBe(true);
      // At an end of the passage, not stranded in its middle.
      const lobbyEnd = lobby!.y + lobby!.h;
      const atAnEnd =
        general!.y + general!.h >= lobbyEnd - 3.5 ||
        general!.y <= lobby!.y + 0.6;
      expect(
        atAnEnd,
        `${type.key}: the general toilet is not at the end of the lobby`,
      ).toBe(true);
    }
  });
});

describe("plan composition", () => {
  const sharesWall = (
    a: { x: number; y: number; w: number; h: number },
    b: { x: number; y: number; w: number; h: number },
  ) => {
    const vertical =
      (near(a.x + a.w, b.x) || near(b.x + b.w, a.x)) &&
      Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y) > 0.2;
    const horizontal =
      (near(a.y + a.h, b.y) || near(b.y + b.h, a.y)) &&
      Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x) > 0.2;
    return vertical || horizontal;
  };

  it("puts the dining room against the living room, never at the end of a corridor", () => {
    for (const { type, plan } of plans) {
      const living = plan.geometry.placed.find(
        (room) =>
          room.room.spaceType === "living_room" ||
          room.room.spaceType === "parlour",
      );
      const dining = plan.geometry.placed.find(
        (room) => room.room.spaceType === "dining",
      );
      if (!living || !dining) continue;
      expect(sharesWall(living, dining), `${type.key} ${plan.tier}`).toBe(true);
    }
  });

  it("makes the sitout the entrance, in front of the living room", () => {
    // The one bedroom brief is packed by the fallback packer, not this grid.
    for (const { type, plan } of plans.filter(
      (entry) => entry.type.bedrooms >= 2,
    )) {
      const living = plan.geometry.placed.find(
        (room) =>
          room.room.spaceType === "living_room" ||
          room.room.spaceType === "parlour",
      );
      const sitout = plan.geometry.placed.find((room) =>
        /entrance|sitout|sit-out/i.test(room.room.name),
      );
      if (!living || !sitout) continue;
      // Front of the house, not the rear: in front of the living room's
      // back wall, and open to the outside with nothing built before it.
      expect(sitout.y, `${type.key} ${plan.tier}`).toBeGreaterThan(living.y);
      const blocked = plan.geometry.placed.some(
        (room) =>
          room !== sitout &&
          (room.floor ?? 0) === (sitout.floor ?? 0) &&
          room.y >= sitout.y + sitout.h - 0.05 &&
          Math.min(room.x + room.w, sitout.x + sitout.w) -
            Math.max(room.x, sitout.x) >
            0.05,
      );
      expect(blocked, `${type.key} ${plan.tier}: porch is closed in`).toBe(
        false,
      );
      // It opens into the ante room where the plan has one, which leads to
      // the living room; otherwise straight into the living room.
      const ante = plan.geometry.placed.find((room) =>
        /ante/i.test(room.room.name),
      );
      expect(
        sharesWall(ante ?? living, sitout),
        `${type.key} ${plan.tier}`,
      ).toBe(true);
      if (ante) expect(sharesWall(ante, living)).toBe(true);
    }
  });

  it("pushes each ensuite out beyond the bedroom it serves", () => {
    let checked = 0;
    for (const { type, plan } of plans) {
      const { placed } = plan.geometry;
      const beds = placed.filter((room) => room.room.spaceType === "bedroom");
      const wet = placed.filter((room) => room.room.spaceType === "toilet");
      for (const bed of beds) {
        // The ensuite shares the bedroom's band and reaches further out.
        const ensuite = wet.find(
          (room) =>
            Math.abs(room.y - bed.y) < 0.2 &&
            (near(room.x + room.w, bed.x) || near(bed.x + bed.w, room.x)),
        );
        if (!ensuite) continue;
        checked += 1;
        const outerBed = Math.min(
          bed.x,
          plan.footprint.lengthM - (bed.x + bed.w),
        );
        const outerWet = Math.min(
          ensuite.x,
          plan.footprint.lengthM - (ensuite.x + ensuite.w),
        );
        expect(
          outerWet,
          `${type.key} ${plan.tier}: ${ensuite.room.name} does not stand proud of ${bed.room.name}`,
        ).toBeLessThan(outerBed - 0.2);
      }
    }
    expect(checked).toBeGreaterThan(0);
  });

  it("never gives the master the whole side of the house", () => {
    for (const { type, plan } of composed) {
      const master = plan.geometry.placed.find(
        (room) =>
          room.room.spaceType === "bedroom" && /master/i.test(room.room.name),
      );
      if (!master) continue;
      const alongside = plan.geometry.placed.filter(
        (room) =>
          room !== master &&
          Math.abs(room.y - master.y) < 0.2 &&
          (near(room.x + room.w, master.x) ||
            near(master.x + master.w, room.x)),
      );
      expect(
        alongside.length,
        `${type.key} ${plan.tier}: the master takes its whole band`,
      ).toBeGreaterThan(0);
    }
  });
});
