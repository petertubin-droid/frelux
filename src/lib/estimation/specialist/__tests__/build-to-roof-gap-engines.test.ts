import { describe, expect, it } from "vitest";
import {
  calculateBuildToRoof,
  calculateRoofArea,
  decomposeRoofPlanes,
  DEFAULT_LABOUR,
  DEFAULT_PRICES,
  DEFAULT_WASTAGE,
} from "@/lib/estimation/build-to-roof-engine";
import { calculateSuspendedFloorAndStair } from "@/lib/engineering/suspended-floor-stair";
import type { BuildToRoofInput } from "@/types/build-to-roof";
import type { RoofGeometry } from "@/lib/roof/geometry-types";
import { buildRoofScene, triangleListArea } from "@/lib/roof/roof-model-scene";
import { calculateSuspendedSlabStair } from "../suspended-slab-stair-engine";
import { calculateRoofCovering } from "../roof-covering-engine";
import { calculateRoofGeometryTakeoff } from "../roof-geometry-engine";
import { compareTypologies, TYPOLOGY_ORDER } from "../typology-comparison-engine";
import { SpecialistInputError, type SpecialistResult } from "../types";

/** The contract SpecialistToolPage, the CSV export and the AI adapter rely on. */
function validateSpecialistResult(r: SpecialistResult): string[] {
  const problems: string[] = [];
  const keys = new Set<string>();
  for (const l of r.lines) {
    if (!Number.isFinite(l.quantity)) problems.push(`${l.key}: quantity`);
    if (!l.label || !l.unit || !l.basis) problems.push(`${l.key}: text`);
    if (keys.has(l.key)) problems.push(`${l.key}: duplicate key`);
    keys.add(l.key);
  }
  for (const s of r.summary)
    if (!Number.isFinite(s.value)) problems.push(`summary ${s.label}`);
  return problems;
}

function b2rInput(overrides: Partial<BuildToRoofInput> = {}): BuildToRoofInput {
  return {
    project_name: "Parity House",
    location: "Lagos",
    building_type: "bungalow",
    number_of_floors: 1,
    measurement_unit: "m",
    building_length: 12,
    building_width: 10,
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
    roof_pitch_degrees: 25,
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

function b2rMaterial(r: ReturnType<typeof calculateBuildToRoof>, label: string) {
  for (const stage of r.stages) {
    const m = stage.materials.find((x) => x.label === label);
    if (m) return m;
  }
  return undefined;
}

describe("suspended slab and stair adapter", () => {
  const input = {
    marketCode: "NG",
    floorLengthM: 12,
    floorWidthM: 10,
    suspendedFloors: 1,
    floorToFloorM: 3,
  };

  it("reports the same concrete as the Build-to-Roof engine it wraps", () => {
    const r = calculateSuspendedSlabStair(input);
    const direct = calculateSuspendedFloorAndStair({
      marketCode: "NG",
      floorLengthM: 12,
      floorWidthM: 10,
      suspendedFloors: 1,
      floorToFloorM: 3,
    });
    expect(r.takeoff.totals.concreteM3).toBeCloseTo(direct.totals.concreteM3, 6);
    expect(r.takeoff.totals.rebarMassKg).toBeCloseTo(direct.totals.rebarMassKg, 6);
    const concreteLine = r.lines.find((l) => /concrete/i.test(l.label));
    expect(concreteLine?.quantity).toBeGreaterThan(0);
    expect(validateSpecialistResult(r)).toEqual([]);
  });

  it("lists concrete, rebar, formwork and props", () => {
    const r = calculateSuspendedSlabStair(input);
    const cats = new Set(r.lines.map((l) => l.category));
    expect([...cats].join(" ")).toMatch(/concrete/i);
    expect([...cats].join(" ")).toMatch(/reinforcement|rebar|steel/i);
    expect(r.lines.some((l) => /formwork/i.test(l.label))).toBe(true);
    expect(r.lines.some((l) => /prop/i.test(l.label))).toBe(true);
    for (const l of r.lines) expect(Number.isFinite(l.quantity)).toBe(true);
  });

  it("scales with the number of suspended floors", () => {
    const one = calculateSuspendedSlabStair(input);
    const two = calculateSuspendedSlabStair({ ...input, suspendedFloors: 2 });
    expect(two.takeoff.totals.concreteM3).toBeGreaterThan(
      one.takeoff.totals.concreteM3 * 1.8,
    );
  });

  it("rejects impossible sizes", () => {
    expect(() =>
      calculateSuspendedSlabStair({ ...input, floorLengthM: 0 }),
    ).toThrow(SpecialistInputError);
    expect(() =>
      calculateSuspendedSlabStair({ ...input, floorToFloorM: Number.NaN }),
    ).toThrow(SpecialistInputError);
  });

  it("works for a non-Nigerian market", () => {
    const r = calculateSuspendedSlabStair({ ...input, marketCode: "GB" });
    expect(r.takeoff.totals.concreteM3).toBeGreaterThan(0);
  });
});

describe("roof covering engine matches Build-to-Roof", () => {
  const cases: Array<{
    roofType: "gable" | "hip" | "mono_pitch";
    material: string;
  }> = [
    { roofType: "gable", material: "long_span_aluminium" },
    { roofType: "hip", material: "long_span_aluminium" },
    { roofType: "mono_pitch", material: "long_span_aluminium" },
    { roofType: "gable", material: "stone_coated" },
    { roofType: "hip", material: "gi_sheet" },
    { roofType: "gable", material: "shingle" },
  ];

  for (const c of cases) {
    it(`${c.roofType} / ${c.material}`, () => {
      const r = calculateRoofCovering({
        lengthM: 12,
        widthM: 10,
        overhangM: 0.6,
        pitchDeg: 25,
        roofType: c.roofType,
        material: c.material as never,
      });
      const b = calculateBuildToRoof(
        b2rInput({
          roof_type: c.roofType,
          roofing_material: c.material as never,
        }),
      );
      expect(r.roofAreaM2).toBeCloseTo(
        calculateRoofArea(12, 10, 25, 0.6, c.roofType),
        1,
      );
      expect(r.purchaseSheets).toBe(b2rMaterial(b, "Roofing sheets")?.final_quantity);
      const ridge = b2rMaterial(b, "Ridge caps");
      expect(r.lines.find((l) => l.key === "ridge")?.quantity ?? 0).toBeCloseTo(
        ridge?.final_quantity ?? 0,
        1,
      );
      if (c.roofType === "hip") {
        expect(r.lines.find((l) => l.key === "hip")?.quantity).toBeCloseTo(
          b2rMaterial(b, "Hip accessories")?.final_quantity ?? 0,
          1,
        );
      }
      expect(validateSpecialistResult(r)).toEqual([]);
    });
  }

  it("hip long-span follows the ridge on a building wider than it is long, in both engines", () => {
    // Eaves 11 × 13 m, 30°: ridge along 13 m. 2 × ceil(13 / 0.9) + 2 × ceil(5.5 / 0.9)
    // = 30 + 14 = 44, × 1.05 → 47 sheets, each 5.5 / cos 30° = 6.35 m.
    const swapped = { lengthM: 10, widthM: 12, overhangM: 0.5, pitchDeg: 30 };
    const r = calculateRoofCovering({
      ...swapped,
      roofType: "hip",
      material: "long_span_aluminium",
    });
    const turned = calculateRoofCovering({
      ...swapped,
      lengthM: 12,
      widthM: 10,
      roofType: "hip",
      material: "long_span_aluminium",
    });
    expect(r.sheets).toBe(44);
    expect(r.purchaseSheets).toBe(47);
    expect(r.slopeLengthM).toBeCloseTo(6.35, 2);
    expect(turned.purchaseSheets).toBe(r.purchaseSheets);
    expect(turned.slopeLengthM).toBe(r.slopeLengthM);
    const b = calculateBuildToRoof(
      b2rInput({
        building_length: 10,
        building_width: 12,
        roof_overhang: 0.5,
        roof_pitch_degrees: 30,
        roof_type: "hip",
        roofing_material: "long_span_aluminium" as never,
      }),
    );
    expect(b2rMaterial(b, "Roofing sheets")?.final_quantity).toBe(47);
  });

  it("counts long-span by 0.9 m cover widths cut to the slope", () => {
    const r = calculateRoofCovering({
      lengthM: 12,
      widthM: 10,
      overhangM: 0.6,
      pitchDeg: 25,
      roofType: "gable",
      material: "long_span_aluminium",
    });
    // eave length 13.2 m → ceil(13.2 / 0.9) = 15 per slope, two slopes = 30
    expect(r.sheets).toBe(30);
    expect(r.purchaseSheets).toBe(32); // 30 × 1.05 = 31.5 → 32
    // half eave width 5.6 m ÷ cos 25° = 6.18 m
    expect(r.slopeLengthM).toBeCloseTo(6.18, 2);
  });

  it("warns for shingles on a shallow pitch", () => {
    const r = calculateRoofCovering({
      lengthM: 12,
      widthM: 10,
      overhangM: 0.6,
      pitchDeg: 12,
      roofType: "gable",
      material: "shingle",
    });
    expect(r.warnings.join(" ")).toMatch(/4:12/);
  });

  it("requires a cover area for a custom material", () => {
    expect(() =>
      calculateRoofCovering({
        lengthM: 12,
        widthM: 10,
        overhangM: 0.6,
        pitchDeg: 25,
        roofType: "gable",
        material: "custom" as never,
      }),
    ).toThrow(SpecialistInputError);
  });
});

describe("roof geometry and 3D scene", () => {
  const types = ["gable", "hip", "mono_pitch", "flat"] as const;
  for (const roofType of types) {
    it(`${roofType}: model planes and the drawn roof agree`, () => {
      const model = {
        lengthM: 12,
        widthM: 10,
        overhangM: 0.6,
        pitchDeg: 25,
        roofType,
      };
      const r = calculateRoofGeometryTakeoff(model);
      const planes = decomposeRoofPlanes(12, 10, roofType === "flat" ? 0 : 25, 0.6, roofType);
      const expected = planes.reduce((s, p) => s + p.sloped_area_m2, 0);
      expect(r.model.slopedAreaM2).toBeCloseTo(expected, 1);
      const scene = buildRoofScene(model);
      expect(triangleListArea(scene.roof)).toBeCloseTo(expected, 0);
      expect(validateSpecialistResult(r)).toEqual([]);
    });
  }

  it("measures gable edges and rafter", () => {
    const r = calculateRoofGeometryTakeoff({
      lengthM: 12,
      widthM: 10,
      overhangM: 0.6,
      pitchDeg: 25,
      roofType: "gable",
    });
    expect(r.model.eavesM).toBeCloseTo(26.4, 2);
    expect(r.model.ridgeM).toBeCloseTo(13.2, 2);
    expect(r.model.rafterM).toBeCloseTo(5.6 / Math.cos((25 * Math.PI) / 180), 2);
    expect(r.model.riseM).toBeCloseTo(5.6 * Math.tan((25 * Math.PI) / 180), 2);
  });

  it("measures traced sections with their own pitch", () => {
    // 600 px canvas = 30 m → 20 px per m. A 200 × 100 px rectangle = 10 × 5 m.
    const geometry: RoofGeometry = {
      activeSectionId: "s1",
      confirmed: true,
      sections: [
        {
          id: "s1",
          name: "Porch",
          confirmed: true,
          source: "manual",
          vertices: [
            { id: "a", x: 0, y: 0 },
            { id: "b", x: 200, y: 0 },
            { id: "c", x: 200, y: 100 },
            { id: "d", x: 0, y: 100 },
          ],
        },
      ],
    };
    const r = calculateRoofGeometryTakeoff(
      { lengthM: 12, widthM: 10, overhangM: 0.6, pitchDeg: 25, roofType: "gable" },
      { geometry, canvasWidthM: 30, canvasWidthPx: 600, pitches: { s1: 30 } },
    );
    expect(r.traced).toHaveLength(1);
    expect(r.traced[0].planAreaM2).toBeCloseTo(50, 2);
    expect(r.traced[0].slopedAreaM2).toBeCloseTo(50 / Math.cos(Math.PI / 6), 1);
    expect(r.traced[0].perimeterM).toBeCloseTo(30, 2);
  });

  it("rejects a pitch outside 1 to 75 degrees", () => {
    expect(() =>
      calculateRoofGeometryTakeoff({
        lengthM: 12,
        widthM: 10,
        overhangM: 0.6,
        pitchDeg: 80,
        roofType: "gable",
      }),
    ).toThrow(SpecialistInputError);
  });
});

describe("typology comparison", () => {
  const input = {
    marketCode: "NG",
    lengthM: 12,
    widthM: 10,
    floorToFloorM: 3,
    floors: 1,
    openingsAreaM2: 20,
    openingsCount: 10,
    typologies: [...TYPOLOGY_ORDER],
  };

  it("returns one column per system on the same wall area", () => {
    const r = compareTypologies(input);
    expect(r.columns.map((c) => c.typology)).toEqual(TYPOLOGY_ORDER);
    expect(r.grossWallM2).toBeCloseTo(132, 2); // 2 × (12 + 10) × 3
    expect(r.netWallM2).toBeCloseTo(112, 2);
    for (const c of r.columns) {
      expect(c.wallLines.length).toBeGreaterThan(0);
      expect(c.coreThicknessMm).toBeGreaterThan(0);
      for (const l of c.wallLines) expect(Number.isFinite(l.final_quantity)).toBe(true);
    }
    expect(validateSpecialistResult(r)).toEqual([]);
  });

  it("keeps roof items out of the wall comparison", () => {
    const r = compareTypologies(input);
    for (const c of r.columns)
      for (const l of c.wallLines)
        expect(l.id).not.toMatch(/roof|shingle|truss/);
  });

  it("gives the RC frame wet trades and the frames none", () => {
    const r = compareTypologies(input);
    const by = Object.fromEntries(r.columns.map((c) => [c.typology, c]));
    const rc = r.columns[0];
    expect(rc.wetTrades).toBe(true);
    expect(rc.combustibleFrame).toBe(false);
    expect(Object.values(by).some((c) => c.combustibleFrame)).toBe(true);
  });

  it("compares only the systems asked for", () => {
    const r = compareTypologies({ ...input, typologies: TYPOLOGY_ORDER.slice(0, 2) });
    expect(r.columns).toHaveLength(2);
  });

  it("rejects an empty selection or bad size", () => {
    expect(() => compareTypologies({ ...input, typologies: [] })).toThrow(
      SpecialistInputError,
    );
    expect(() => compareTypologies({ ...input, lengthM: -1 })).toThrow(
      SpecialistInputError,
    );
  });
});
