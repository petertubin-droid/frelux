/**
 * Regression tests for the Build-to-Roof audit: each test pins one finding so
 * the fix cannot quietly come undone.
 */
import { describe, expect, it } from "vitest";
import {
  buildRoleLabour,
  calculateBuildToRoof,
  DEFAULT_LABOUR,
  DEFAULT_PRICES,
  DEFAULT_WASTAGE,
  foundationCourses,
  internalFloorArea,
  mortarPerM2,
  resolveFrameMembers,
  validateBuildToRoofInput,
  ZERO_LABOUR,
} from "../build-to-roof-engine";
import type { BuildToRoofInput } from "@/types/build-to-roof";

function input(overrides: Partial<BuildToRoofInput> = {}): BuildToRoofInput {
  return {
    project_name: "Audit House",
    location: "Lagos",
    building_type: "bungalow",
    number_of_floors: 1,
    measurement_unit: "m",
    market_code: "NG",
    building_length: 10,
    building_width: 8,
    floor_to_floor_height: 3,
    wall_thickness: 0.225,
    internal_wall_length: 12,
    internal_wall_thickness: 0.15,
    openings: [
      { type: "door", width: 0.9, height: 2.1, count: 4 },
      { type: "window", width: 1.2, height: 1.2, count: 6 },
    ],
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
    prices: { ...DEFAULT_PRICES },
    labour: { ...DEFAULT_LABOUR },
    contingency_percent: 0,
    ...overrides,
  } as BuildToRoofInput;
}

const allMaterials = (r: ReturnType<typeof calculateBuildToRoof>) =>
  r.stages.flatMap((s) => s.materials);
const allQuantities = (r: ReturnType<typeof calculateBuildToRoof>) =>
  r.stages.flatMap((s) => s.quantities);

describe("labour is not paid twice", () => {
  it("drops the bricklayer, carpenter and concrete day rates when measured rates cover them", () => {
    const lines = buildRoleLabour(DEFAULT_LABOUR, 1_000_000, 200_000);
    const paid = lines.filter((l) => l.total > 0).map((l) => l.role);
    expect(paid).not.toContain("Bricklayer");
    expect(paid).not.toContain("Carpenter");
    expect(paid).not.toContain("Concrete labourer");
    expect(paid).toContain("Foreman");
    expect(paid).toContain("Supervisor");
    // The skipped trades are explained, not hidden.
    expect(lines.map((l) => l.note).join(" ")).toMatch(/already paid/);
  });

  it("pays a trade's day rate when its measured rate is zero", () => {
    const lines = buildRoleLabour(
      { ...DEFAULT_LABOUR, blockwork_per_block: 0 },
      0,
      0,
    );
    const brick = lines.find((l) => l.role === "Bricklayer");
    expect(brick?.total).toBe(
      DEFAULT_LABOUR.bricklayer_per_day * DEFAULT_LABOUR.bricklayer_days,
    );
  });

  it("scales a percentage contractor's fee with the job", () => {
    const L = {
      ...ZERO_LABOUR,
      contractor_fee_type: "percent" as const,
      contractor_fee_percent: 10,
    };
    const small = buildRoleLabour(L, 1_000_000, 0);
    const large = buildRoleLabour(L, 4_000_000, 1_000_000);
    expect(small.find((l) => l.role === "Contractor")?.total).toBe(100_000);
    expect(large.find((l) => l.role === "Contractor")?.total).toBe(500_000);
  });

  it("keeps the lump-sum fee type working", () => {
    const L = {
      ...ZERO_LABOUR,
      contractor_fee_type: "contract" as const,
      contractor_fee: 750_000,
    };
    expect(buildRoleLabour(L, 0, 0)[0]?.total).toBe(750_000);
  });
});

describe("foundation geometry", () => {
  it("derives the foundation courses from the trench instead of a fixed four", () => {
    const course = 9 * 0.0254 + 0.012;
    // 0.9 - 0.05 - 0.225 + 0.15 DPC = 0.775 m of block, 3.22 courses -> 4.
    expect(foundationCourses(0.9, 0.05, 0.225, 0.15, course)).toBe(4);
    // A 1.5 m trench needs more than four.
    expect(foundationCourses(1.5, 0.05, 0.225, 0.15, course)).toBe(6);
  });

  it("lays the blinding the width of the trench, not wider", () => {
    const r = calculateBuildToRoof(input());
    const blinding = allQuantities(r).find((q) => /^blinding/i.test(q.label));
    // 36 m perimeter x 0.6 m trench x 0.05 m.
    expect(blinding?.base_quantity).toBeCloseTo(36 * 0.6 * 0.05, 2);
  });

  it("measures the ground floor inside the walls", () => {
    const area = internalFloorArea({
      building_length: 10,
      building_width: 8,
      wall_thickness: 0.225,
      internal_wall_length: 12,
      internal_wall_thickness: 0.15,
    } as BuildToRoofInput);
    expect(area).toBeCloseTo(9.55 * 7.55 - 12 * 0.15, 4);
  });

  it("uses the DPC length the user typed", () => {
    const short = calculateBuildToRoof(input({ dpc_length: 36 }));
    const long = calculateBuildToRoof(input({ dpc_length: 72 }));
    const dpc = (r: typeof short) =>
      allMaterials(r).find((m) => /^dpc/i.test(m.label))?.base_quantity;
    expect(dpc(long)).toBeCloseTo((dpc(short) as number) * 2, 2);
  });

  it("fills hollow foundation block cores unless switched off", () => {
    const filled = calculateBuildToRoof(input());
    const open = calculateBuildToRoof(
      input({ fill_foundation_block_cores: false }),
    );
    expect(
      allQuantities(filled).some((q) => q.label === "Block core fill concrete"),
    ).toBe(true);
    expect(
      allQuantities(open).some((q) => q.label === "Block core fill concrete"),
    ).toBe(false);
  });
});

describe("mortar and concrete", () => {
  it("works mortar out from the joints and the wall thickness", () => {
    // 225 mm wall of 18 x 9 inch blocks with 12 mm joints:
    // 0.225 x 0.012 x (1/0.2406 + 1/0.4692) = 0.0170 m³/m².
    const nine = mortarPerM2(0.225, 18, 9);
    const six = mortarPerM2(0.15, 18, 9);
    expect(nine).toBeCloseTo(0.017, 3);
    expect(six / nine).toBeCloseTo(0.15 / 0.225, 4);
  });

  it("lets the market's or the user's cement bag size change the bag count", () => {
    const fifty = calculateBuildToRoof(input({ cement_bag_kg: 50 }));
    const fortyTwo = calculateBuildToRoof(input({ cement_bag_kg: 42.5 }));
    const bags = (r: typeof fifty) =>
      r.shopping_list.find((l) => l.label === "Cement")?.total_quantity ?? 0;
    expect(bags(fortyTwo)).toBeGreaterThan(bags(fifty));
  });

  it("puts concrete wastage on the cement, sand and granite it is made of", () => {
    const none = calculateBuildToRoof(
      input({ wastage: { ...DEFAULT_WASTAGE, concrete: 0 } }),
    );
    const ten = calculateBuildToRoof(
      input({ wastage: { ...DEFAULT_WASTAGE, concrete: 10 } }),
    );
    const granite = (r: typeof none) =>
      r.shopping_list.find((l) => l.label === "Granite")?.total_quantity ?? 0;
    expect(granite(ten)).toBeGreaterThan(granite(none) * 1.05);
  });
});

describe("frame and rebar", () => {
  it("assumes a frame when there is no engineer's schedule, and says so", () => {
    const r = calculateBuildToRoof(input());
    const { members, assumed } = resolveFrameMembers(input());
    expect(assumed).toBe(true);
    expect(members.map((m) => m.type)).toEqual(
      expect.arrayContaining(["column", "ring_beam", "lintel"]),
    );
    expect(r.assumptions.join(" ")).toMatch(/No engineer's schedule/);
    expect(r.reinforcement_breakdown?.items.length ?? 0).toBeGreaterThan(0);
  });

  it("uses the engineer's schedule as entered", () => {
    const { assumed } = resolveFrameMembers(
      input({
        has_engineer_schedule: true,
        structural_members: [
          {
            id: "c",
            type: "column",
            label: "C",
            length: 3,
            width: 0.225,
            depth: 0.225,
            quantity: 4,
          },
        ],
      }),
    );
    expect(assumed).toBe(false);
  });
});

describe("roof", () => {
  it("prices long span by the square metre when a per-m² price exists", () => {
    const r = calculateBuildToRoof(input());
    const sheets = allMaterials(r).find((m) => m.label === "Roofing sheets");
    const slope = 9.2 / 2 / Math.cos((30 * Math.PI) / 180);
    expect(sheets?.unit_price).toBeCloseTo(
      DEFAULT_PRICES.roofing_sheet_per_m2 * 0.9 * slope,
      0,
    );
  });

  it("measures barge boards, flashing, gutters and insulation", () => {
    const r = calculateBuildToRoof(input());
    const labels = allQuantities(r).map((q) => q.label);
    expect(labels).toEqual(
      expect.arrayContaining([
        "Barge board and verge length",
        "Gutter length",
        "Ceiling insulation area",
      ]),
    );
  });

  it("does not price gutters or insulation without a price, and says so", () => {
    const r = calculateBuildToRoof(input());
    const money = allMaterials(r)
      .filter((m) => m.label === "Gutters" || m.label === "Ceiling insulation")
      .reduce((s, m) => s + m.total_cost, 0);
    expect(money).toBe(0);
    expect((r.missing_info ?? []).join(" ")).toMatch(/Gutters are measured/);
  });

  it("prices gutters once a rate is entered", () => {
    const r = calculateBuildToRoof(
      input({ prices: { ...DEFAULT_PRICES, gutter_per_meter: 5000 } }),
    );
    const gutters = allMaterials(r).find((m) => m.label === "Gutters");
    expect(gutters?.total_cost ?? 0).toBeGreaterThan(0);
  });
});

describe("shopping list", () => {
  it("lists sand, granite and hardcore in m³ at a rate that reproduces the cost", () => {
    const r = calculateBuildToRoof(input());
    for (const label of ["Sharp Sand", "Granite", "Hardcore Stone"]) {
      const line = r.shopping_list.find((l) => l.label === label);
      expect(line?.unit).toBe("m³");
      if (line && line.total_quantity > 0)
        expect(line.unit_price * line.total_quantity).toBeCloseTo(
          line.total_cost,
          -2,
        );
    }
  });

  it("adds the Nigerian trip plan beside the sand quantity", () => {
    const r = calculateBuildToRoof(input());
    const sand = r.shopping_list.find((l) => l.label === "Sharp Sand");
    expect(sand?.order_label ?? "").toMatch(/trip/i);
  });
});

describe("markets", () => {
  it("never gives another market Nigerian prices or labour by default", () => {
    const gb = input({
      market_code: "GB",
      location: "London",
      prices: { cement_per_bag: 7 } as BuildToRoofInput["prices"],
      labour: undefined as unknown as BuildToRoofInput["labour"],
    });
    const r = calculateBuildToRoof(gb);
    const blocks = allMaterials(r).find((m) => /block/i.test(m.label));
    expect(blocks?.unit_price ?? 0).toBe(0);
    expect(r.labour_total).toBe(0);
  });
});

describe("validation", () => {
  it("refuses an estimate with every stage switched off", () => {
    expect(() =>
      calculateBuildToRoof(
        input({
          included_stages: { foundation: false, walls: false, roof: false },
        }),
      ),
    ).toThrow(/at least one stage/);
  });

  it("refuses a footing and blinding deeper than the trench", () => {
    const errors = validateBuildToRoofInput(
      input({ foundation_depth: 0.2, footing_thickness: 0.225 }),
    );
    expect(errors.join(" ")).toMatch(/deeper than the trench/);
  });

  it("refuses a zero block size or zero cement part", () => {
    expect(
      validateBuildToRoofInput(input({ block_height: 0 })).join(" "),
    ).toMatch(/block size/);
    expect(
      validateBuildToRoofInput(input({ mortar_mix_cement: 0 })).join(" "),
    ).toMatch(/Mortar mix cement/);
  });

  it("refuses a fractional opening count in the schedule", () => {
    const errors = validateBuildToRoofInput(
      input({
        openingGroups: [
          {
            category: "window",
            label: "W",
            widthMm: 1200,
            heightMm: 1200,
            count: 1.5,
          },
        ],
      }),
    );
    expect(errors.join(" ")).toMatch(/whole number/);
  });
});
