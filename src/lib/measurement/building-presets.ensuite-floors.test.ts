/**
 * Building templates: ensuite bedrooms, floors that are all costed, and the
 * tenant-house blocks.
 *
 * The owner's requirement is that every template is ensuite, and that a
 * multi-storey building costs the rooms on every floor rather than the ground
 * floor only. These tests hold the data to that, across all 32 markets, so a
 * preset added later cannot quietly drop either.
 */
import { describe, expect, it } from "vitest";
import {
  PRESET_MARKET_CODES,
  findBuildingPreset,
  getBuildingPresets,
  presetDwellingUnits,
  presetFloorBreakdown,
  presetToRoomDrafts,
  type BuildingPreset,
} from "./building-presets";

/** Every preset in every market, with the market code attached. */
const allPresets: Array<{ market: string; preset: BuildingPreset }> =
  PRESET_MARKET_CODES.flatMap((market) =>
    getBuildingPresets(market).map((preset) => ({ market, preset })),
  );

const residential = allPresets.filter(
  ({ preset }) =>
    preset.residential !== false &&
    preset.category !== "commercial" &&
    preset.category !== "industrial" &&
    preset.rooms.some((room) => room.spaceType === "bedroom"),
);

describe("ensuite bedrooms", () => {
  it("gives every bedroom in every residential preset an ensuite", () => {
    const failures: string[] = [];
    for (const { market, preset } of residential) {
      const bedrooms = preset.rooms
        .filter((room) => room.spaceType === "bedroom")
        .reduce((total, room) => total + room.quantity, 0);
      const ensuites = preset.rooms
        .filter((room) => room.ensuite)
        .reduce((total, room) => total + room.quantity, 0);
      if (ensuites < bedrooms) {
        failures.push(
          `${market}/${preset.id}: ${bedrooms} bedroom(s) but ${ensuites} ensuite(s)`,
        );
      }
    }
    expect(failures).toEqual([]);
  });

  it("keeps a visitors' toilet wherever a home receives guests", () => {
    const failures: string[] = [];
    for (const { market, preset } of residential) {
      const hasReception = preset.rooms.some((room) =>
        ["parlour", "living_room", "dining"].includes(room.spaceType),
      );
      const hasVisitors = preset.rooms.some((room) =>
        /visitors/i.test(room.label),
      );
      if (hasReception && !hasVisitors) {
        failures.push(`${market}/${preset.id}: no visitors' toilet`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("does not invent wet rooms for buildings with no bedrooms", () => {
    // A shop, warehouse or office has no bedroom, so nothing is added to it.
    // A mixed-use block does have flats above the shops and keeps its ensuites.
    const bedless = allPresets.filter(
      ({ preset }) =>
        !preset.rooms.some((room) => room.spaceType === "bedroom"),
    );
    expect(bedless.length).toBeGreaterThan(0);
    for (const { preset } of bedless) {
      expect(preset.rooms.some((room) => room.ensuite)).toBe(false);
    }
  });
});

describe("floors are all costed", () => {
  it("puts rooms on every storey of a multi-storey preset", () => {
    const multi = allPresets.filter(({ preset }) => (preset.storeys ?? 1) > 1);
    expect(multi.length).toBeGreaterThan(0);

    const failures: string[] = [];
    for (const { market, preset } of multi) {
      const storeys = preset.storeys ?? 1;
      const isBlock = (preset.units ?? 1) > 1;

      if (isBlock) {
        // A block repeats its units on each floor, so the breakdown is what
        // proves every floor carries area.
        const breakdown = presetFloorBreakdown(preset);
        if (breakdown.length !== storeys) {
          failures.push(
            `${market}/${preset.id}: ${breakdown.length} floor(s), expected ${storeys}`,
          );
        }
        if (breakdown.some((entry) => entry.areaM2 <= 0)) {
          failures.push(`${market}/${preset.id}: a floor has no area`);
        }
        continue;
      }

      const floors = new Set(preset.rooms.map((room) => room.floor ?? 0));
      for (let storey = 0; storey < storeys; storey += 1) {
        if (!floors.has(storey)) {
          failures.push(`${market}/${preset.id}: floor ${storey} is empty`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("costs the upstairs rooms of a duplex, not just the ground floor", () => {
    const duplex = findBuildingPreset("NG", "wa-4br-duplex")!;
    const breakdown = presetFloorBreakdown(duplex);

    expect(breakdown.length).toBe(2);
    const [ground, upper] = breakdown;
    expect(ground.floor).toBe(0);
    expect(upper.floor).toBe(1);
    // Both floors carry real area, and the bedrooms sit upstairs.
    expect(ground.areaM2).toBeGreaterThan(0);
    expect(upper.areaM2).toBeGreaterThan(0);

    const upperRooms = duplex.rooms.filter((room) => room.floor === 1);
    expect(
      upperRooms.filter((room) => room.spaceType === "bedroom").length,
    ).toBeGreaterThan(0);
    expect(upperRooms.filter((room) => room.ensuite).length).toBeGreaterThan(0);
  });

  it("keeps the ground floor for reception and circulation", () => {
    const duplex = findBuildingPreset("NG", "wa-4br-duplex")!;
    for (const spaceType of ["parlour", "kitchen", "staircase"] as const) {
      const room = duplex.rooms.find((r) => r.spaceType === spaceType);
      expect(room, spaceType).toBeTruthy();
      expect(room?.floor).toBe(0);
    }
  });
});

describe("tenant house blocks", () => {
  const tenantIds = [
    "wa-4x2br-flats-2storey",
    "wa-6x2br-flats-3storey",
    "wa-8x2br-flats-4storey",
    "wa-6x1br-flats-3storey",
    "wa-4x3br-flats-2storey",
    "wa-room-and-parlour-block",
    "wa-boys-quarters",
  ];

  it("offers every tenant template to the West African markets", () => {
    for (const market of ["NG", "GH", "CI"]) {
      const ids = getBuildingPresets(market).map((preset) => preset.id);
      for (const id of tenantIds) {
        expect(ids, `${market} is missing ${id}`).toContain(id);
      }
    }
  });

  it("states the six-flat block as 2 down, 2 middle, 2 up", () => {
    const block = findBuildingPreset("NG", "wa-6x2br-flats-3storey")!;
    expect(block.storeys).toBe(3);
    expect(block.unitsPerFloor).toBe(2);
    expect(presetDwellingUnits(block)).toBe(6);
  });

  it("costs six flats as six flats, and the staircase once per floor", () => {
    const block = findBuildingPreset("NG", "wa-6x2br-flats-3storey")!;
    const drafts = presetToRoomDrafts(block, "meters");

    const master = drafts.find((d) => d.label.startsWith("Master Bedroom"))!;
    expect(master.quantity).toBe(6); // one per flat
    expect(master.label).toContain("per flat");

    const ensuites = drafts.filter((d) => d.label.startsWith("Ensuite"));
    const ensuiteCount = ensuites.reduce((n, d) => n + d.quantity, 0);
    expect(ensuiteCount).toBe(12); // two bedrooms, six flats

    const staircase = drafts.find((d) => d.label.startsWith("Staircase"))!;
    // Shared rows are not multiplied by flats, but the stairwell repeats on
    // each of the three floors, as the floor breakdown already counts it.
    expect(staircase.quantity).toBe(3);
    expect(staircase.label).toContain("shared");
  });

  it("counts every floor of a block in the area breakdown", () => {
    const block = findBuildingPreset("NG", "wa-6x2br-flats-3storey")!;
    const breakdown = presetFloorBreakdown(block);
    expect(breakdown.map((entry) => entry.floor)).toEqual([0, 1, 2]);
    for (const entry of breakdown) {
      expect(entry.areaM2).toBeGreaterThan(0);
    }
  });

  it("keeps a single home as one dwelling", () => {
    const bungalow = findBuildingPreset("NG", "wa-3br-bungalow")!;
    expect(presetDwellingUnits(bungalow)).toBe(1);
    const drafts = presetToRoomDrafts(bungalow, "feet");
    expect(drafts.every((draft) => !draft.label.includes("per flat"))).toBe(
      true,
    );
  });
});
