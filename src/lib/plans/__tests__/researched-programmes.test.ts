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
  SAMPLE_BASED_PROGRAMMES,
  researchFor,
  researchedRoomsFor,
  unresearchedTypes,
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
      // A house has many rooms; a shop unit legitimately has four.
      const type = findBuildingTypeProgramme(key)!;
      expect(entry.rooms.length, key).toBeGreaterThan(type.residential ? 5 : 3);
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
      // Commercial types report zero bedrooms while carrying guest rooms, so
      // the promise is only meaningful for the residential ones.
      if (!type.residential) continue;
      const bedrooms = entry.rooms
        .filter((room) => room.spaceType === "bedroom")
        .reduce((total, room) => total + (room.quantity ?? 1), 0);
      expect(bedrooms, key).toBe(type.bedrooms);
    }
  });

  it("reaches the plan: a researched master bedroom keeps its researched size", () => {
    const type = findBuildingTypeProgramme("3br-bungalow")!;
    const standard = buildPlanSpecifications(type, "NG").find(
      (plan) => plan.tier === "standard" && plan.variant === "A",
    )!;
    const master = standard.rooms.find(
      (room) => room.name === "Master Bedroom",
    )!;
    // Researched at 4.0 x 4.0 m; the tier scale is the only change.
    expect(master.lengthM).toBeGreaterThanOrEqual(3.8);
    expect(master.widthM).toBeGreaterThanOrEqual(3.8);
    expect(master.areaM2).toBeGreaterThan(14);
  });

  it("accounts for every catalogue type: researched, or the owner's sample", () => {
    // The two open items closed: no type is left on the packer by default. A
    // type is either researched with a source, or declared sample-based with a
    // reason, and this list is empty.
    const missing = unresearchedTypes(
      BUILDING_TYPE_CATALOGUE.map((type) => type.key),
    );
    expect(missing).toEqual([]);
    // The sample-based entry is a declaration, not a programme: it must say why.
    expect(SAMPLE_BASED_PROGRAMMES["2br-bungalow"].note.length).toBeGreaterThan(
      60,
    );
  });

  it("leaves a sample-based type on its own schedule", () => {
    const type = findBuildingTypeProgramme("2br-bungalow")!;
    expect(researchedRoomsFor(type.key)).toBeNull();
    expect(researchFor(type.key)).toBeNull();
    // The packer still produces a full schedule for it.
    const plans = buildPlanSpecifications(type, "NG");
    expect(plans).toHaveLength(6);
    expect(plans[0].rooms.length).toBeGreaterThan(3);
  });

  it("does not regress any type to an empty plan", () => {
    for (const type of BUILDING_TYPE_CATALOGUE) {
      for (const plan of buildPlanSpecifications(type, "NG")) {
        expect(plan.rooms.length, `${type.key} ${plan.id}`).toBeGreaterThan(3);
        expect(plan.floorAreaM2, plan.id).toBeGreaterThan(20);
      }
    }
  });
});

/**
 * The England space standard fixes a gross internal area per type, so a
 * researched programme has to fit inside it. Rooms sum to just under the
 * published figure, because the gross area also counts partitions, ducts and
 * stair voids that are not rooms.
 */
describe("researched areas sit inside the published standard", () => {
  const GIA: Record<string, number> = {
    "1br-apartment": 50,
    "2br-apartment": 70,
    "3br-terrace": 93,
    "4br-semi-detached": 106,
    "5br-duplex": 119,
    "3br-penthouse": 86,
    "1br-bungalow": 50,
    studio: 37,
    "2br-terrace": 79,
    "2br-duplex": 79,
    "2br-maisonette": 79,
    "4br-terrace": 106,
    "4br-townhouse": 112,
    "5br-detached": 110,
    "6br-mansion": 123,
  };

  it.each(Object.entries(GIA))("%s fits its published area", (key, area) => {
    const entry = RESEARCHED_PROGRAMMES[key];
    expect(entry, key).toBeTruthy();
    const rooms = entry.rooms.reduce(
      (total, room) => total + room.l * room.w * (room.quantity ?? 1),
      0,
    );
    expect(rooms / area).toBeGreaterThanOrEqual(0.9);
    expect(rooms / area).toBeLessThanOrEqual(1);
  });

  it("keeps every bedroom above the standard's minimum", () => {
    for (const [key, entry] of Object.entries(RESEARCHED_PROGRAMMES)) {
      for (const room of entry.rooms.filter(
        (candidate) => candidate.spaceType === "bedroom",
      )) {
        const area = room.l * room.w;
        // 11.5 m2 for a double, 7.5 m2 for a single; the narrowest bedroom
        // dimension is 2.15 m for a single and 2.55 m for a double.
        expect(area, `${key} ${room.label}`).toBeGreaterThanOrEqual(7.5);
        expect(
          Math.min(room.l, room.w),
          `${key} ${room.label}`,
        ).toBeGreaterThanOrEqual(2.15);
      }
    }
  });
});
