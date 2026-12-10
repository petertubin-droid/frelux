/**
 * Every building template, in every market, through every engine that reads
 * templates.
 *
 * The templates are a shared utility: a contractor picks "4 Bedroom Duplex" or
 * "Clinic" once and every tool measures that building. That only holds if each
 * template is complete (rooms with real sizes, storeys stated, rooms placed on
 * floors) and each engine gets a finite, positive answer from it. This suite
 * walks all 32 markets, so a template that cannot be calculated by one engine
 * fails here before it reaches a quote.
 */
import { describe, expect, it } from "vitest";
import {
  getBuildingPresets,
  PRESET_MARKET_CODES,
  presetFootprint,
  presetToRoomDrafts,
  presetDwellingUnits,
  seedProjectWithPreset,
  type BuildingPreset,
} from "../building-presets";
import {
  createAppliedBuildingFromPreset,
  derivedBuildingEnvelope,
} from "../building-schedule";
import { createMeasurementProject } from "../factory";
import {
  presetBuildToRoofPatch,
  presetElevationPatch,
  presetOpeningCounts,
  presetOpeningGroups,
} from "../template-engine-inputs";
import { surfacesFromPreset } from "@/lib/estimation/building-surfaces";
import {
  drywallTakeoffFromSchedule,
  masonryTakeoffFromSchedule,
  plasteringTakeoffFromSchedule,
} from "@/lib/estimation/building-schedule-takeoff";
import { calculateMathematicalElevation } from "@/lib/engineering/mathematical-elevation-engine";
import {
  calculateBuildToRoof,
  DEFAULT_LABOUR,
  DEFAULT_PRICES,
  DEFAULT_WASTAGE,
} from "@/lib/estimation/build-to-roof-engine";
import type { BuildToRoofInput, BuildingType } from "@/types/build-to-roof";

const finitePositive = (n: number | null | undefined) =>
  typeof n === "number" && Number.isFinite(n) && n > 0;

const ALL: Array<{ market: string; preset: BuildingPreset }> = [];
for (const market of PRESET_MARKET_CODES) {
  for (const preset of getBuildingPresets(market)) ALL.push({ market, preset });
}

const tag = (market: string, preset: BuildingPreset) =>
  `${market} ${preset.id}`;

describe("every template is a complete building", () => {
  it("covers all 32 markets, each with a full catalogue and no duplicate ids", () => {
    expect(PRESET_MARKET_CODES).toHaveLength(32);
    for (const market of PRESET_MARKET_CODES) {
      const ids = getBuildingPresets(market).map((p) => p.id);
      // The twelve one to three bedroom catalogue homes plus the market's own
      // houses; a shape the curated set already covers is not added twice.
      expect(ids.length, market).toBeGreaterThanOrEqual(12);
      expect(new Set(ids).size, `${market} ids are unique`).toBe(ids.length);
    }
  });

  it("offers only one to three bedroom homes", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      expect(preset.residential, `${id} is residential`).not.toBe(false);
      expect(preset.category ?? "residential", id).toBe("residential");
      expect(preset.bedrooms, id).toBeGreaterThanOrEqual(1);
      expect(preset.bedrooms, id).toBeLessThanOrEqual(3);
    }
  });

  it("gives every room a real size, height, count and storey", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      expect(preset.rooms.length, id).toBeGreaterThan(0);
      expect(preset.storeys, `${id} states its storeys`).toBeGreaterThanOrEqual(
        1,
      );
      expect(preset.wallHeightM, id).toBeGreaterThanOrEqual(2.3);
      expect(preset.wallHeightM, id).toBeLessThanOrEqual(8);
      for (const room of preset.rooms) {
        const rid = `${id} / ${room.label}`;
        expect(room.lengthM, rid).toBeGreaterThanOrEqual(0.9);
        expect(room.widthM, rid).toBeGreaterThanOrEqual(0.9);
        expect(Number.isInteger(room.quantity) && room.quantity >= 1, rid).toBe(
          true,
        );
        expect(room.doors, rid).toBeGreaterThanOrEqual(0);
        expect(room.windows, rid).toBeGreaterThanOrEqual(0);
        expect(room.floor, `${rid} is placed on a floor`).toBeDefined();
        expect(room.floor!, rid).toBeLessThan(preset.storeys!);
        if (room.spaceType === "bedroom") {
          expect(room.lengthM * room.widthM, rid).toBeGreaterThanOrEqual(6);
        }
      }
    }
  });

  it("has a wet room in every building and a stair in every multi-storey one", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      expect(
        preset.rooms.some(
          (r) => r.spaceType === "toilet" || r.spaceType === "bathroom",
        ),
        `${id} has a toilet or bathroom`,
      ).toBe(true);
      const stair = preset.rooms.some((r) => r.spaceType === "staircase");
      if (preset.storeys! > 1) expect(stair, `${id} has a way up`).toBe(true);
      else expect(stair, `${id} is one storey without a stair`).toBe(false);
    }
  });

  it("reads one dwelling (flat, apartment, studio, penthouse) as one storey", () => {
    for (const { market, preset } of ALL) {
      if (presetDwellingUnits(preset) > 1) continue;
      if (
        /apartment|flat|condo|studio|penthouse|bedsitter|bachelor|bhk/i.test(
          preset.label,
        ) &&
        !/duplex|maisonette|town ?house|flats|block/i.test(preset.label)
      ) {
        expect(presetFootprint(preset).storeys, tag(market, preset)).toBe(1);
      }
    }
  });
});

describe("every engine can calculate every template", () => {
  it("footprint: storeys, floors, envelope and partition run are measured, not guessed", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      const fp = presetFootprint(preset);
      expect(fp.storeys, id).toBe(preset.storeys);
      expect(fp.floorAreasM2, id).toHaveLength(fp.storeys);
      for (const a of fp.floorAreasM2) expect(finitePositive(a), id).toBe(true);
      expect(
        fp.lengthM * fp.widthM,
        `${id} envelope holds its largest floor`,
      ).toBeGreaterThanOrEqual(Math.max(...fp.floorAreasM2) * 0.99);
      expect(fp.floorAreaM2, id).toBeCloseTo(
        fp.floorAreasM2.reduce((s, a) => s + a, 0),
        0,
      );
      expect(finitePositive(fp.internalWallLengthM), id).toBe(true);
      expect(["room_schedule", "minimum_enclosure"], id).toContain(
        fp.partitionBasis,
      );
      expect(fp.assumptions.length, id).toBeGreaterThan(0);
    }
  });

  it("room calculators: the applied schedule measures the same in feet and metres", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      const m = createAppliedBuildingFromPreset(preset, "meters");
      const ft = createAppliedBuildingFromPreset(preset, "feet");
      for (const key of [
        "floorAreaM2",
        "grossWallAreaM2",
        "netWallAreaM2",
        "wallRunM",
      ] as const) {
        expect(finitePositive(m.totals[key]), `${id} ${key}`).toBe(true);
        // Feet are rounded to 0.1 ft in the drafts, so allow that rounding.
        expect(
          Math.abs(ft.totals[key] - m.totals[key]) / m.totals[key],
          `${id} ${key}`,
        ).toBeLessThan(0.03);
      }
      expect(m.totals.netWallAreaM2, id).toBeLessThan(m.totals.grossWallAreaM2);
      expect(m.template?.storeys, id).toBe(preset.storeys);

      const env = derivedBuildingEnvelope(m);
      expect("reason" in env, id).toBe(false);
      if (!("reason" in env)) {
        expect(env.storeys, id).toBe(preset.storeys);
        expect(env.storeysSource, id).toBe("template");
      }
    }
  });

  it("room calculators: seeding a measurement project keeps every room", () => {
    for (const { market, preset } of ALL) {
      for (const context of ["painting", "screeding"] as const) {
        const seeded = seedProjectWithPreset(
          createMeasurementProject(context),
          market,
          preset.id,
          context,
        );
        expect(seeded.projectMode, tag(market, preset)).toBe("house_building");
        expect(seeded.sections[0].groups, tag(market, preset)).toHaveLength(
          presetToRoomDrafts(preset, "meters").length,
        );
      }
    }
  });

  it("masonry, plaster and drywall engines take the whole schedule", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      const { schedule } = createAppliedBuildingFromPreset(preset, "meters");
      const masonry = masonryTakeoffFromSchedule(schedule, {
        marketCode: market,
      });
      expect(
        finitePositive(masonry.result.netWallAreaM2),
        `${id} masonry`,
      ).toBe(true);
      expect(
        finitePositive(masonry.result.unitsRequiredGross),
        `${id} masonry units`,
      ).toBe(true);
      const plaster = plasteringTakeoffFromSchedule(
        schedule,
        { marketCode: market } as never,
        2,
      );
      expect(finitePositive(plaster.measuredAreaM2), `${id} plaster area`).toBe(
        true,
      );
      expect(
        finitePositive(plaster.result.cementBagsRequired),
        `${id} plaster cement`,
      ).toBe(true);
      const drywall = drywallTakeoffFromSchedule(schedule, {
        marketCode: market,
      } as never);
      expect(
        finitePositive(drywall.result.netWallAreaM2),
        `${id} drywall`,
      ).toBe(true);
      expect(
        finitePositive(drywall.result.boardSheets),
        `${id} drywall sheets`,
      ).toBe(true);
    }
  });

  it("inside and outside surfaces are both measured from every template", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      const s = surfacesFromPreset(preset, { marketCode: market });
      expect(s.storeys, id).toBe(preset.storeys);
      expect(s.internal, `${id} internal face`).not.toBeNull();
      expect(finitePositive(s.external.netAreaM2), `${id} external`).toBe(true);
      expect(finitePositive(s.internal!.netAreaM2), `${id} internal`).toBe(
        true,
      );
    }
  });

  it("the opening schedule is exactly the rooms' doors and windows", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      const counts = presetOpeningCounts(preset);
      const groups = presetOpeningGroups(preset, market);
      const sum = (cat: string) =>
        groups
          .filter((g) => g.category === cat)
          .reduce((n, g) => n + g.count, 0);
      expect(sum("window"), id).toBe(counts.windows);
      expect(sum("entrance_door") + sum("internal_door"), id).toBe(
        counts.doors,
      );
      expect(
        counts.entranceDoors,
        `${id} has an entrance`,
      ).toBeGreaterThanOrEqual(1);
      for (const g of groups) {
        expect(
          finitePositive(g.widthMm) && finitePositive(g.heightMm),
          id,
        ).toBe(true);
      }
    }
  });

  it("Mathematical Plan Elevation runs on every template with its stated storeys", () => {
    for (const { market, preset } of ALL) {
      const id = tag(market, preset);
      const patch = presetElevationPatch(preset);
      const result = calculateMathematicalElevation({
        ...patch,
        market_code: market,
      });
      expect(result, id).toBeDefined();
      expect(result.input.storeys, id).toBe(patch.storeys);
      expect(result.input.building_length, id).toBeCloseTo(
        patch.building_length,
        6,
      );
    }
  });

  it("Build to Roof prices every template, identically in metres and feet", () => {
    const base = (over: Partial<BuildToRoofInput>): BuildToRoofInput =>
      ({
        project_name: "Template",
        location: "",
        building_type: "bungalow",
        number_of_floors: 1,
        measurement_unit: "m",
        building_length: 12,
        building_width: 9,
        floor_to_floor_height: 3,
        wall_thickness: 0.225,
        internal_wall_length: 14,
        internal_wall_thickness: 0.15,
        openings: [],
        foundation_type: "strip_footing",
        foundation_depth: 0.9,
        foundation_width: 0.6,
        footing_thickness: 0.225,
        blinding_thickness: 0.05,
        hardcore_thickness: 0.15,
        dpc_length: 100,
        block_size: "9inch",
        block_length: 18,
        block_height: 9,
        block_width: 9,
        concrete_mix_cement: 1,
        concrete_mix_sand: 2,
        concrete_mix_granite: 4,
        mortar_mix_cement: 1,
        mortar_mix_sand: 6,
        roof_type: "gable",
        roof_pitch_degrees: 30,
        roof_overhang: 0.6,
        roofing_material: "long_span_aluminium",
        structural_members: [],
        has_engineer_schedule: false,
        wastage: DEFAULT_WASTAGE,
        prices: DEFAULT_PRICES,
        labour: DEFAULT_LABOUR,
        contingency_percent: 5,
        ...over,
      }) as BuildToRoofInput;
    // One market per housing profile keeps the run fast; the patch is the
    // same function for every market of a profile.
    const seen = new Set<string>();
    for (const { market, preset } of ALL) {
      const key = preset.id;
      if (seen.has(key)) continue;
      seen.add(key);
      const id = tag(market, preset);
      const m = presetBuildToRoofPatch(preset, market, "m");
      const ft = presetBuildToRoofPatch(preset, market, "ft");
      const rm = calculateBuildToRoof(
        base({ ...m, building_type: m.building_type as BuildingType }),
      );
      // The whole form switches unit, not only the template's fields.
      const F = 1 / 0.3048;
      const rf = calculateBuildToRoof(
        base({
          internal_wall_thickness: 0.15 * F,
          foundation_depth: 0.9 * F,
          foundation_width: 0.6 * F,
          footing_thickness: 0.225 * F,
          blinding_thickness: 0.05 * F,
          hardcore_thickness: 0.15 * F,
          dpc_length: 100 * F,
          roof_overhang: 0.6 * F,
          ...ft,
          building_type: ft.building_type as BuildingType,
          measurement_unit: "ft",
        }),
      );
      expect(rm.total_floor_area, id).toBeGreaterThan(0);
      expect(finitePositive(rm.grand_total), `${id} grand total`).toBe(true);
      // The geometry is the same building to within the 0.01 ft the form
      // rounds to.
      expect(
        Math.abs(rf.total_floor_area - rm.total_floor_area) /
          rm.total_floor_area,
        id,
      ).toBeLessThan(0.001);
      // The money can step at a slab-design boundary: a 3.800 m panel and a
      // 3.799 m one sit either side of a 25 mm thickness step in the deflection
      // check. That is the code check behaving, not a unit error, so the
      // allowance is the size of one step on a duplex's slab.
      expect(
        Math.abs(rf.grand_total - rm.grand_total) / rm.grand_total,
        id,
      ).toBeLessThan(0.02);
    }
  });
});

describe("Build to Roof receives the template on the keys its engine reads", () => {
  it("sets wall thickness, roof pitch, partitions and openings, not dead keys", () => {
    const preset = getBuildingPresets("NG")[0];
    const patch = presetBuildToRoofPatch(preset, "NG", "m") as Record<
      string,
      unknown
    >;
    // The page used to write external_wall_thickness and roof_pitch, which the
    // engine never reads, so every template ran on the form's 225 mm / 30°.
    expect(patch).not.toHaveProperty("external_wall_thickness");
    expect(patch).not.toHaveProperty("roof_pitch");
    for (const key of [
      "wall_thickness",
      "roof_pitch_degrees",
      "internal_wall_length",
      "number_of_floors",
      "openingGroups",
    ]) {
      expect(patch, key).toHaveProperty(key);
    }
  });
});
