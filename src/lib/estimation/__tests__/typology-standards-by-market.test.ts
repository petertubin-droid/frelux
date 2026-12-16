/**
 * An estimate cites the building codes of its own market. Kenyan and Ghanaian
 * Build-to-Roof estimates used to cite the Nigerian National Building Code,
 * German ones the England and Wales Approved Documents, Swedish ones the IRC.
 */
import { describe, expect, it } from "vitest";
import {
  calculateTypologyAssembly,
  resolveDefaultTypology,
} from "../typology-assemblies";
import { calculateBuildToRoof, DEFAULT_WASTAGE } from "../build-to-roof-engine";
import type { BuildToRoofInput } from "@/types/build-to-roof";

const geom = {
  building_length_m: 10,
  building_width_m: 8,
  floor_to_floor_height_m: 3,
  number_of_floors: 1,
};

const standardsFor = (market_code: string) =>
  calculateTypologyAssembly({
    ...geom,
    market_code,
    typology: resolveDefaultTypology(market_code),
  });

describe("building codes follow the market", () => {
  it("keeps each home market's own codes", () => {
    expect(standardsFor("NG").applicable_standards).toMatch(/Nigerian National Building Code/);
    expect(standardsFor("US").applicable_standards).toMatch(/IRC 2024/);
    expect(standardsFor("GB").applicable_standards).toMatch(/Approved Doc/);
    expect(standardsFor("AU").applicable_standards).toMatch(/AS\/NZS 4600/);
  });

  it.each([
    ["KE", /Kenya National Building Code/],
    ["GH", /Ghana Building Code/],
    ["IN", /IS 456/],
    ["CA", /National Building Code of Canada/],
    ["IE", /Irish/],
    ["ZA", /SANS 10400/],
  ])("%s cites its own code", (code, pattern) => {
    const r = standardsFor(code);
    expect(`${r.assembly_name} ${r.applicable_standards}`).toMatch(pattern);
  });

  it.each(["KE", "GH", "EG", "AE", "DE", "NL", "SE", "NO", "BR", "PH"])(
    "%s never cites another country's building regulations",
    (code) => {
      const r = standardsFor(code);
      const text = `${r.assembly_name} ${r.applicable_standards}`;
      expect(text).not.toMatch(/Nigerian|England & Wales|Approved Doc|IRC|IBC/);
    },
  );

  it("a Kenyan Build-to-Roof estimate does not mention Nigeria", () => {
    const input = {
      project_name: "Nairobi House",
      location: "Nairobi",
      building_type: "bungalow",
      number_of_floors: 1,
      measurement_unit: "m",
      market_code: "KE",
      building_length: 10,
      building_width: 8,
      floor_to_floor_height: 3,
      wall_thickness: 0.2,
      internal_wall_length: 12,
      internal_wall_thickness: 0.15,
      openings: [{ type: "door", width: 0.9, height: 2.1, count: 2 }],
      foundation_type: "strip_footing",
      foundation_depth: 0.9,
      foundation_width: 0.6,
      footing_thickness: 0.225,
      blinding_thickness: 0.05,
      hardcore_thickness: 0.15,
      dpc_length: 36,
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
      wastage: { ...DEFAULT_WASTAGE },
      prices: { cement_per_bag: 800, price_source: "user" },
      contingency_percent: 0,
    } as unknown as BuildToRoofInput;
    const r = calculateBuildToRoof(input);
    expect(JSON.stringify(r)).not.toMatch(/Nigeria|₦|NGN|tipper/);
    expect(r.assumptions.join(" ")).toMatch(/Kenya National Building Code/);
  });
});
