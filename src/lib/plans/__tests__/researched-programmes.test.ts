/**
 * A researched programme has to be traceable, and it has to reach the plan.
 *
 * The reported gap: only the two bedroom bungalow followed the owner's sample,
 * every other type came from the zoned packer. This holds the researched batch
 * to its sources and to the plan builder, and holds the packer in place for the
 * types that have no research yet.
 */

import { describe, expect, it } from "vitest";
import {
  RESEARCHED_PROGRAMMES,
  researchFor,
  researchedRoomsFor,
} from "../researched-programmes";
import { buildPlanSpecifications } from "../plan-presets";
import {
  BUILDING_TYPE_CATALOGUE,
  findBuildingTypeProgramme,
} from "@/lib/measurement/building-type-catalogue";

describe("researched programmes", () => {
  it("cites a source and a basis for every researched type", () => {
    for (const [key, entry] of Object.entries(RESEARCHED_PROGRAMMES)) {
      expect(entry.sources.length, key).toBeGreaterThan(0);
      expect(entry.basis.length, key).toBeGreaterThan(30);
      expect(entry.rooms.length, key).toBeGreaterThan(5);
    }
  });

  it("only names types the catalogue publishes", () => {
    for (const key of Object.keys(RESEARCHED_PROGRAMMES)) {
      expect(findBuildingTypeProgramme(key), key).toBeTruthy();
    }
  });

  it("carries the bedroom count the type promises", () => {
    for (const [key, entry] of Object.entries(RESEARCHED_PROGRAMMES)) {
      const type = findBuildingTypeProgramme(key)!;
      const bedrooms = entry.rooms
        .filter((room) => room.spaceType === "bedroom")
        .reduce((total, room) => total + (room.quantity ?? 1), 0);
      expect(bedrooms, key).toBe(type.bedrooms);
    }
  });

  it("reaches the plan: a researched master bedroom keeps its researched size", () => {
    const type = findBuildingTypeProgramme("3br-bungalow")!;
    const standard = buildPlanSpecifications(type).find(
      (plan) => plan.tier === "standard" && plan.variant === "A",
    )!;
    const master = standard.rooms.find((room) => room.name === "Master Bedroom")!;
    // Researched at 4.0 x 4.0 m; the tier scale is the only change.
    expect(master.lengthM).toBeGreaterThanOrEqual(3.8);
    expect(master.widthM).toBeGreaterThanOrEqual(3.8);
    expect(master.areaM2).toBeGreaterThan(14);
  });

  it("leaves an unresearched type on the packer", () => {
    const type = findBuildingTypeProgramme("2br-bungalow")!;
    expect(researchedRoomsFor(type.key)).toBeNull();
    expect(researchFor(type.key)).toBeNull();
    // The packer still produces a full schedule for it.
    const plans = buildPlanSpecifications(type);
    expect(plans).toHaveLength(6);
    expect(plans[0].rooms.length).toBeGreaterThan(3);
  });

  it("does not regress any type to an empty plan", () => {
    for (const type of BUILDING_TYPE_CATALOGUE) {
      for (const plan of buildPlanSpecifications(type)) {
        expect(plan.rooms.length, `${type.key} ${plan.id}`).toBeGreaterThan(3);
        expect(plan.floorAreaM2, plan.id).toBeGreaterThan(20);
      }
    }
  });
});
