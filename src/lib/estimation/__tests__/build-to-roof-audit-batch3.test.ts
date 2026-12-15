// Guards for Build-to-Roof audit item 18 (a mix per element) and later batches.
// Each test names the wrong figure it would catch.
import { describe, expect, it } from "vitest";
import {
  calculateBuildToRoof,
  DEFAULT_LABOUR,
  DEFAULT_PRICES,
  DEFAULT_WASTAGE,
  frameMix,
  validateBuildToRoofInput,
} from "@/lib/estimation/build-to-roof-engine";
import type { BuildToRoofInput } from "@/types/build-to-roof";

function input(overrides: Partial<BuildToRoofInput> = {}): BuildToRoofInput {
  return {
    project_name: "Batch 3",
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
    ...overrides,
  } as BuildToRoofInput;
}

const allMaterials = (r: ReturnType<typeof calculateBuildToRoof>) =>
  r.stages.flatMap((s) => s.materials);
const allQuantities = (r: ReturnType<typeof calculateBuildToRoof>) =>
  r.stages.flatMap((s) => s.quantities);

const cementBags = (r: ReturnType<typeof calculateBuildToRoof>, re: RegExp) =>
  allMaterials(r)
    .filter((m) => /cement/i.test(m.label) && re.test(m.label))
    .reduce((s, m) => s + m.final_quantity, 0);

describe("18. a concrete mix per element", () => {
  it("leaves the frame on the concrete mix when no frame mix is entered", () => {
    const i = input();
    expect(frameMix(i)).toEqual({ cement: 1, sand: 2, granite: 4 });
  });

  it("a richer frame mix needs more cement in the frame and nowhere else", () => {
    const base = calculateBuildToRoof(input());
    const rich = calculateBuildToRoof(
      input({ frame_mix_cement: 1, frame_mix_sand: 1.5, frame_mix_granite: 3 }),
    );
    expect(cementBags(base, /structural/i)).toBeGreaterThan(0);
    expect(cementBags(rich, /structural/i)).toBeGreaterThan(
      cementBags(base, /structural/i),
    );
    expect(cementBags(rich, /foundation\)/i)).toBeCloseTo(
      cementBags(base, /foundation\)/i),
      6,
    );
    expect(rich.assumptions.join(" ")).toMatch(/frame 1:1\.5:3/);
  });

  it("refuses a frame mix with sand and granite but no cement part", () => {
    const errors = validateBuildToRoofInput(
      input({ frame_mix_sand: 2, frame_mix_granite: 4 }),
    );
    expect(errors.join(" ")).toMatch(/Frame mix needs a cement part/);
  });

  it("refuses a zero frame cement part", () => {
    const errors = validateBuildToRoofInput(input({ frame_mix_cement: 0 }));
    expect(errors.join(" ")).toMatch(/Frame mix cement part/);
  });
});
