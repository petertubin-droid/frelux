/**
 * Regression: a door or window must come OFF the area, never go on it.
 *
 * Reported on the plastering calculator: entering a window raised the
 * quantities instead of lowering them. On the Plaster & Render page the
 * "Openings deducted" box was sent to the engine alongside an area the engine
 * treated as already net, so the window was never subtracted and only the
 * reported gross area went up.
 *
 * Every engine that takes openings is run here twice, without and with the
 * same window, and must give a smaller (never larger) area and quantity with
 * the window. A new engine that takes openings belongs in this file.
 */
import { describe, expect, it } from "vitest";

import { calculatePlasterRender } from "@/lib/estimation/plaster-render-engine";
import { calculatePlasteringTakeoff } from "@/lib/estimation/plastering-standalone-engine";
import { calculateMasonryTakeoff } from "@/lib/estimation/masonry-standalone-engine";
import { calculateDrywallTakeoff } from "@/lib/estimation/drywall-standalone-engine";
import { calculateIcfWall } from "@/lib/estimation/icf-engine";
import { calculateEifsWall } from "@/lib/estimation/eifs-engine";
import {
  netAreaAfterOpenings,
  structuralDeduction,
  tradeDeduction,
} from "@/lib/estimation/openings";
import { rowsDeductionM2 } from "@/components/estimators/OpeningsEditor";
import { scheduleTotals, draftsToSchedule } from "@/lib/measurement/building-schedule";
import { plasteringTakeoffFromSchedule } from "@/lib/estimation/building-schedule-takeoff";
import { calculateWallAreas } from "@/lib/wallfinishing/quantity-engine";
import { calculatePaintableArea } from "@/lib/calc";
import { calculateScreedingArea } from "@/lib/utils";
import { calculateWallpaperEstimate } from "@/lib/calculators/wallpaper-calculator";

const WINDOW = { widthM: 1.2, heightM: 1.2 }; // 1.44 m2

describe("openings reduce the area on every engine", () => {
  describe("plaster and render", () => {
    const base = {
      system: "exterior_render" as const,
      marketCode: "GB",
      substrate: "clay_brick" as const,
      thicknessMm: 15,
      grainMm: 2 as const,
      texturedCoatMm: 4,
      wastePercent: 10,
    };

    it("deducts the openings box from a whole-wall area (the page's input)", () => {
      const without = calculatePlasterRender({ ...base, grossAreaM2: 100, openingAreaM2: 0 });
      const withWindow = calculatePlasterRender({ ...base, grossAreaM2: 100, openingAreaM2: 12 });
      expect(withWindow.netAreaM2).toBe(88);
      expect(withWindow.grossAreaM2).toBe(100);
      expect(withWindow.openingsDeductedM2).toBe(12);
      expect(withWindow.totals.bags).toBeLessThan(without.totals.bags);
      expect(withWindow.totals.primerLitres).toBeLessThan(without.totals.primerLitres);
    });

    it("never deducts more than the wall", () => {
      const r = calculatePlasterRender({ ...base, grossAreaM2: 10, openingAreaM2: 25 });
      expect(r.netAreaM2).toBe(0);
      expect(r.openingsDeductedM2).toBe(10);
    });

    it("an already-net area is not raised by the openings box", () => {
      const without = calculatePlasterRender({ ...base, areaM2: 100, openingAreaM2: 0 });
      const withWindow = calculatePlasterRender({ ...base, areaM2: 100, openingAreaM2: 12 });
      expect(withWindow.netAreaM2).toBe(without.netAreaM2);
      expect(withWindow.totals.bags).toBe(without.totals.bags);
    });

    it("deducts from length x height", () => {
      const without = calculatePlasterRender({ ...base, lengthM: 10, heightM: 3, wallCount: 2 });
      const withWindow = calculatePlasterRender({
        ...base, lengthM: 10, heightM: 3, wallCount: 2, openingAreaM2: 6,
      });
      expect(withWindow.netAreaM2).toBe(without.netAreaM2 - 6);
    });
  });

  it("plastering takeoff: the page deducts the editor's openings before sizing", () => {
    const rows = [{ id: "w", label: "Window", ...WINDOW, count: 2 }];
    const deducted = rowsDeductionM2(rows, "trade");
    expect(deducted).toBeGreaterThan(0);
    const without = calculatePlasteringTakeoff({ marketCode: "NG", surfaceAreaM2: 48 });
    const withWindow = calculatePlasteringTakeoff({
      marketCode: "NG",
      surfaceAreaM2: Math.max(0, 48 - deducted),
    });
    expect(withWindow.totalAreaM2).toBeLessThan(without.totalAreaM2);
    expect(withWindow.cementWeightKg).toBeLessThan(without.cementWeightKg);
  });

  it("plastering from a room schedule: more windows, less plaster", () => {
    const area = (windows: number) =>
      plasteringTakeoffFromSchedule(
        draftsToSchedule(
          [{ id: "r", name: "Room", length: 4, width: 4, height: 3, quantity: 1, doors: 1, windows } as never],
          "m" as never,
          { marketCode: "NG" },
        ),
        { marketCode: "NG" },
        2,
      ).result.totalAreaM2;
    expect(area(1)).toBeLessThan(area(0));
    expect(area(2)).toBeLessThan(area(1));
  });

  it("schedule totals deduct under both policies", () => {
    const schedule = (windows: number) =>
      draftsToSchedule(
        [{ id: "r", name: "Room", length: 4, width: 4, height: 3, quantity: 1, doors: 0, windows } as never],
        "m" as never,
      );
    for (const policy of ["structural", "trade"] as const) {
      expect(scheduleTotals(schedule(1), { policy }).netWallAreaM2).toBeLessThan(
        scheduleTotals(schedule(0), { policy }).netWallAreaM2,
      );
    }
  });

  it("shared opening policy: deductions are never negative", () => {
    const groups = [{ category: "window" as const, widthMm: 1200, heightMm: 1200, count: 3 }];
    expect(tradeDeduction(groups).deductionM2).toBeGreaterThan(0);
    expect(structuralDeduction(groups).deductionM2).toBeCloseTo(4.32, 3);
    expect(netAreaAfterOpenings(30, groups).netAreaM2).toBeLessThan(30);
    expect(netAreaAfterOpenings(30, groups, { policy: "structural" }).netAreaM2).toBeCloseTo(25.68, 3);
  });

  it("masonry: a window removes blocks", () => {
    const run = (openings?: Parameters<typeof calculateMasonryTakeoff>[0]["openings"]) =>
      calculateMasonryTakeoff({ marketCode: "NG", wallLengthM: 10, wallHeightM: 3, openings });
    const without = run();
    const withWindow = run([{ id: "w", description: "Window", ...WINDOW, quantity: 1 }]);
    expect(withWindow.netWallAreaM2).toBeCloseTo(without.netWallAreaM2 - 1.44, 2);
    expect(withWindow.unitsRequiredGross).toBeLessThan(without.unitsRequiredGross);
  });

  it("drywall: a window removes board", () => {
    const run = (openings?: Parameters<typeof calculateDrywallTakeoff>[0]["openings"]) =>
      calculateDrywallTakeoff({ marketCode: "US", wallLengthM: 10, wallHeightM: 2.7, openings });
    const without = run();
    const withWindow = run([{ id: "w", ...WINDOW, quantity: 1 }]);
    expect(withWindow.netWallAreaM2).toBeLessThan(without.netWallAreaM2);
    expect(withWindow.boardAreaM2).toBeLessThan(without.boardAreaM2);
  });

  it("ICF: a window removes wall area", () => {
    const run = (openings?: Parameters<typeof calculateIcfWall>[0]["openings"]) =>
      calculateIcfWall({ wallLengthM: 10, wallHeightM: 3, coreThicknessMm: 150 as never, openings });
    const without = run();
    const withWindow = run([{ id: "w", label: "Window", ...WINDOW, count: 1 }]);
    expect(withWindow.geometry?.netWallAreaM2 ?? (withWindow as never as { netWallAreaM2: number }).netWallAreaM2)
      .toBeLessThan(without.geometry?.netWallAreaM2 ?? (without as never as { netWallAreaM2: number }).netWallAreaM2);
  });

  it("EIFS: a window removes facade area", () => {
    const run = (openings?: Parameters<typeof calculateEifsWall>[0]["openings"]) =>
      calculateEifsWall({ wallLengthM: 10, wallHeightM: 3, insulationThicknessMm: 100 as never, openings });
    const net = (r: ReturnType<typeof run>) =>
      (r as never as { geometry?: { netFacadeAreaM2: number }; netFacadeAreaM2?: number }).geometry
        ?.netFacadeAreaM2 ?? (r as never as { netFacadeAreaM2: number }).netFacadeAreaM2;
    expect(net(run([{ id: "w", label: "Window", ...WINDOW, count: 1 }]))).toBeLessThan(net(run()));
  });

  it("wall finishing: a deducted window lowers the net area", () => {
    const wall = (openings: Parameters<typeof calculateWallAreas>[0]["openings"]) =>
      calculateWallAreas({
        id: "a", label: "A", lengthM: 4, heightM: 3, surface: "interior",
        wallSystemId: "s", assemblyId: "x", openings, excludedAreaM2: 0,
      });
    const withWindow = wall([
      { id: "w", type: "window" as never, ...WINDOW, quantity: 1, revealDepthM: 0, deduct: true },
    ]);
    expect(withWindow.netAreaM2).toBeCloseTo(12 - 1.44, 3);
    expect(withWindow.finishingAreaM2).toBeLessThan(wall([]).finishingAreaM2);
  });

  it("paint: paintable area falls with each window", () => {
    expect(calculatePaintableArea(40, 0, 0, 1.44, false)).toBeCloseTo(38.56, 3);
    expect(calculatePaintableArea(40, 0, 0, 0, false)).toBe(40);
  });

  it("screeding: a window lowers the net area", () => {
    const run = (windows: number) =>
      calculateScreedingArea({
        method: "full_room", roomLength: 4, roomWidth: 4, wallWidth: 0, wallCount: 1,
        wallHeight: 3, doors: 0, doorDims: { width: 0.9, height: 2.1 },
        windows, windowDims: { width: 1.2, height: 1.2 }, unit: "meters",
      } as never);
    expect(run(1).netScreedingArea).toBeCloseTo(run(0).netScreedingArea - 1.44, 2);
  });

  it("wallpaper: a window never raises the net area", () => {
    const run = (windows: number) =>
      calculateWallpaperEstimate({
        walls: [{ id: "a", label: "A", widthM: 4, heightM: 2.6, doors: 0, windows }],
        rollWidthM: 0.53, rollLengthM: 10.05, stockFormat: "roll", unitsPerPackage: 1,
        openingDoorWidthM: 0.9, openingDoorHeightM: 2.1,
        openingWindowWidthM: 1.2, openingWindowHeightM: 1.2,
        pattern: "random", patternRepeatM: 0, trimAllowanceM: 0.1, wasteRate: 0,
        extraRoll: false, rollPrice: 0, labourPerRoll: 0, adhesivePerRolls: 5,
        adhesivePackPrice: 0, adhesiveRequired: false,
      });
    expect(run(1).netAreaM2).toBeLessThan(run(0).netAreaM2);
  });
});
