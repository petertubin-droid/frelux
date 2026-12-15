/**
 * Regression: a 25-partition fence (each partition 6 ft long × 5 ft high)
 * was quoted on ONE face only and the gate count was deducted once per
 * partition. The contractor nearly under-quoted the paint by half.
 *
 * These tests pin the rule for every path that can quote a fence:
 *   - painted area = partitions × length per partition × height × faces
 *   - a fence defaults to BOTH faces; one face only when explicitly chosen
 *   - gates/openings belong to the section and are deducted once per face,
 *     never once per partition
 *   - the live summary the page shows (surfaceRunArea), the engine path and
 *     the legacy path all quote the same area, so what the user sees is what
 *     gets bought
 * and the general invariant that a count field always scales the quantity.
 */
import { describe, it, expect } from "vitest";
import { calculateRoom, type PaintEngineConfig } from "../paint-engine";
import {
  expandEngineRooms,
  expandLegacyInputs,
  aggregateEngineRooms,
  aggregateCalculatorResults,
  surfaceRunArea,
  runFaces,
  newSurfaceRunRow,
} from "../multi-unit";
import { calculatePaint } from "@/lib/calc";
import { calculateMeasurementEntry } from "@/lib/measurement/hierarchy";
import { createSpace, calculateSpace } from "@/lib/measurement/space-engine";
import { calculateFinish } from "@/lib/finish-calc";
import type { CalculatorInput, SurfaceRunRow } from "@/types";
import type {
  EstimationProduct,
  EstimationProductQuality,
} from "@/types/estimation";

const SQFT_TO_M2 = 0.09290304;

const product = {
  id: "prod-1",
  name: "Emulsion",
  category: "emulsion",
  standard_pack_size: 20,
} as unknown as EstimationProduct;

const quality = {
  id: "qual-1",
  product_id: "prod-1",
  name: "Standard",
  coverage: 10,
  coverage_unit: "m2_per_liter",
  ceiling_coverage: null,
  ceiling_coverage_unit: null,
} as unknown as EstimationProductQuality;

const config: PaintEngineConfig = {
  product,
  marketCode: "NG",
  quality,
  price: null,
  primer_price: null,
  ceilingRule: null,
  ceilingCoverageRule: null,
  packSizeRule: null,
  roundingRule: null,
  standardHeightRule: null,
  heightAdjustmentRule: null,
  openingDeductionRule: null,
  coatCountRule: null,
  calibrationReferencesRule: null,
  colourConditions: [],
  surfaceConditions: [],
  calcVersionId: null,
} as unknown as PaintEngineConfig;

function fenceInput(
  run: Partial<SurfaceRunRow>,
  overrides: Partial<CalculatorInput> = {},
): CalculatorInput {
  return {
    projectType: "fence",
    length: 0,
    width: 0,
    wallHeight: 0,
    doors: 0,
    doorDims: { width: 0.9, height: 2.1 },
    windows: 0,
    windowDims: { width: 1.2, height: 1.2 },
    coats: 2,
    paintType: "prod-1",
    qualityId: "qual-1",
    unit: "feet",
    includeCeiling: false,
    wasteMargin: 0,
    surfaceCondition: "screeded",
    colorCondition: "same_or_light",
    includePrimer: false,
    surfaceRuns: [
      {
        id: "f1",
        label: "Fence Section 1",
        length: 6,
        height: 5,
        quantity: 25,
        doors: 0,
        windows: 0,
        ...run,
      },
    ],
    ...overrides,
  };
}

function engineTotals(input: CalculatorInput) {
  const rooms = expandEngineRooms(input).map((r) => calculateRoom(r, config));
  return aggregateEngineRooms(rooms, null, input.wasteMargin);
}

function legacyTotals(input: CalculatorInput) {
  const units = expandLegacyInputs(input).map((u) =>
    calculatePaint(u, { coverageRate: 10, containerSizes: [20] }),
  );
  return aggregateCalculatorResults(units)!;
}

describe("fence painting: the reported 25 × 6 ft × 5 ft job", () => {
  const input = fenceInput({});
  const expectedFt2 = 25 * 6 * 5 * 2; // both faces = 1,500 ft²
  const expectedM2 = expectedFt2 * SQFT_TO_M2; // 139.35 m²

  it("shows 1,500 ft² of painted area live, before calculating", () => {
    const a = surfaceRunArea(input.surfaceRuns![0], "fence");
    expect(a.faces).toBe(2);
    expect(a.copies).toBe(25);
    expect(a.grossArea).toBe(expectedFt2);
    expect(a.totalLength).toBe(150);
  });

  it("engine path quotes both faces of all 25 partitions", () => {
    const t = engineTotals(input);
    expect(t.gross_wall_area_m2).toBeCloseTo(expectedM2, 1);
    expect(t.net_wall_area_m2).toBeCloseTo(expectedM2, 1);
    // 139.35 m² × 2 coats ÷ 10 m²/L = 27.87 L → 2 × 20 L buckets.
    expect(t.theoretical_total_litres).toBeCloseTo(27.87, 1);
    expect(t.practical_total_buckets).toBe(2);
  });

  it("the old one-face quote (1 bucket) can no longer happen by default", () => {
    const oneFace = engineTotals(fenceInput({ faces: 1 }));
    expect(oneFace.practical_total_buckets).toBe(1);
    expect(engineTotals(input).practical_total_buckets).toBeGreaterThan(
      oneFace.practical_total_buckets,
    );
  });

  it("legacy fallback path quotes the same area", () => {
    const r = legacyTotals(input);
    expect(r.wallArea).toBeCloseTo(expectedM2, 1);
    expect(r.paintableArea).toBeCloseTo(expectedM2, 1);
  });
});

describe("fence painting: gates belong to the section, not each partition", () => {
  // A gate is its own painted item with its own size (see
  // fence-gate-paint.test.ts). Its gap only comes off the fence when the
  // user says the gate sits inside the measured length, and then once per
  // face for the section, never once per partition.
  const gateRun = {
    doors: 1,
    gateWidth: 3,
    gateHeight: 4,
    gateInLength: true,
    gatePaint: "separate" as const,
  };
  const gapM2 = 3 * 4 * SQFT_TO_M2; // gate 3 ft × 4 ft, fence 5 ft high

  it("one gate on a 25-partition fence is deducted once per face, not 25 times", () => {
    const withGate = engineTotals(fenceInput(gateRun));
    const noGate = engineTotals(fenceInput({}));
    expect(noGate.net_wall_area_m2 - withGate.net_wall_area_m2).toBeCloseTo(
      gapM2 * 2,
      2,
    );
    expect(withGate.door_area_m2).toBeCloseTo(gapM2 * 2, 2);
  });

  it("legacy path deducts the gate the same way", () => {
    const withGate = legacyTotals(fenceInput(gateRun));
    const noGate = legacyTotals(fenceInput({}));
    expect(noGate.paintableArea - withGate.paintableArea).toBeCloseTo(
      gapM2 * 2,
      2,
    );
  });

  it("exterior identical runs still carry their own doors (each run has them)", () => {
    const ext = fenceInput(
      { quantity: 3, doors: 1, length: 30, height: 10 },
      { projectType: "exterior" },
    );
    const t = engineTotals(ext);
    expect(t.door_area_m2).toBeCloseTo(0.9 * 2.1 * 3, 1);
  });
});

describe("invariant: every count field scales the quantity", () => {
  const cases: Array<[number, 1 | 2]> = [
    [1, 1],
    [1, 2],
    [7, 1],
    [25, 2],
    [40, 2],
  ];
  for (const [partitions, faces] of cases) {
    it(`${partitions} partitions × ${faces} face(s): live summary = engine = legacy`, () => {
      const input = fenceInput({ quantity: partitions, faces });
      const ft2 = surfaceRunArea(input.surfaceRuns![0], "fence").grossArea;
      expect(ft2).toBe(partitions * 6 * 5 * faces);
      expect(engineTotals(input).gross_wall_area_m2).toBeCloseTo(
        ft2 * SQFT_TO_M2,
        1,
      );
      expect(legacyTotals(input).wallArea).toBeCloseTo(ft2 * SQFT_TO_M2, 1);
    });
  }

  it("doubling partitions doubles the area; doubling faces doubles it again", () => {
    const a = engineTotals(fenceInput({ quantity: 10, faces: 1 }));
    const b = engineTotals(fenceInput({ quantity: 20, faces: 1 }));
    const c = engineTotals(fenceInput({ quantity: 20, faces: 2 }));
    expect(b.gross_wall_area_m2).toBeCloseTo(a.gross_wall_area_m2 * 2, 2);
    expect(c.gross_wall_area_m2).toBeCloseTo(b.gross_wall_area_m2 * 2, 2);
  });
});

describe("face defaults", () => {
  it("fence defaults to both faces, exterior wall to one", () => {
    expect(runFaces({}, "fence")).toBe(2);
    expect(runFaces({}, "exterior")).toBe(1);
    expect(runFaces({ faces: 1 }, "fence")).toBe(1);
    expect(runFaces({ faces: 2 }, "exterior")).toBe(2);
  });

  it("new fence rows start on both faces", () => {
    expect(newSurfaceRunRow(1, true).faces).toBe(2);
    expect(newSurfaceRunRow(1, false).faces).toBe(1);
  });

  it("a saved fence row with no faces field is quoted on both faces", () => {
    const run = { ...fenceInput({}).surfaceRuns![0] };
    delete (run as Partial<SurfaceRunRow>).faces;
    expect(surfaceRunArea(run, "fence").grossArea).toBe(1500);
  });

  it("a direct single-fence calculatePaint call defaults to both faces", () => {
    const r = calculatePaint(
      { ...fenceInput({}), length: 150, wallHeight: 5, surfaceRuns: undefined },
      { coverageRate: 10, containerSizes: [20] },
    );
    expect(r.wallArea).toBeCloseTo(1500 * SQFT_TO_M2, 1);
  });
});

describe("shared measurement (screeding etc.) fence mode", () => {
  it("hierarchy: partitions × length × height × both faces", () => {
    const r = calculateMeasurementEntry({
      id: "e",
      surfaceType: "fence",
      length: 6,
      height: 5,
      unit: "feet",
      quantity: 1,
      partitionCount: 25,
    });
    expect(r.areaM2).toBeCloseTo(1500 * SQFT_TO_M2, 2);
  });

  it("hierarchy: a gate is deducted from both faces once", () => {
    const base = {
      id: "e",
      surfaceType: "fence" as const,
      length: 6,
      height: 5,
      unit: "feet" as const,
      quantity: 1,
      partitionCount: 25,
    };
    const none = calculateMeasurementEntry(base).areaM2;
    const gate = calculateMeasurementEntry({ ...base, doors: 1 }).areaM2;
    expect(none - gate).toBeGreaterThan(0);
    const oneFaceNone = calculateMeasurementEntry({ ...base, faces: 1 }).areaM2;
    const oneFaceGate = calculateMeasurementEntry({
      ...base,
      faces: 1,
      doors: 1,
    }).areaM2;
    expect(none - gate).toBeCloseTo((oneFaceNone - oneFaceGate) * 2, 4);
  });

  it("space engine agrees", () => {
    const space = createSpace({
      name: "Fence",
      type: "other",
      surfaceType: "fence",
      length: 6,
      height: 5,
      unit: "feet",
      partitionCount: 25,
    });
    expect(calculateSpace(space).areaM2).toBeCloseTo(1500 * SQFT_TO_M2, 2);
    expect(calculateSpace({ ...space, faces: 1 }).areaM2).toBeCloseTo(
      750 * SQFT_TO_M2,
      2,
    );
  });
});

describe("Grafitex: a bare partition count cannot under-quote a measured area", () => {
  it("uses the measured area when it implies more partitions than the count", () => {
    // 25 partitions of 12 m² = 300 m² → 33.3 standard 9 m² partitions.
    const r = calculateFinish({
      finishType: "grafitex",
      area: 300,
      standardPartitionCount: 25,
      grafitexBucketPrice: 1000,
    } as never);
    expect(r.grafitexBucketsPractical).toBe(Math.ceil(300 / 9 / 2));
  });

  it("a count alone still works as before", () => {
    const r = calculateFinish({
      finishType: "grafitex",
      area: 0,
      standardPartitionCount: 4,
      grafitexBucketPrice: 1000,
    } as never);
    expect(r.grafitexBucketsPractical).toBe(2);
  });
});

describe("the waste margin reaches the buckets on every path", () => {
  // 1,500 ft² × 2 coats ÷ 10 m²/L = 27.87 L bare. With 50% waste that is
  // 41.81 L: three 20 L buckets, not the two the bare area needs.
  const bare = (1500 * SQFT_TO_M2 * 2) / 10;

  it("engine path buys for area × (1 + waste)", () => {
    const t = engineTotals(fenceInput({}, { wasteMargin: 50 }));
    expect(t.bare_total_litres).toBeCloseTo(bare, 2);
    expect(t.theoretical_total_litres).toBeCloseTo(bare * 1.5, 2);
    expect(t.practical_total_buckets).toBe(3);
  });

  it("the legacy path applies the same waste factor", () => {
    // The legacy path has its own surface-condition coverage factor, so
    // compare the waste step itself: litres to buy ÷ bare litres.
    const l = legacyTotals(fenceInput({}, { wasteMargin: 50 }));
    expect(l.adjustedLiters / l.paintRequiredLiters).toBeCloseTo(1.5, 2);
    expect(l.recommendedContainers[0].count).toBe(
      Math.ceil(l.adjustedLiters / 20),
    );
  });

  it("zero waste leaves the bare figure untouched", () => {
    const t = engineTotals(fenceInput({}));
    expect(t.theoretical_total_litres).toBeCloseTo(t.bare_total_litres, 6);
  });
});

describe("many identical rooms never round the project down", () => {
  it("sums unrounded litres, not litres rounded per room", () => {
    // A room whose litres round DOWN at 0.01 L: 3.333 m × 3 m walls.
    const room = expandEngineRooms({
      ...fenceInput({}),
      projectType: "room",
      unit: "meters",
      length: 1.1111,
      width: 0.5,
      wallHeight: 3,
      roomCount: 200,
      surfaceRuns: [],
    }).map((r) => calculateRoom(r, config));
    const t = aggregateEngineRooms(room, null);
    const exactPerRoom = (2 * (1.1111 + 0.5) * 3 * 2) / 10;
    expect(t.theoretical_total_litres).toBeGreaterThanOrEqual(
      exactPerRoom * 200 - 1e-6,
    );
  });
});
