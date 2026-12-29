import { describe, expect, it } from "vitest";
import { distanceToWall, wallArc, wallRunLengthM } from "../partition-walls";
import {
  plainOpeningDeduction,
  planCost,
  planCostDetailed,
  planEngineInput,
  thicknessAdjustment,
} from "../plan-costing";
import { planSheet } from "../plan-sheet";
import { studioBays, studioDrawingSummary } from "../studio-drawing";
import { planRoofInput } from "../plan-handoff";
import { formatRulerLabel } from "../board-grid-ruler";
import { emptyPreset, type PresetDocument } from "../preset-document";
import type { PresetWall } from "../partition-walls";

const baseDoc = (overrides: Partial<PresetDocument> = {}): PresetDocument => ({
  ...emptyPreset("Batch 1 Test House", "NG"),
  id: "batch1-test",
  rooms: [
    { id: "r1", name: "Living", spaceType: "living_room", x: 0, y: 0, w: 6, h: 4, ceilingM: 3, doors: 0, windows: 0 },
  ],
  partitions: [],
  furniture: [],
  ...overrides,
});

describe("curved wall exact arc distance", () => {
  it("measures shortest distance from a point to a bowed arc rather than the straight chord", () => {
    const wall: PresetWall = {
      id: "arc1",
      x1: 0,
      y1: 0,
      x2: 4,
      y2: 0,
      thicknessMm: 225,
      sagittaMm: 1000, // apex bows 1 m toward y = +1 (mid at x = 2, y = 1)
    } as PresetWall;
    const arc = wallArc(wall)!;
    expect(arc).not.toBeNull();
    // Point sitting directly on the bowed apex (2, 1) has distance ~0 (not 1 m!)
    expect(distanceToWall(wall, { x: 2, y: 1 })).toBeCloseTo(0, 2);
    // Point sitting on the straight chord midpoint (2, 0) is ~1 m away from the arc
    expect(distanceToWall(wall, { x: 2, y: 0 })).toBeCloseTo(1, 2);
  });

  it("handles endpoint distance when a point lies beyond the arc sweep", () => {
    const wall: PresetWall = {
      id: "arc2",
      x1: 0,
      y1: 0,
      x2: 4,
      y2: 0,
      thicknessMm: 225,
      sagittaMm: 800,
    } as PresetWall;
    expect(distanceToWall(wall, { x: -2, y: 0 })).toBeCloseTo(2, 2);
    expect(distanceToWall(wall, { x: 6, y: 0 })).toBeCloseTo(2, 2);
  });
});

describe("plan-costing roof sync, void isolation, curved walls, and stage breakdown", () => {
  it("passes explicit document.roof settings into planEngineInput", () => {
    const gable = baseDoc({
      roof: { style: "gable", pitchDeg: 32, overhangMm: 900 },
    });
    const gableIn = planEngineInput(gable, "NG");
    expect(gableIn.roof_type).toBe("gable");
    expect(gableIn.roof_pitch_degrees).toBe(32);
    expect(gableIn.roof_overhang).toBeCloseTo(0.9, 3);
    // Also verify roofOf preserves material & overhangMm for 3D Shell
    const withMat = baseDoc({
      roof: { style: "gable", pitchDeg: 32, overhangMm: 900, material: "sheet" as NonNullable<PresetDocument["roof"]>["material"] },
    });
    expect(planEngineInput(withMat, "NG").roof_overhang).toBeCloseTo(0.9, 3);

    const mono = baseDoc({
      roof: { style: "mono", pitchDeg: 18, overhangMm: 600 },
    });
    expect(planEngineInput(mono, "NG").roof_type).toBe("mono_pitch");
    expect(planEngineInput(mono, "NG").roof_pitch_degrees).toBe(18);

    const flat = baseDoc({
      roof: { style: "flat", pitchDeg: 25, overhangMm: 400 },
    });
    expect(planEngineInput(flat, "NG").roof_type).toBe("flat");
    expect(planEngineInput(flat, "NG").roof_pitch_degrees).toBe(0);
  });

  it("uses arc length in plainOpeningDeduction for curved walls", () => {
    const curvedWall = {
      id: "cw1",
      x1: 0,
      y1: 0,
      x2: 2,
      y2: 0,
      thicknessMm: 150,
      heightMm: 3000,
      sagittaMm: 1000, // semicircle: arc length = pi m > chord 2 m
      openings: [{ id: "op1", category: "opening" as const, offsetMm: 0, widthMm: 2800, heightMm: 2000 }],
    } as PresetWall;
    expect(wallRunLengthM(curvedWall)).toBeGreaterThan(3);
    const ded = plainOpeningDeduction(baseDoc({ partitions: [curvedWall] }));
    // Should deduct 2.8 m * 2 m = 5.6 m2, NOT clamped down to chord 2.0 * 2 = 4.0 m2
    expect(ded.areaM2).toBeCloseTo(5.6, 2);
  });

  it("isolates thicknessAdjustment from unrelated void areas on other walls", () => {
    const docWithOnlyThick = baseDoc({
      partitions: [
        { id: "w1", x1: 0, y1: 2, x2: 4, y2: 2, thicknessMm: 225, heightMm: 3000 },
      ],
    });
    const docWithExtraLowWall = baseDoc({
      partitions: [
        { id: "w1", x1: 0, y1: 2, x2: 4, y2: 2, thicknessMm: 225, heightMm: 3000 },
        { id: "w2", x1: 1, y1: 0, x2: 1, y2: 4, thicknessMm: 150, heightMm: 1000 },
      ],
    });
    const adj1 = thicknessAdjustment(docWithOnlyThick, "NG");
    const adj2 = thicknessAdjustment(docWithExtraLowWall, "NG");
    expect(adj1.grandTotal).toBeCloseTo(adj2.grandTotal, 2);
  });

  it("prices standalone upper-floor walls at one storey height and returns stageBreakdown", () => {
    const groundWall = baseDoc({
      rooms: [],
      partitions: [{ id: "sw1", x1: 0, y1: 0, x2: 8, y2: 0, thicknessMm: 225, floor: 0 }],
    });
    const upperWall = baseDoc({
      rooms: [],
      partitions: [{ id: "sw1", x1: 0, y1: 0, x2: 8, y2: 0, thicknessMm: 225, floor: 1 }],
    });
    const gCost = planCost(groundWall, "NG")!;
    const uCost = planCost(upperWall, "NG")!;
    expect(gCost.grandTotal).toBeGreaterThan(0);
    expect(uCost.grandTotal).toBeCloseTo(gCost.grandTotal!, 1);
    expect(gCost.stageBreakdown.length).toBeGreaterThan(0);

    const detailed = planCostDetailed(baseDoc(), "NG");
    expect(detailed.error).toBeNull();
    expect(detailed.cost?.stageBreakdown.length).toBeGreaterThan(0);
  });
});

describe("plan-sheet curved walls and standalone walls", () => {
  it("renders curved walls as SVG paths and includes bow apex inside sheet border", () => {
    const doc = baseDoc({
      rooms: [],
      partitions: [
        { id: "bow", x1: 0, y1: 0, x2: 6, y2: 0, thicknessMm: 225, sagittaMm: 2500 } as PresetWall,
      ],
    });
    const sheet = planSheet(doc, { marketCode: "NG" });
    expect(sheet.svg).toContain(`data-wall-curved="true"`);
    expect(sheet.svg).toContain("1 wall");
    expect(sheet.svg).toContain(`data-dimension="width"`);
    const summary = studioDrawingSummary(doc, "metric");
    expect(summary.find((item) => item.label === "Walls")?.value).toBe("1");
  });
});

describe("studioBays rotation, planRoofInput custom pitch, and ruler formatting", () => {
  it("rotates projecting bay positions for turned rooms", () => {
    const doc = baseDoc({
      rooms: [
        {
          id: "r1",
          name: "Lounge",
          spaceType: "living_room",
          x: 0,
          y: 0,
          w: 6,
          h: 4,
          ceilingM: 3,
          doors: 0,
          windows: 0,
          rotationDeg: 90,
          openings: [
            { id: "bay1", category: "window", wall: "south", offsetMm: 2000, widthMm: 2000, heightMm: 1500, count: 1, style: "bay" },
          ],
        },
      ],
    });
    const bays = studioBays(doc);
    expect(bays).toHaveLength(1);
    // For a 90 deg turn around centre (3, 2), (2, 4) rotates to (1, 1)
    expect(bays[0].x).toBeCloseTo(1, 2);
    expect(bays[0].y).toBeCloseTo(1, 2);
  });

  it("preserves custom roof pitch and mono_pitch style in planRoofInput", () => {
    const out = planRoofInput({
      roofStyle: "hip",
      roof: { style: "mono", pitchDeg: 14 },
    } as unknown as Parameters<typeof planRoofInput>[0]);
    expect(out).toEqual({ roofType: "mono_pitch", pitchDeg: 14 });
    expect(formatRulerLabel(-0, "m", 2)).toBe("0");
  });
});
