// Guards for Build-to-Roof audit items 1, 2, 4, 5, 6, 7, 8, 11, 13 and 26.
// Each test names the wrong figure it would catch.
import { describe, expect, it } from "vitest";
import {
  calculateBuildToRoof,
  DEFAULT_LABOUR,
  DEFAULT_PRICES,
  DEFAULT_WASTAGE,
  insideFloorArea,
  longSpanPricePerMetre,
  mortarPerM2For,
  roleLabourBreakdown,
} from "@/lib/estimation/build-to-roof-engine";
import type { BuildToRoofInput } from "@/types/build-to-roof";

function input(overrides: Partial<BuildToRoofInput> = {}): BuildToRoofInput {
  return {
    project_name: "Batch 2",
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

describe("1. labour is paid once", () => {
  it("skips a trade's day role when its task rate is set", () => {
    const roles = roleLabourBreakdown(DEFAULT_LABOUR, 0);
    expect(roles.skipped).toEqual(["Bricklayer", "Carpenter", "Concrete labourer"]);
    expect(roles.counted).toEqual(["Foreman", "Supervisor"]);
    // Foreman 10,000 x 25 + supervisor 12,000 x 30; the old sum also added
    // 240,000 + 150,000 + 105,000 of bricklayer, carpenter and labourer days.
    expect(roles.total).toBe(250_000 + 360_000);
  });

  it("keeps a day role when its task rate is zero", () => {
    const roles = roleLabourBreakdown(
      { ...DEFAULT_LABOUR, blockwork_per_block: 0 },
      0,
    );
    expect(roles.counted).toContain("Bricklayer");
    expect(roles.total).toBe(610_000 + 12_000 * 20);
  });

  it("scales a percentage contractor fee with the work", () => {
    const small = roleLabourBreakdown(DEFAULT_LABOUR, 10_000_000).total;
    const large = roleLabourBreakdown(DEFAULT_LABOUR, 20_000_000).total;
    expect(large - small).toBeCloseTo(300_000, 6); // 3% of the extra 10m
  });

  it("still honours a lump sum when the reader picks one", () => {
    const roles = roleLabourBreakdown(
      { ...DEFAULT_LABOUR, contractor_fee_type: "contract" },
      50_000_000,
    );
    expect(roles.total).toBe(610_000 + 600_000);
  });
});

describe("2. long span is priced per running metre", () => {
  it("converts the panel price through 1.5 m² to the 0.9 m cover", () => {
    expect(longSpanPricePerMetre(DEFAULT_PRICES)).toBeCloseTo(5_880, 6);
  });

  it("uses an entered per-metre price over the panel price", () => {
    const r = calculateBuildToRoof(
      input({ prices: { ...DEFAULT_PRICES, roofing_long_span_per_m: 7_000 } }),
    );
    const sheets = allMaterials(r).find((m) => m.label === "Roofing sheets")!;
    const slope = 4.6 / Math.cos(Math.PI / 6);
    expect(sheets.unit_price).toBeCloseTo(7_000 * slope, 0);
  });

  it("leaves fixed panels at the per-piece price", () => {
    const r = calculateBuildToRoof(input({ roofing_material: "stone_coated" }));
    const sheets = allMaterials(r).find((m) => m.label === "Roofing sheets")!;
    expect(sheets.unit_price).toBe(DEFAULT_PRICES.roofing_sheet_per_piece);
  });
});

describe("4-6. trench and floor geometry", () => {
  it("4. blinding is the trench width", () => {
    const r = calculateBuildToRoof(input());
    const blinding = allQuantities(r).find(
      (q) => q.label === "Blinding concrete volume",
    )!;
    expect(blinding.base_quantity).toBeCloseTo(36 * 0.6 * 0.05, 3);
  });

  it("5. a deeper trench backfills less per metre of blockwork", () => {
    const r = calculateBuildToRoof(input({ internal_wall_length: 0 }));
    const backfill = allQuantities(r).find(
      (q) => q.label === "Backfilling volume",
    )!;
    const blockwork = 36 * (0.9 - 0.05 - 0.225) * 9 * 0.0254;
    expect(backfill.base_quantity).toBeCloseTo(
      19.44 - 4.86 - 1.08 - blockwork,
      2,
    );
  });

  it("6. hardcore, sand, slab and DPM use the inside floor area", () => {
    const area = insideFloorArea(input());
    expect(area).toBeCloseTo(9.55 * 7.55 - 12 * 0.15, 6);
    const r = calculateBuildToRoof(input());
    const hardcore = allQuantities(r).find(
      (q) => q.label === "Hardcore filling volume",
    )!;
    expect(hardcore.base_quantity).toBeCloseTo(area * 0.15, 2);
  });
});

describe("7. concrete wastage reaches the money", () => {
  it("raises concrete material cost when only concrete wastage rises", () => {
    const base = calculateBuildToRoof(input());
    const more = calculateBuildToRoof(
      input({ wastage: { ...DEFAULT_WASTAGE, concrete: 20 } }),
    );
    const cost = (r: typeof base) =>
      allMaterials(r)
        .filter((m) => /\((blinding|foundation|ground floor)\)/.test(m.label))
        .reduce((s, m) => s + m.total_cost, 0);
    expect(cost(more)).toBeGreaterThan(cost(base));
  });
});

describe("8. one mortar rule", () => {
  it("prices foundation mortar with the joint formula, about 0.017 m³/m²", () => {
    const perM2 = mortarPerM2For(input());
    expect(perM2).toBeGreaterThan(0.015);
    expect(perM2).toBeLessThan(0.02);
    const r = calculateBuildToRoof(input());
    expect(r.limitations.join(" ")).not.toMatch(/0\.03 m³ per m²/);
  });
});

describe("13 and 26", () => {
  it("13. the reference prices carry their survey date", () => {
    expect(DEFAULT_PRICES.price_date).toBe("2026-10-10");
  });

  it("26. turning every stage off is an error, not a full estimate", () => {
    expect(() =>
      calculateBuildToRoof(
        input({ included_stages: { foundation: false, walls: false, roof: false } }),
      ),
    ).toThrow(/at least one stage/);
  });
});
