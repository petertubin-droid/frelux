import { describe, expect, it } from "vitest";
import {
  aLine,
  classifyAashto,
  classifySoil,
  classifyUscs,
  consistencyFromCu,
  densityFromN60,
  regionalSoilEstimate,
  resolveSoilBasis,
  screenFoundation,
  stroudF1,
  swellFromPi,
  validateSoilTests,
} from "./soil-classification";

const uscs = (t: Parameters<typeof classifyUscs>[0]) => classifyUscs(t, []);

describe("input validation", () => {
  it("rejects percentages outside 0-100 and fractions over the whole", () => {
    expect(validateSoilTests({ percent_fines: 120 })).toHaveLength(1);
    expect(validateSoilTests({ percent_fines: 60, percent_gravel: 50 })[0]).toMatch(/exceed 100/);
  });
  it("rejects impossible grading and limits", () => {
    expect(validateSoilTests({ d10_mm: 0.5, d30_mm: 0.2 })[0]).toMatch(/D30/);
    expect(validateSoilTests({ liquid_limit: 30, plastic_limit: 40 })[0]).toMatch(/Plastic limit/);
    expect(validateSoilTests({ percent_passing_2mm: 40, percent_passing_0425mm: 60 })[0]).toMatch(/0.425/);
  });
  it("returns no classification when inputs are invalid", () => {
    const r = classifySoil({ percent_fines: -5 });
    expect(r.errors.length).toBeGreaterThan(0);
    expect(r.uscs).toBeNull();
    expect(r.foundation_soil_type).toBeNull();
  });
});

describe("USCS (ASTM D2487)", () => {
  it("places the A-line correctly", () => {
    expect(aLine(50)).toBeCloseTo(21.9, 1);
  });
  it("classifies fine-grained soils on the plasticity chart", () => {
    expect(uscs({ percent_fines: 85, liquid_limit: 35, plastic_limit: 18 })?.symbol).toBe("CL");
    expect(uscs({ percent_fines: 85, liquid_limit: 65, plastic_limit: 25 })?.symbol).toBe("CH");
    expect(uscs({ percent_fines: 85, liquid_limit: 60, plastic_limit: 45 })?.symbol).toBe("MH");
    expect(uscs({ percent_fines: 85, liquid_limit: 25, plastic_limit: 20 })?.symbol).toBe("CL-ML");
    expect(uscs({ percent_fines: 85, non_plastic: true })?.symbol).toBe("ML");
    expect(uscs({ percent_fines: 85, liquid_limit: 40, plastic_limit: 30, organic: true })?.symbol).toBe("OL");
  });
  it("classifies clean coarse soils by grading", () => {
    expect(uscs({ percent_fines: 2, percent_gravel: 10, d10_mm: 0.1, d30_mm: 0.4, d60_mm: 1.0 })?.symbol).toBe("SW");
    expect(uscs({ percent_fines: 2, percent_gravel: 10, d10_mm: 0.2, d30_mm: 0.25, d60_mm: 0.3 })?.symbol).toBe("SP");
    expect(uscs({ percent_fines: 3, percent_gravel: 70, d10_mm: 1, d30_mm: 5, d60_mm: 10 })?.symbol).toBe("GW");
  });
  it("classifies coarse soils with more than 12% fines by their plasticity", () => {
    expect(uscs({ percent_fines: 25, percent_gravel: 10, liquid_limit: 30, plastic_limit: 25 })?.symbol).toBe("SM");
    expect(uscs({ percent_fines: 25, percent_gravel: 10, liquid_limit: 40, plastic_limit: 20 })?.symbol).toBe("SC");
    expect(uscs({ percent_fines: 25, percent_gravel: 10, liquid_limit: 22, plastic_limit: 16 })?.symbol).toBe("SC-SM");
  });
  it("gives dual symbols for 5-12% fines", () => {
    expect(
      uscs({ percent_fines: 8, percent_gravel: 10, d10_mm: 0.1, d30_mm: 0.4, d60_mm: 1.0, liquid_limit: 30, plastic_limit: 26 })?.symbol,
    ).toBe("SW-SM");
  });
  it("reports ambiguity instead of guessing when a test is missing", () => {
    const missing: string[] = [];
    const r = classifyUscs({ percent_fines: 2, percent_gravel: 10 }, missing);
    expect(r?.ambiguous_between).toEqual(["SW", "SP"]);
    expect(missing.join(" ")).toMatch(/D10/);
    const fine = classifyUscs({ percent_fines: 70 }, missing);
    expect(fine?.ambiguous_between).toHaveLength(4);
  });
  it("returns nothing without a fines percentage, and says why", () => {
    const missing: string[] = [];
    expect(classifyUscs({ liquid_limit: 40, plastic_limit: 20 }, missing)).toBeNull();
    expect(missing[0]).toMatch(/0.075/);
  });
  it("respects a peat field log", () => {
    expect(uscs({ peat: true })?.symbol).toBe("PT");
  });
});

describe("AASHTO M 145", () => {
  it("classifies silt-clay groups with a group index", () => {
    // GI = (80-35)(0.2+0.005*20) + 0.01(80-15)(35-10) = 13.5 + 16.25 = 29.75
    expect(classifyAashto({ percent_fines: 80, liquid_limit: 60, plastic_limit: 25 })).toEqual({ group: "A-7-6", group_index: 30 });
    expect(classifyAashto({ percent_fines: 60, liquid_limit: 30, plastic_limit: 25 })?.group).toBe("A-4");
  });
  it("classifies granular groups only with enough sieve data", () => {
    expect(classifyAashto({ percent_fines: 8, percent_passing_0425mm: 70, non_plastic: true })?.group).toBe("A-3");
    expect(classifyAashto({ percent_fines: 10, percent_passing_2mm: 40, percent_passing_0425mm: 20, liquid_limit: 20, plastic_limit: 18 })?.group).toBe("A-1-a");
    expect(classifyAashto({ percent_fines: 10, liquid_limit: 20, plastic_limit: 18 })).toBeNull();
    expect(classifyAashto({ percent_fines: 30, liquid_limit: 35, plastic_limit: 20 })?.group).toBe("A-2-6");
  });
});

describe("condition bands and correlations", () => {
  it("bands density from N60", () => {
    expect(densityFromN60(3)).toBe("very loose");
    expect(densityFromN60(8)).toBe("loose");
    expect(densityFromN60(20)).toBe("medium dense");
    expect(densityFromN60(40)).toBe("dense");
    expect(densityFromN60(60)).toBe("very dense");
  });
  it("bands consistency from cu (BS 5930)", () => {
    expect(consistencyFromCu(15)).toBe("very soft");
    expect(consistencyFromCu(30)).toBe("soft");
    expect(consistencyFromCu(60)).toBe("firm");
    expect(consistencyFromCu(100)).toBe("stiff");
    expect(consistencyFromCu(200)).toBe("very stiff");
    expect(consistencyFromCu(400)).toBe("hard");
  });
  it("bands swell potential from PI", () => {
    expect(swellFromPi(8)).toBe("low");
    expect(swellFromPi(18)).toBe("medium");
    expect(swellFromPi(28)).toBe("high");
    expect(swellFromPi(40)).toBe("very high");
  });
  it("interpolates the Stroud factor", () => {
    expect(stroudF1(10)).toBe(6.5);
    expect(stroudF1(60)).toBe(4.4);
    expect(stroudF1(32.5)).toBeCloseTo(5.45, 2);
  });
});

describe("classifySoil", () => {
  it("classifies a stiff lean clay and labels correlated strength", () => {
    const r = classifySoil({ percent_fines: 80, liquid_limit: 38, plastic_limit: 18, spt_n: 20 });
    expect(r.uscs?.symbol).toBe("CL");
    expect(r.plasticity_index).toBe(20);
    expect(r.strength.undrained_shear_kpa?.basis).toBe("correlation");
    expect(r.consistency).toBe("stiff");
    expect(r.foundation_soil_type).toBe("stiff_clay");
    expect(r.classification_slug).toBe("clay");
    expect(r.swell_potential).toBe("medium");
    expect(r.notes.join(" ")).toMatch(/N60/);
  });
  it("prefers a measured cu over the SPT correlation", () => {
    const r = classifySoil({ percent_fines: 80, liquid_limit: 38, plastic_limit: 18, spt_n: 20, undrained_shear_kpa: 30 });
    expect(r.strength.undrained_shear_kpa).toMatchObject({ value: 30, basis: "measured" });
    expect(r.consistency).toBe("soft");
    expect(r.foundation_soil_type).toBe("soft_clay_swamp");
  });
  it("corrects SPT for energy and overburden", () => {
    const r = classifySoil({ percent_fines: 3, percent_gravel: 5, d10_mm: 0.2, d30_mm: 0.25, d60_mm: 0.3, spt_n: 20, spt_energy_ratio: 45, effective_stress_kpa: 50 });
    expect(r.n60).toBe(15);
    expect(r.n1_60).toBeCloseTo(21.2, 1);
    expect(r.density_state).toBe("medium dense");
    expect(r.strength.phi_deg?.method).toMatch(/Hatanaka/);
    expect(r.foundation_soil_type).toBe("loose_sand");
  });
  it("maps dense sand and gives a typical unit weight, labelled as such", () => {
    const r = classifySoil({ percent_fines: 3, percent_gravel: 5, d10_mm: 0.1, d30_mm: 0.4, d60_mm: 1, spt_n: 40 });
    expect(r.foundation_soil_type).toBe("dense_sand");
    expect(r.strength.unit_weight_kn_m3?.basis).toBe("typical");
    expect(r.swell_potential).toBeNull();
  });
  it("flags a liquidity index above 1", () => {
    const r = classifySoil({ percent_fines: 90, liquid_limit: 50, plastic_limit: 25, moisture_content: 60, undrained_shear_kpa: 12 });
    expect(r.liquidity_index).toBe(1.4);
    expect(r.notes.join(" ")).toMatch(/wetter than its liquid limit/);
  });
  it("never infers laterite: it needs the field log", () => {
    expect(classifySoil({ percent_fines: 30, percent_gravel: 20, liquid_limit: 40, plastic_limit: 20 }).foundation_soil_type).not.toBe("lateritic");
    expect(classifySoil({ percent_fines: 30, percent_gravel: 20, liquid_limit: 40, plastic_limit: 20, lateritic: true }).foundation_soil_type).toBe("lateritic");
  });
  it("lists what is missing rather than inventing a condition", () => {
    const r = classifySoil({ percent_fines: 80, liquid_limit: 38, plastic_limit: 18 });
    expect(r.consistency).toBeNull();
    expect(r.foundation_soil_type).toBeNull();
    expect(r.missing.join(" ")).toMatch(/shear strength or SPT/);
  });
});

describe("regional screening estimate", () => {
  it("returns candidate families and a table range, never one value", () => {
    const r = regionalSoilEstimate("clay", "Geological survey 2019");
    expect(r?.candidates).toEqual(["soft_clay_swamp", "firm_clay", "stiff_clay"]);
    expect(r?.table_range_kpa).toEqual({ min: 60, max: 300 });
    expect(r?.confidence).toBe("regional_screening");
    expect(r?.limitation).toMatch(/not a test of this plot/);
  });
  it("handles mixed and unknown classifications", () => {
    expect(regionalSoilEstimate("mixed", null)?.table_range_kpa).toBeNull();
    expect(regionalSoilEstimate("moon-dust", null)).toBeNull();
    expect(regionalSoilEstimate(null, null)).toBeNull();
  });
});

describe("evidence precedence", () => {
  const clayTests = classifySoil({ percent_fines: 80, liquid_limit: 38, plastic_limit: 18, spt_n: 20 });
  it("site tests outrank a regional profile and flag the disagreement", () => {
    const b = resolveSoilBasis({ tests: clayTests, regional: regionalSoilEstimate("sandy", "Survey") });
    expect(b.level).toBe("test_derived");
    expect(b.foundation_soil_type).toBe("stiff_clay");
    expect(b.contradictions[0]).toMatch(/regional profile records sandy/);
  });
  it("does not flag agreement as a contradiction", () => {
    expect(resolveSoilBasis({ tests: clayTests, regional: regionalSoilEstimate("clay", "S") }).contradictions).toEqual([]);
  });
  it("a verified report outranks tests", () => {
    expect(resolveSoilBasis({ verified_report_soil_type: "firm_clay", tests: clayTests }).level).toBe("report_verified");
  });
  it("a region alone cannot pick a foundation soil", () => {
    const b = resolveSoilBasis({ regional: regionalSoilEstimate("clay", "S") });
    expect(b.level).toBe("regional_screening");
    expect(b.foundation_soil_type).toBeNull();
  });
});

describe("foundation screening", () => {
  it("raises an essential investigation on soft regional ground", () => {
    const regional = regionalSoilEstimate("clay", "S");
    const s = screenFoundation({ basis: resolveSoilBasis({ regional }), regional });
    expect(s.investigation_priority).toBe("essential");
    expect(s.preliminary_bearing).toBeNull();
    expect(s.flags.map((f) => f.key)).toContain("regional_estimate");
  });
  it("flags expansive clay and offers raft or piles", () => {
    const tests = classifySoil({ percent_fines: 90, liquid_limit: 70, plastic_limit: 25, undrained_shear_kpa: 120 });
    const s = screenFoundation({ basis: resolveSoilBasis({ tests }), tests });
    expect(s.flags.find((f) => f.key === "expansive")?.severity).toBe("critical");
    expect(s.candidate_foundations).toEqual(expect.arrayContaining(["raft", "pile"]));
  });
  it("runs a preliminary Terzaghi check from test strength and labels its basis", () => {
    const tests = classifySoil({ percent_fines: 85, liquid_limit: 38, plastic_limit: 18, undrained_shear_kpa: 100, unit_weight_kn_m3: 19 });
    const s = screenFoundation({ basis: resolveSoilBasis({ tests }), tests, foundation_depth_m: 1, footing_width_m: 1 });
    // phi = 0: Nc 5.7, Nq 1 -> qult = 570 + 19 = 589, allowable = (589 - 19) / 3 + 19 or 589 / 3
    expect(s.preliminary_bearing?.ultimate_kpa).toBeGreaterThan(550);
    expect(s.preliminary_bearing?.allowable_kpa).toBeGreaterThan(150);
    expect(s.preliminary_bearing?.allowable_kpa).toBeLessThan(250);
    expect(s.preliminary_bearing?.basis).toMatch(/partly typical|measured/);
    expect(s.preliminary_bearing?.basis).toMatch(/not a design value/);
  });
  it("warns about loose saturated sand", () => {
    const tests = classifySoil({ percent_fines: 3, percent_gravel: 5, d10_mm: 0.2, d30_mm: 0.25, d60_mm: 0.3, spt_n: 5 });
    const s = screenFoundation({ basis: resolveSoilBasis({ tests }), tests, groundwater_depth_m: 0.8, foundation_depth_m: 1 });
    const keys = s.flags.map((f) => f.key);
    expect(keys).toContain("groundwater_above_base");
    expect(keys).toContain("liquefaction");
    expect(s.investigation_priority).toBe("essential");
  });
});
