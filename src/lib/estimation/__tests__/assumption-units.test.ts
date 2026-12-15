import { describe, expect, it } from "vitest";
import {
  calculateBuildToRoof,
  DEFAULT_LABOUR,
  DEFAULT_PRICES,
  DEFAULT_WASTAGE,
} from "@/lib/estimation/build-to-roof-engine";
import type { BuildToRoofInput } from "@/types/build-to-roof";

/**
 * The assumption text appended "m" to whatever number the reader typed, so a
 * feet estimate announced "Footing thickness: 0.74m" and a 0.74 ft footing read
 * as three quarters of a metre. Every metric label now prints the converted
 * value, and the metric estimate is unchanged.
 */
function makeInput(
  unit: "m" | "ft",
  overrides: Partial<BuildToRoofInput> = {},
): BuildToRoofInput {
  return {
    project_name: "Unit House",
    location: "Lagos",
    building_type: "bungalow",
    number_of_floors: 1,
    measurement_unit: unit,
    building_length: 10,
    building_width: 8,
    floor_to_floor_height: 3,
    wall_thickness: 0.225,
    internal_wall_length: 12,
    internal_wall_thickness: 0.15,
    openings: [
      { type: "door", width: 0.9, height: 2.1, count: 6 },
      { type: "window", width: 1.2, height: 1.2, count: 8 },
    ],
    foundation_type: "strip_footing",
    foundation_depth: 0.9,
    foundation_width: 0.6,
    footing_thickness: 0.225,
    blinding_thickness: 0.05,
    hardcore_thickness: 0.15,
    dpc_length: 48,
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
    ...overrides,
  } as BuildToRoofInput;
}

const find = (lines: string[], needle: string) =>
  lines.find((line) => line.startsWith(needle));

describe("assumption units", () => {
  it("prints the metric footing thickness in a metric estimate", () => {
    const r = calculateBuildToRoof(makeInput("m"));
    expect(find(r.assumptions, "Footing thickness:")).toBe(
      "Footing thickness: 0.225m",
    );
  });

  it("converts a feet estimate to metres instead of relabelling the feet", () => {
    // 0.74 ft footing is 0.2256 m, and 0.164 ft blinding is 0.05 m.
    const r = calculateBuildToRoof(
      makeInput("ft", {
        building_length: 32.81,
        building_width: 26.25,
        floor_to_floor_height: 9.84,
        wall_thickness: 0.738,
        internal_wall_length: 39.37,
        internal_wall_thickness: 0.492,
        foundation_depth: 2.95,
        foundation_width: 1.97,
        footing_thickness: 0.74,
        blinding_thickness: 0.164,
        hardcore_thickness: 0.492,
        roof_overhang: 1.97,
        dpc_length: 157.5,
      }),
    );
    const footing = find(r.assumptions, "Footing thickness:")!;
    const metres = Number(
      footing.replace("Footing thickness: ", "").replace("m", ""),
    );
    expect(metres).toBeGreaterThan(0.2);
    expect(metres).toBeLessThan(0.25);
    expect(footing).not.toContain("0.74m");
  });

  it("states the blockwork courses and the trench in metres", () => {
    const r = calculateBuildToRoof(makeInput("m"));
    const line = find(r.assumptions, "Foundation blockwork:")!;
    expect(line).toContain("4 courses");
    expect(line).toContain("0.9m trench");
  });

});
