/**
 * Regression: fence and gate paint was under-quoted.
 *
 * - A gate was treated as a door-sized hole (0.9 × 2.1 m, a house door
 *   size the fence page never showed) and SUBTRACTED from the fence. The
 *   gate itself, a painted surface on both sides, was never bought.
 * - Partitions are measured between pillars, so the gate is not inside
 *   them: subtracting it took paint off a wall that was never counted.
 * - Pillars (their front faces and the returns standing proud of the wall)
 *   and the top of the wall had no input at all.
 * - "Other openings" used the hidden house window size.
 * - The legacy path re-picked containers from the first surface's size:
 *   a small first surface bought dozens of small tins.
 *
 * Worked example (metres, coverage 10 m²/L, 2 coats, 20 L buckets, no
 * waste): 10 partitions × 3 m × 2.4 m both sides = 144 m²; 11 pillars
 * 0.45 m wide on a 0.225 m wall = 11 × 2 × 2.4 × (0.45 + 0.225) = 35.64 m²;
 * top of wall 30 × 0.225 + 11 × 0.45² = 8.9775 m²; one solid gate
 * 3.6 × 2.1 m both sides = 15.12 m². Total 203.7375 m² → 40.75 L → 3
 * buckets. The old quote was 144 − 3.78 = 140.22 m² → 2 buckets.
 */
import { describe, it, expect } from "vitest";
import { calculateRoom, type PaintEngineConfig } from "../paint-engine";
import {
  expandEngineRooms,
  expandLegacyInputs,
  aggregateEngineRooms,
  aggregateCalculatorResults,
  surfaceRunArea,
  fenceBreakdownM2,
  fenceRunProblems,
  gatePaintShare,
} from "../multi-unit";
import { calculatePaint } from "@/lib/calc";
import type { CalculatorInput, CalculatorResult, SurfaceRunRow } from "@/types";
import type {
  EstimationProduct,
  EstimationProductQuality,
} from "@/types/estimation";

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
} as unknown as EstimationProductQuality;
const config = {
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

const compound: Partial<SurfaceRunRow> = {
  length: 3,
  height: 2.4,
  quantity: 10,
  doors: 1,
  gateWidth: 3.6,
  gateHeight: 2.1,
  pillars: 11,
  pillarSize: 0.45,
  wallThickness: 0.225,
  paintTop: true,
};

function fence(
  run: Partial<SurfaceRunRow>,
  over: Partial<CalculatorInput> = {},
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
    unit: "meters",
    includeCeiling: false,
    wasteMargin: 0,
    surfaceCondition: "screeded",
    colorCondition: "same_or_light",
    includePrimer: false,
    surfaceRuns: [
      {
        id: "s1",
        label: "Front fence",
        length: 0,
        height: 0,
        quantity: 1,
        doors: 0,
        windows: 0,
        faces: 2,
        ...run,
      },
    ],
    ...over,
  };
}

const engine = (input: CalculatorInput) =>
  aggregateEngineRooms(
    expandEngineRooms(input).map((r) => calculateRoom(r, config)),
    null,
    input.wasteMargin,
  );
const legacy = (input: CalculatorInput, sizes = [20]) =>
  aggregateCalculatorResults(
    expandLegacyInputs(input).map((u) =>
      calculatePaint(u, { coverageRate: 10, containerSizes: sizes }),
    ),
    sizes,
  )!;

describe("compound fence worked example", () => {
  const input = fence(compound);

  it("live area adds pillars, top of wall and the gate", () => {
    const a = surfaceRunArea(input.surfaceRuns![0], "fence");
    expect(a.grossArea).toBeCloseTo(144, 6);
    expect(a.pillarArea).toBeCloseTo(35.64, 6);
    expect(a.topArea).toBeCloseTo(8.9775, 6);
    expect(a.gateArea).toBeCloseTo(15.12, 6);
    expect(a.gateGapArea).toBe(0);
    expect(a.totalArea).toBeCloseTo(203.7375, 6);
    expect(a.netArea).toBeCloseTo(203.7375, 6);
  });

  it("engine path buys 3 buckets, not the old 2", () => {
    const t = engine(input);
    expect(t.net_wall_area_m2).toBeCloseTo(203.74, 1);
    expect(t.theoretical_total_litres).toBeCloseTo(40.75, 1);
    expect(t.practical_total_buckets).toBe(3);
    expect(t.door_area_m2).toBe(0);
  });

  it("legacy path quotes the same area and buckets", () => {
    const r = legacy(input);
    expect(r.paintableArea).toBeCloseTo(203.74, 1);
    // The legacy path applies its own surface factor to coverage; the
    // buckets must still cover its litres, rounded once for the project.
    expect(r.adjustedLiters).toBeCloseTo((203.74 * 2) / r.coverageRate, 1);
    expect(r.recommendedContainers).toEqual([
      { size: 20, count: Math.ceil(r.adjustedLiters / 20) },
    ]);
  });

  it("result breakdown lists every part in m²", () => {
    expect(fenceBreakdownM2(input)).toEqual({
      panelArea: 144,
      pillarArea: 35.64,
      topArea: 8.98,
      gateArea: 15.12,
      separateGateArea: 0,
      gateGapArea: 0,
      openingArea: 0,
    });
  });

  it("the same fence entered in feet gives the same paint", () => {
    const ft = (m: number) => m / 0.3048;
    const inFeet = fence(
      {
        ...compound,
        length: ft(3),
        height: ft(2.4),
        gateWidth: ft(3.6),
        gateHeight: ft(2.1),
        pillarSize: ft(0.45),
        wallThickness: ft(0.225),
      },
      { unit: "feet" },
    );
    expect(engine(inFeet).net_wall_area_m2).toBeCloseTo(203.74, 1);
    expect(engine(inFeet).practical_total_buckets).toBe(3);
    expect(legacy(inFeet).paintableArea).toBeCloseTo(203.74, 1);
    expect(fenceBreakdownM2(inFeet).gateArea).toBeCloseTo(15.12, 2);
  });
});

describe("gates", () => {
  it("a gate adds paint; it is no longer subtracted at a hidden door size", () => {
    const noGate = engine(fence({ ...compound, doors: 0 }));
    const withGate = engine(fence(compound));
    expect(withGate.net_wall_area_m2 - noGate.net_wall_area_m2).toBeCloseTo(
      15.12,
      1,
    );
  });

  it("two gates double the gate area", () => {
    const a = surfaceRunArea(
      fence({ ...compound, doors: 2 }).surfaceRuns![0],
      "fence",
    );
    expect(a.gateArea).toBeCloseTo(30.24, 6);
  });

  it("an open bar gate is painted on its metal share only", () => {
    expect(gatePaintShare({ gateStyle: "open", gateMetalPercent: 40 })).toBe(
      0.4,
    );
    expect(gatePaintShare({ gateStyle: "solid", gateMetalPercent: 40 })).toBe(
      1,
    );
    const a = surfaceRunArea(
      fence({ ...compound, gateStyle: "open", gateMetalPercent: 40 })
        .surfaceRuns![0],
      "fence",
    );
    expect(a.gateArea).toBeCloseTo(6.048, 6);
  });

  it("a gate set to separate metal paint is shown but not bought", () => {
    const input = fence({ ...compound, gatePaint: "separate" });
    const a = surfaceRunArea(input.surfaceRuns![0], "fence");
    expect(a.gateArea).toBe(0);
    expect(a.separateGateArea).toBeCloseTo(15.12, 6);
    expect(engine(input).net_wall_area_m2).toBeCloseTo(188.62, 1);
    expect(legacy(input).paintableArea).toBeCloseTo(188.62, 1);
    expect(fenceBreakdownM2(input).separateGateArea).toBe(15.12);
  });

  it("a gate is painted on both sides even when the fence is one side only", () => {
    const a = surfaceRunArea(
      fence({ ...compound, faces: 1 }).surfaceRuns![0],
      "fence",
    );
    expect(a.gateArea).toBeCloseTo(15.12, 6);
    expect(a.grossArea).toBeCloseTo(72, 6);
  });

  it("a gate inside a continuous wall takes its gap off every painted face", () => {
    // One 30 m wall, 2.4 m high, gate inside it: the gap comes off both
    // faces and the gate is painted instead.
    const input = fence({
      length: 30,
      height: 2.4,
      doors: 1,
      gateWidth: 3.6,
      gateHeight: 2.1,
      gateInLength: true,
    });
    const a = surfaceRunArea(input.surfaceRuns![0], "fence");
    expect(a.gateGapArea).toBeCloseTo(15.12, 6);
    expect(a.netArea).toBeCloseTo(144, 6);
    const t = engine(input);
    expect(t.door_area_m2).toBeCloseTo(15.12, 2);
    expect(t.net_wall_area_m2).toBeCloseTo(144, 1);
    expect(legacy(input).paintableArea).toBeCloseTo(144, 1);
  });

  it("a gate taller than the wall only takes the wall's height out", () => {
    const a = surfaceRunArea(
      fence({
        length: 30,
        height: 1.8,
        doors: 1,
        gateWidth: 3,
        gateHeight: 2.4,
        gateInLength: true,
      }).surfaceRuns![0],
      "fence",
    );
    expect(a.gateGapArea).toBeCloseTo(3 * 1.8 * 2, 6);
    expect(a.gateArea).toBeCloseTo(3 * 2.4 * 2, 6);
  });

  it("a gate-only job (no fence) is quoted", () => {
    const input = fence({ doors: 1, gateWidth: 3.6, gateHeight: 2.1 });
    expect(fenceRunProblems(input.surfaceRuns![0])).toEqual([]);
    const t = engine(input);
    expect(t.net_wall_area_m2).toBeCloseTo(15.12, 2);
    // 15.12 × 2 ÷ 10 = 3.02 L → one bucket.
    expect(t.practical_total_buckets).toBe(1);
    // 20 L buckets only, even when 4 L tins are configured.
    expect(legacy(input, [4, 20]).recommendedContainers).toEqual([
      { size: 20, count: 1 },
    ]);
  });
});

describe("other openings use their own size", () => {
  it("deducts width × height on every painted face", () => {
    const input = fence({
      length: 3,
      height: 2.4,
      quantity: 10,
      windows: 4,
      openingWidth: 0.4,
      openingHeight: 0.4,
    });
    const a = surfaceRunArea(input.surfaceRuns![0], "fence");
    expect(a.openingArea).toBeCloseTo(4 * 0.16 * 2, 6);
    expect(engine(input).net_wall_area_m2).toBeCloseTo(144 - 1.28, 2);
    expect(legacy(input).paintableArea).toBeCloseTo(144 - 1.28, 2);
  });
});

describe("pillars and the top of the wall", () => {
  it("pillar returns follow (2 × width − wall thickness) per face", () => {
    const a = surfaceRunArea(
      fence({
        length: 3,
        height: 2,
        quantity: 2,
        pillars: 3,
        pillarSize: 0.45,
        wallThickness: 0.225,
        faces: 1,
      }).surfaceRuns![0],
      "fence",
    );
    expect(a.pillarArea).toBeCloseTo(3 * 1 * 2 * 0.675, 6);
  });

  it("a taller pillar uses its own height", () => {
    const a = surfaceRunArea(
      fence({
        length: 3,
        height: 2,
        pillars: 2,
        pillarSize: 0.45,
        pillarHeight: 2.4,
        wallThickness: 0.225,
      }).surfaceRuns![0],
      "fence",
    );
    expect(a.pillarArea).toBeCloseTo(2 * 2 * 2.4 * 0.675, 6);
  });

  it("a pillar flush with the wall adds only its front face", () => {
    const a = surfaceRunArea(
      fence({
        length: 3,
        height: 2,
        pillars: 1,
        pillarSize: 0.2,
        wallThickness: 0.225,
      }).surfaceRuns![0],
      "fence",
    );
    expect(a.pillarArea).toBeCloseTo(1 * 2 * 2 * 0.2, 6);
  });

  it("the top of the wall is painted only when asked", () => {
    const off = surfaceRunArea(
      fence({ ...compound, paintTop: false }).surfaceRuns![0],
      "fence",
    );
    expect(off.topArea).toBe(0);
  });
});

describe("exterior wall runs are unchanged", () => {
  it("ignore fence-only fields", () => {
    const a = surfaceRunArea(
      {
        id: "x",
        label: "Wall",
        length: 10,
        height: 3,
        quantity: 1,
        doors: 1,
        windows: 0,
        pillars: 5,
        pillarSize: 0.45,
        wallThickness: 0.2,
        gateWidth: 3,
        gateHeight: 2,
        paintTop: true,
      },
      "exterior",
    );
    expect(a.totalArea).toBe(30);
    expect(a.gateArea + a.pillarArea + a.topArea).toBe(0);
  });
});

describe("fenceRunProblems: nothing is assumed", () => {
  const base: SurfaceRunRow = {
    id: "p",
    label: "Back fence",
    length: 3,
    height: 2,
    quantity: 4,
    doors: 0,
    windows: 0,
  };
  it("a plain fence is fine", () => {
    expect(fenceRunProblems(base)).toEqual([]);
  });
  it("asks for the gate size", () => {
    expect(fenceRunProblems({ ...base, doors: 1 }).join()).toMatch(
      /gate width and height/,
    );
  });
  it("asks for the open gate's metal share", () => {
    expect(
      fenceRunProblems({
        ...base,
        doors: 1,
        gateWidth: 3,
        gateHeight: 2,
        gateStyle: "open",
      }).join(),
    ).toMatch(/how much of the open gate is metal/);
  });
  it("asks for the opening size", () => {
    expect(fenceRunProblems({ ...base, windows: 2 }).join()).toMatch(
      /other openings/,
    );
  });
  it("asks for pillar width and wall thickness", () => {
    const p = fenceRunProblems({ ...base, pillars: 5 }).join();
    expect(p).toMatch(/pillar width/);
    expect(p).toMatch(/wall thickness/);
  });
  it("asks for wall thickness to paint the top", () => {
    expect(fenceRunProblems({ ...base, paintTop: true }).join()).toMatch(
      /wall thickness/,
    );
  });
  it("needs both length and height, or a gate", () => {
    expect(fenceRunProblems({ ...base, height: 0 }).join()).toMatch(
      /both the length and the height/,
    );
    expect(fenceRunProblems({ ...base, length: 0, height: 0 }).join()).toMatch(
      /or add a gate/,
    );
  });
});

describe("legacy containers are picked for the project total", () => {
  const unit = (litres: number, size: number): CalculatorResult =>
    ({
      wallArea: 1,
      ceilingArea: 0,
      doorArea: 0,
      windowArea: 0,
      paintableArea: 1,
      paintRequiredLiters: litres,
      adjustedLiters: litres,
      recommendedContainers: [{ size, count: 1 }],
      totalRecommendedLiters: size,
      leftoverLiters: 0,
      primerLiters: 0,
      primerContainers: [],
      primerTotalLiters: 0,
      heightWarning: null,
      primerRecommended: false,
    }) as unknown as CalculatorResult;

  it("a small first surface no longer buys a pile of small tins", () => {
    // 2 L of pillars first (one 4 L tin), then 58 L of wall.
    const r = aggregateCalculatorResults([unit(2, 4), unit(58, 20)], [4, 20])!;
    expect(r.recommendedContainers).toEqual([{ size: 20, count: 3 }]);
    expect(r.totalRecommendedLiters).toBe(60);
  });

  it("without sizes it uses every size seen, not the first one", () => {
    const r = aggregateCalculatorResults([unit(2, 4), unit(58, 20)])!;
    expect(r.recommendedContainers).toEqual([{ size: 20, count: 3 }]);
  });
});

describe("engine and legacy paths use the same coverage for every surface", () => {
  // Neither config has surface rows, so both fall back to the documented
  // surface table. Before this fix the engine used ×1.0 for every surface
  // while the legacy path used the table (smooth ×1.15 → 11.5 vs 10 m²/L).
  for (const surface of ["screeded", "smooth", "textured"] as const) {
    it(`${surface}: same litres and buckets on both paths`, () => {
      const input = fence(compound, { surfaceCondition: surface });
      const e = engine(input);
      const l = legacy(input);
      expect(e.theoretical_total_litres).toBeCloseTo(l.adjustedLiters, 1);
      expect(e.practical_total_buckets).toBe(
        l.recommendedContainers.reduce((s, c) => s + c.count, 0),
      );
    });
  }

  it("smooth (previously painted) needs 15% less paint than bare screed", () => {
    const bare = engine(fence(compound, { surfaceCondition: "screeded" }));
    const sealed = engine(fence(compound, { surfaceCondition: "smooth" }));
    expect(sealed.theoretical_total_litres).toBeCloseTo(
      bare.theoretical_total_litres / 1.15,
      1,
    );
  });

  it("a missing surface defaults to the bare-screed baseline on both paths", () => {
    const input = fence(compound, { surfaceCondition: undefined });
    expect(engine(input).theoretical_total_litres).toBeCloseTo(40.75, 1);
    expect(legacy(input).adjustedLiters).toBeCloseTo(40.75, 1);
  });
});
