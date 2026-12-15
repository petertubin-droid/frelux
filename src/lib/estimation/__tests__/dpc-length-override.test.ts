import { describe, expect, it } from "vitest";
import {
  calculateBuildToRoof,
  DEFAULT_LABOUR,
  DEFAULT_PRICES,
  DEFAULT_WASTAGE,
} from "@/lib/estimation/build-to-roof-engine";
import type { BuildToRoofInput } from "@/types/build-to-roof";

/**
 * The DPC length field used to switch the line on and nothing else: the
 * quantity always came from perimeter plus internal walls, so a reader who
 * measured 42 m off a drawing was charged for a different run.
 */
function makeInput(dpc_length: number): BuildToRoofInput {
  return {
    project_name: "DPC House",
    location: "Lagos",
    building_type: "bungalow",
    number_of_floors: 1,
    measurement_unit: "m",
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
    dpc_length,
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
  } as BuildToRoofInput;
}

const dpcLine = (r: ReturnType<typeof calculateBuildToRoof>) =>
  r.stages
    .flatMap((stage) => stage.quantities)
    .find((q) => q.label === "DPC length");

describe("DPC length", () => {
  it("uses the length the reader entered, not the derived run", () => {
    // Perimeter 2(10 + 8) = 36 m plus a 12 m internal run is 48 m derived.
    const line = dpcLine(calculateBuildToRoof(makeInput(42)));
    expect(line, "DPC line").toBeDefined();
    expect(line!.base_quantity).toBe(42);
  });

  it("shows the derived run beside the entered length", () => {
    const line = dpcLine(calculateBuildToRoof(makeInput(42)));
    const detail = JSON.stringify(line);
    expect(detail).toContain("48");
  });

  it("omits the line when the field is zero", () => {
    expect(dpcLine(calculateBuildToRoof(makeInput(0)))).toBeUndefined();
  });
});
