import { describe, expect, it } from "vitest";

import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";
import { referencePlanFor } from "@/lib/plans/reference-plans";
import { buildPlanSpecifications, tierWetPlan } from "@/lib/plans/plan-presets";

/**
 * The wet-room and wardrobe programme the owner specifies, held across every
 * residential type and every tier. A plan that quietly drops an ensuite, or
 * gives an economy brief a visitor's WC it does not have, fails here.
 */
// A studio declares a bedroom but models its sleeping area as a living room, so
// it has no bedroom room to give an ensuite. The tier rules are asserted on the
// briefs that model bedrooms.
const residential = BUILDING_TYPE_CATALOGUE.filter(
  (type) =>
    type.residential && type.rooms.some((room) => room.spaceType === "bedroom"),
);

const plans = residential.flatMap((type) =>
  buildPlanSpecifications(type, "NG").map((plan) => ({ type, plan })),
);
// Types drawn from a supplied plan (reference-plans.ts) are set out as drawn,
// not by the composer, so the composer's rules are checked on the others and
// the drawings are checked in reference-plans.test.ts.
const composed = plans.filter(({ type }) => !referencePlanFor(type.key));


const wetOf = (plan: (typeof plans)[number]["plan"]) =>
  plan.rooms.filter(
    (room) => room.spaceType === "toilet" || room.spaceType === "bathroom",
  );

const generalOf = (plan: (typeof plans)[number]["plan"]) =>
  wetOf(plan).filter((room) => /^general/i.test(room.name));

const visitorOf = (plan: (typeof plans)[number]["plan"]) =>
  wetOf(plan).filter((room) => /v\.?w\.?c/i.test(room.name));

const bedroomsOf = (plan: (typeof plans)[number]["plan"]) =>
  plan.rooms.filter((room) => room.spaceType === "bedroom");

describe("tier wet-room programme", () => {
  it("gives economy a master ensuite and one general toilet at the lobby end", () => {
    for (const { type, plan } of composed.filter(
      (entry) => entry.plan.tier === "economy",
    )) {
      const bedrooms = bedroomsOf(plan);
      expect(bedrooms, type.key).toHaveLength(type.bedrooms);
      expect(
        bedrooms.filter((room) => room.ensuite),
        type.key,
      ).toHaveLength(1);
      expect(
        bedrooms[0].ensuite,
        `${type.key}: the master is the ensuite`,
      ).toBe(true);
      expect(generalOf(plan), type.key).toHaveLength(1);
      // A house of two storeys keeps a WC on the floor where visitors are
      // received when its bedrooms and their toilets are all upstairs.
      const storeys = plan.geometry.storeys ?? 1;
      expect(visitorOf(plan).length, type.key).toBeLessThanOrEqual(
        storeys > 1 ? 1 : 0,
      );
    }
  });

  it("gives standard two ensuite rooms plus a general toilet, or a visitor's WC on a two bedroom brief", () => {
    for (const { type, plan } of composed.filter(
      (entry) => entry.plan.tier === "standard",
    )) {
      const bedrooms = bedroomsOf(plan);
      const ensuite = bedrooms.filter((room) => room.ensuite);
      if (bedrooms.length <= 2) {
        expect(ensuite, type.key).toHaveLength(bedrooms.length);
        expect(visitorOf(plan), type.key).toHaveLength(1);
        expect(generalOf(plan), type.key).toHaveLength(0);
      } else {
        expect(ensuite, type.key).toHaveLength(2);
        expect(generalOf(plan), type.key).toHaveLength(1);
      }
    }
  });

  it("gives luxury an ensuite for every bedroom and a visitor's WC", () => {
    for (const { type, plan } of composed.filter(
      (entry) => entry.plan.tier === "luxury",
    )) {
      const bedrooms = bedroomsOf(plan);
      expect(
        bedrooms.filter((room) => room.ensuite),
        type.key,
      ).toHaveLength(bedrooms.length);
      expect(visitorOf(plan), type.key).toHaveLength(1);
      expect(generalOf(plan), type.key).toHaveLength(0);
    }
  });

  it("keeps the bedroom count the brief states", () => {
    for (const { type, plan } of plans) {
      expect(bedroomsOf(plan), `${type.key} ${plan.tier}`).toHaveLength(
        type.bedrooms,
      );
    }
  });

  it("gives every bedroom wardrobe space in standard and luxury, the master in economy", () => {
    for (const { type, plan } of composed) {
      const bedrooms = bedroomsOf(plan);
      for (const bedroom of bedrooms) {
        const isMaster = /master/i.test(bedroom.name);
        const expected = isMaster || plan.tier !== "economy";
        expect(
          bedroom.wardrobe,
          `${type.key} ${plan.tier} ${bedroom.name}`,
        ).toBe(expected);
      }
      // The master's wardrobe is a walk-in, so it is a room the plan prices.
      expect(
        plan.rooms.some((room) => /^master wardrobe/i.test(room.name)),
        type.key,
      ).toBe(true);
    }
  });

  it("never leaves a bedroom without a toilet to use", () => {
    for (const { type, plan } of plans) {
      const bedrooms = bedroomsOf(plan);
      const shared = generalOf(plan).length;
      const withoutEnsuite = bedrooms.filter((room) => !room.ensuite).length;
      expect(
        shared > 0 || withoutEnsuite === 0,
        `${type.key} ${plan.tier}: ${withoutEnsuite} bedrooms have no ensuite and no general toilet`,
      ).toBe(true);
    }
  });
});

describe("tierWetPlan", () => {
  it("is the single statement of the rules", () => {
    expect(tierWetPlan(2, "economy")).toEqual({
      ensuites: 1,
      general: 1,
      visitor: false,
    });
    expect(tierWetPlan(2, "standard")).toEqual({
      ensuites: 2,
      general: 0,
      visitor: true,
    });
    expect(tierWetPlan(3, "standard")).toEqual({
      ensuites: 2,
      general: 1,
      visitor: false,
    });
    expect(tierWetPlan(6, "luxury")).toEqual({
      ensuites: 6,
      general: 0,
      visitor: true,
    });
  });
});
