import { describe, expect, it } from "vitest";
import { computeRulerTicks } from "@/lib/plans/board-grid-ruler";
import { planCostDetailed } from "@/lib/plans/plan-costing";
import { planRoofInput } from "@/lib/plans/plan-handoff";
import { emptyPreset, type PresetDocument } from "@/lib/plans/preset-document";
import { studioBays } from "@/lib/plans/studio-drawing";

describe("global readiness and mathematical verification", () => {
  it("rotates bay side and origin cleanly across 90, 180, and 270 degree turns", () => {
    const cases: Array<{
      wall: "south" | "west" | "north" | "east";
      rotationDeg: number;
      expectedSide: "front" | "left" | "rear" | "right";
      expectedX: number;
      expectedY: number;
    }> = [
      // Room (0,0)-(6,4), centre (3,2)
      // south wall bay: x=[2,4], y=4 -> 90 CW: x=1, y=[1,3], side="left"
      { wall: "south", rotationDeg: 90, expectedSide: "left", expectedX: 1, expectedY: 1 },
      // south wall bay: x=[2,4], y=4 -> 180: x=[2,4], y=0, side="rear"
      { wall: "south", rotationDeg: 180, expectedSide: "rear", expectedX: 2, expectedY: 0 },
      // south wall bay: x=[2,4], y=4 -> 270 CW: x=5, y=[1,3], side="right"
      { wall: "south", rotationDeg: 270, expectedSide: "right", expectedX: 5, expectedY: 1 },
      // east wall bay: x=6, y=[1,3] -> 90 CW: x=[2,4], y=5, side="front"
      { wall: "east", rotationDeg: 90, expectedSide: "front", expectedX: 2, expectedY: 5 },
      // west wall bay: x=0, y=[1,3] -> 90 CW: x=[2,4], y=-1, side="rear"
      { wall: "west", rotationDeg: 90, expectedSide: "rear", expectedX: 2, expectedY: -1 },
      // north wall bay: x=[2,4], y=0 -> 90 CW: x=5, y=[1,3], side="right"
      { wall: "north", rotationDeg: 90, expectedSide: "right", expectedX: 5, expectedY: 1 },
    ];

    for (const c of cases) {
      const offsetMm = c.wall === "south" || c.wall === "north" ? 2000 : 1000;
      const doc: PresetDocument = {
        ...emptyPreset("Turned bay", "GB"),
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
            doors: 1,
            windows: 0,
            rotationDeg: c.rotationDeg,
            openings: [
              {
                id: "bay1",
                category: "window",
                wall: c.wall,
                offsetMm,
                widthMm: 2000,
                heightMm: 1500,
                count: 1,
                style: "bay",
              },
            ],
          },
        ],
      };
      const [bay] = studioBays(doc);
      expect(bay.side).toBe(c.expectedSide);
      expect(bay.x).toBeCloseTo(c.expectedX, 4);
      expect(bay.y).toBeCloseTo(c.expectedY, 4);
    }
  });

  it("keeps ruler major ticks strictly on multiples of majorStepM across metric and imperial zooms", () => {
    const units = ["m", "cm", "mm", "ft"] as const;
    const spans = [
      { start: -5, end: 15, px: 900 },
      { start: 0, end: 80, px: 320 },
      { start: -100, end: 400, px: 400 },
    ];
    for (const unit of units) {
      for (const s of spans) {
        const result = computeRulerTicks(s.start, s.end, s.px, unit);
        expect(result.ticks.length).toBeGreaterThan(0);
        let prevPx = -Infinity;
        for (const tick of result.ticks) {
          expect(Number.isFinite(tick.worldM)).toBe(true);
          expect(Number.isFinite(tick.px)).toBe(true);
          expect(tick.px).toBeGreaterThanOrEqual(prevPx - 1e-6);
          prevPx = tick.px;
          if (tick.major) {
            expect(tick.label).toBeDefined();
            expect(tick.label).not.toContain("NaN");
            expect(tick.label).not.toBe("-0");
            const mult = Math.round(tick.worldM / result.majorStepM);
            expect(Math.abs(tick.worldM / result.majorStepM - mult)).toBeLessThan(1e-3);
          }
        }
      }
    }
  });

  it("reconciles stageBreakdown to grandTotal for bay-window and custom-thickness plans and stays unpriced outside verified books", () => {
    const docWithBayAndCustomWall: PresetDocument = {
      ...emptyPreset("Bay and wall", "NG"),
      rooms: [
        {
          id: "r1",
          name: "Sitting room",
          spaceType: "living_room",
          x: 0,
          y: 0,
          w: 6,
          h: 5,
          ceilingM: 3,
          doors: 1,
          windows: 1,
          openings: [
            {
              id: "b1",
              category: "window",
              label: "Bay window",
              wall: "south",
              offsetMm: 1500,
              widthMm: 2200,
              heightMm: 1500,
              count: 1,
              style: "bay",
            },
          ],
        },
      ],
      partitions: [
        {
          id: "p1",
          x1: 0,
          y1: 2.5,
          x2: 6,
          y2: 2.5,
          thicknessMm: 225,
          floor: 0,
        },
      ],
    };

    const ng = planCostDetailed(docWithBayAndCustomWall, "NG");
    expect(ng.error).toBeNull();
    expect(ng.cost?.priced).toBe(true);
    const ngSum = (ng.cost?.stageBreakdown ?? []).reduce((acc, s) => acc + s.total, 0);
    expect(Math.abs(ngSum - (ng.cost?.grandTotal ?? 0))).toBeLessThan(5);
    expect(
      ng.cost?.stageBreakdown?.some((s) => s.stage === "bay_window_works"),
    ).toBe(true);

    // Standalone wall with custom thickness
    const standaloneDoc: PresetDocument = {
      ...emptyPreset("Standalone 225", "NG"),
      rooms: [],
      partitions: [
        {
          id: "w1",
          x1: 0,
          y1: 0,
          x2: 8,
          y2: 0,
          thicknessMm: 225,
          floor: 0,
        },
      ],
    };
    const ngWall = planCostDetailed(standaloneDoc, "NG");
    expect(ngWall.error).toBeNull();
    expect(ngWall.cost?.priced).toBe(true);
    const wallSum = (ngWall.cost?.stageBreakdown ?? []).reduce(
      (acc, s) => acc + s.total,
      0,
    );
    expect(Math.abs(wallSum - (ngWall.cost?.grandTotal ?? 0))).toBeLessThan(5);

    // Markets without a verified price book must honestly return unpriced (never borrow NGN)
    for (const market of ["GB", "US"]) {
      const unpriced = planCostDetailed(
        { ...docWithBayAndCustomWall, marketCode: market },
        market,
      );
      expect(unpriced.error).toBeNull();
      expect(unpriced.cost?.priced).toBe(false);
      expect(unpriced.cost?.grandTotal).toBeNull();
    }
  });

  it("preserves mono_pitch, gable, hip, and flat styles in planRoofInput", () => {
    expect(
      planRoofInput({ roofStyle: "hip", roof: { style: "mono", pitchDeg: 18 } } as unknown as Parameters<typeof planRoofInput>[0]),
    ).toEqual({ roofType: "mono_pitch", pitchDeg: 18 });
    expect(
      planRoofInput({ roofStyle: "hip", roof: { style: "gable", pitchDeg: 32 } } as unknown as Parameters<typeof planRoofInput>[0]),
    ).toEqual({ roofType: "gable", pitchDeg: 32 });
    expect(
      planRoofInput({ roofStyle: "hip", roof: { style: "flat", pitchDeg: 25 } } as unknown as Parameters<typeof planRoofInput>[0]),
    ).toEqual({ roofType: "flat", pitchDeg: 0 });
    expect(
      planRoofInput({ roofStyle: "gable", roof: { style: "none", pitchDeg: 25 } } as unknown as Parameters<typeof planRoofInput>[0]),
    ).toEqual({ roofType: "flat", pitchDeg: 0 });
  });
});
