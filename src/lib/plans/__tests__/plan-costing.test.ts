/**
 * The drawing priced by the engine (2026-12-10).
 *
 * The point of this suite is that the Plan Studio sidebar is not allowed to have
 * its own arithmetic. Everything here is measured against the engine that prices
 * a building: the input says what the drawing says, the cost moves the way a
 * real building's cost moves, and the openings the draughtsman placed are the
 * ones that get deducted.
 */
import { describe, expect, it } from "vitest";

import {
  DEFAULT_WALLS,
  PLOT_PRESETS,
  addOpening,
  emptyPreset,
  floorCount,
  measuresOf,
  plotFit,
  buildableArea,
  customPlotFor,
  plotPresetsForMarket,
  validatePreset,
  wallsOf,
  type PresetDocument,
  type PresetRoom,
} from "../preset-document";
import { planCost, planEngineInput, planMarketIsPriced } from "../plan-costing";
import {
  blocksPerM2,
  calculateBuildToRoof,
} from "@/lib/estimation/build-to-roof-engine";
import { documentFromPlan } from "../preset-document";
import { buildPlanSpecifications } from "../plan-presets";
import { BUILDING_TYPE_CATALOGUE } from "@/lib/measurement/building-type-catalogue";

const room = (
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  floor = 0,
): PresetRoom => ({
  id: name.toLowerCase().replace(/\s+/g, "-"),
  name,
  spaceType: "bedroom",
  x,
  y,
  w,
  h,
  ceilingM: 3,
  doors: 1,
  windows: 1,
  floor,
});

/** A 10 × 8 m house: two rooms side by side, one partition down the middle. */
const house = (): PresetDocument => ({
  ...emptyPreset("Ten by eight"),
  rooms: [room("Living", 0, 0, 5, 8), room("Bed", 5, 0, 5, 8)],
});

describe("walls: the plan says which wall is which", () => {
  it("defaults to a 225 mm outer wall and a 150 mm partition", () => {
    expect(wallsOf(house())).toEqual(DEFAULT_WALLS);
    expect(DEFAULT_WALLS.externalThicknessMm).toBe(225);
    expect(DEFAULT_WALLS.internalThicknessMm).toBe(150);
  });

  it("uses what the drawing states", () => {
    const plan = {
      ...house(),
      walls: { externalThicknessMm: 225, internalThicknessMm: 125 },
    };
    expect(wallsOf(plan).internalThicknessMm).toBe(125);
  });

  it("measures partitions as well as the outer wall", () => {
    const measures = measuresOf(house());
    // 10 + 8 doubled = 36 m of outer wall, and one 8 m partition.
    expect(measures.externalWallM).toBeCloseTo(36, 2);
    expect(measures.internalWallM).toBeCloseTo(8, 2);
    expect(measures.externalWallAreaM2).toBeCloseTo(108, 2);
    expect(measures.internalWallAreaM2).toBeCloseTo(24, 2);
    expect(measures.grossWallAreaM2).toBeCloseTo(132, 2);
  });

  it("hands the engine the thickness the plan states", () => {
    const plan = {
      ...house(),
      walls: { externalThicknessMm: 225, internalThicknessMm: 125 },
    };
    const input = planEngineInput(plan, "NG");
    expect(input.wall_thickness).toBeCloseTo(0.225, 3);
    expect(input.internal_wall_thickness).toBeCloseTo(0.125, 3);
    // Blocks are named by width in inches, so 225 mm is a 9 inch block.
    expect(input.block_width).toBe(9);
  });
});

describe("plot: named sizes are a local convention, not a world standard", () => {
  it("uses the Nigerian survey convention: a full plot is 50 x 100 ft", () => {
    const named = plotPresetsForMarket("NG");
    const byKey = Object.fromEntries(named.map((p) => [p.key, p]));
    expect(byKey["50x100"].label).toMatch(/full plot/);
    expect(byKey["50x50"].label).toMatch(/half plot/);
    expect(byKey["100x100"].label).toMatch(/two plots/);
    expect(byKey["50x100"].widthM).toBeCloseTo(15.24, 2);
    expect(byKey["50x100"].depthM).toBeCloseTo(30.48, 2);
  });

  it("offers no named plots where the names mean nothing", () => {
    for (const market of ["US", "GB", "DE", "AU", "KE", ""]) {
      expect(plotPresetsForMarket(market)).toEqual([]);
    }
  });

  it("starts a custom plot that the drawing fits, whatever its origin", () => {
    const moved: PresetDocument = {
      ...house(),
      rooms: house().rooms.map((room) => ({
        ...room,
        x: room.x + 5,
        y: room.y + 7,
      })),
    };
    const plot = customPlotFor(moved);
    const plan = { ...moved, plot };
    expect(plotFit(plan)!.fits).toBe(true);
    expect(validatePreset(plan).some((i) => i.code === "outside-plot")).toBe(
      false,
    );
    expect(customPlotFor(emptyPreset("Empty")).widthM).toBeGreaterThan(0);
  });
});

describe("plot: the plan has to fit the land", () => {
  const withPlot = (plan: PresetDocument, key = "50x100"): PresetDocument => {
    const preset = PLOT_PRESETS.find((entry) => entry.key === key)!;
    return {
      ...plan,
      plot: {
        widthM: preset.widthM,
        depthM: preset.depthM,
        frontSetbackM: 6,
        sideSetbackM: 3,
        rearSetbackM: 3,
        presetKey: preset.key,
      },
    };
  };

  it("takes the setbacks off the plot to get the buildable area", () => {
    const plan = withPlot(house());
    // 15.24 m wide less 3 m each side; 30.48 m deep less 6 m front and 3 m rear.
    const buildable = buildableArea(plan)!;
    expect(buildable.w).toBeCloseTo(9.24, 2);
    expect(buildable.h).toBeCloseTo(21.48, 2);
    expect(buildable.x).toBeCloseTo(3, 2);
    expect(buildable.y).toBeCloseTo(3, 2);
  });

  it("accepts a house that sits inside the setbacks", () => {
    // 8 m wide, against a 9.24 m buildable width on a 50 x 100 ft plot with 3 m
    // side setbacks.
    const plan = withPlot({
      ...house(),
      rooms: [room("Living", 0, 0, 4, 8), room("Bed", 4, 0, 4, 8)],
    });
    const fit = plotFit(plan)!;
    expect(fit.fits).toBe(true);
    expect(
      validatePreset(plan).some((issue) => issue.code === "outside-plot"),
    ).toBe(false);
  });

  it("refuses a house that runs past a setback, and says which one", () => {
    // A 10 m wide house on a 9.24 m buildable width: 0.76 m over on the right.
    const tooWide = withPlot({
      ...house(),
      rooms: [room("Living", 0, 0, 8, 8), room("Bed", 8, 0, 6, 8)],
    });
    const fit = plotFit(tooWide)!;
    expect(fit.fits).toBe(false);
    expect(fit.overhang.right).toBeCloseTo(4.76, 2);
    const issue = validatePreset(tooWide).find(
      (entry) => entry.code === "outside-plot",
    );
    expect(issue?.message).toContain("right");
  });

  it("refuses setbacks that leave nothing to build on", () => {
    const plan = withPlot(house());
    const squeezed = {
      ...plan,
      plot: { ...plan.plot!, sideSetbackM: 8 },
    };
    expect(buildableArea(squeezed)).toBeNull();
    expect(
      validatePreset(squeezed).some((issue) => issue.code === "plot-too-small"),
    ).toBe(true);
  });

  it("checks nothing when no plot is set", () => {
    expect(plotFit(house())).toBeNull();
    expect(
      validatePreset(house()).some((issue) => issue.code === "outside-plot"),
    ).toBe(false);
  });
});

describe("cost: the engine prices the drawing", () => {
  it("translates the drawing into the engine's own geometry", () => {
    const input = planEngineInput(house(), "NG");
    const measures = measuresOf(house());
    expect(input.building_length).toBeCloseTo(measures.widthM, 2);
    expect(input.building_width).toBeCloseTo(measures.depthM, 2);
    expect(input.internal_wall_length).toBeCloseTo(measures.internalWallM, 2);
    expect(input.number_of_floors).toBe(1);
    expect(input.market_code).toBe("NG");
  });

  it("prices a house with a real total and a real block count", () => {
    const cost = planCost(house(), "NG")!;
    expect(cost).not.toBeNull();
    expect(cost.grandTotal).toBeGreaterThan(0);
    expect(cost.blocks).not.toBeNull();
    expect(cost.blocks!).toBeGreaterThan(0);
    expect(cost.floorAreaM2).toBeCloseTo(80, 2);
    expect(cost.storeys).toBe(1);
    // Materials plus labour cannot exceed the total, which carries contingency.
    expect(cost.materialsTotal! + cost.labourTotal!).toBeLessThanOrEqual(
      cost.grandTotal! + 1,
    );
  });

  it("costs more when the house gets bigger", () => {
    const small = planCost(house(), "NG")!;
    const big = planCost(
      {
        ...house(),
        rooms: [room("Living", 0, 0, 10, 8), room("Bed", 10, 0, 10, 8)],
      },
      "NG",
    )!;
    expect(big.grandTotal!).toBeGreaterThan(small.grandTotal!);
    expect(big.blocks!).toBeGreaterThan(small.blocks!);
  });

  it("prices a two storey plan as two storeys", () => {
    const plan: PresetDocument = {
      ...house(),
      rooms: [
        room("Living", 0, 0, 5, 8, 0),
        room("Bed", 5, 0, 5, 8, 0),
        room("Living up", 0, 0, 5, 8, 1),
        room("Bed up", 5, 0, 5, 8, 1),
      ],
    };
    const cost = planCost(plan, "NG")!;
    expect(floorCount(plan)).toBe(2);
    expect(cost.storeys).toBe(2);
    expect(planEngineInput(plan, "NG").number_of_floors).toBe(2);
    expect(planEngineInput(plan, "NG").building_type).toBe("duplex");
    expect(cost.floorAreaM2).toBeCloseTo(160, 2);
    expect(cost.grandTotal!).toBeGreaterThan(
      planCost(house(), "NG")!.grandTotal!,
    );
  });

  it("deducts the openings that were actually drawn", () => {
    const bare: PresetDocument = {
      ...emptyPreset("Bare"),
      rooms: [{ ...room("Living", 0, 0, 6, 5), doors: 0, windows: 0 }],
    };
    const withWindow = addOpening(
      bare,
      "living",
      { category: "window", wall: "north", widthMm: 1800, heightMm: 1500 },
      "NG",
    );
    const bareCost = planCost(bare, "NG")!;
    const windowedCost = planCost(withWindow, "NG")!;
    // A 1.8 x 1.5 m window is 2.7 m2 of wall the blocklayer does not build.
    expect(windowedCost.openingsAreaM2).toBeCloseTo(2.7, 2);
    expect(windowedCost.netWallAreaM2).toBeCloseTo(
      bareCost.netWallAreaM2 - 2.7,
      2,
    );
    expect(windowedCost.netWallAreaM2).toBeLessThan(bareCost.netWallAreaM2);
  });

  it("reports the block rule it is consistent with", () => {
    const cost = planCost(house(), "NG")!;
    // The engine's own rate for an 18 x 9 inch block with a 12 mm joint. (The
    // 9.13 figure quoted for Nigeria is the 450 x 225 mm metric block, which is
    // a different module; the drawing is priced with the engine's 18 x 9, so
    // the sidebar and the estimator cannot disagree.)
    expect(blocksPerM2(18, 9)).toBeCloseTo(8.86, 2);
    // The engine reports the foundation course and the walls separately, and
    // internal walls in their own partition block, and the building needs all.
    expect(cost.blockLines.map((line) => line.label)).toEqual([
      "Blocks (foundation)",
      "Blocks (internal foundation)",
      "Blocks (walls)",
      "Blocks (internal walls)",
    ]);
    expect(cost.blocks).toBe(
      Math.round(
        cost.blockLines.reduce((total, line) => total + line.quantity, 0),
      ),
    );
    expect(cost.blocks!).toBeGreaterThan(1000);
  });

  it("prices in the market it is given, and measures without pricing where it has no book", () => {
    const ng = planCost(house(), "NG")!;
    expect(ng.priced).toBe(true);
    expect(ng.grandTotal).toBeGreaterThan(0);
    // The engine will not hand Nigerian rates to a market with no book of its
    // own, so the honest answer is no price rather than a naira sum read as
    // dollars, but the quantities are the drawing's and hold everywhere.
    for (const market of ["US", "GB", "DE", "KE", "AU"]) {
      const cost = planCost(house(), market)!;
      expect(cost, market).not.toBeNull();
      expect(cost.priced).toBe(false);
      expect(cost.grandTotal).toBeNull();
      expect(cost.materialsTotal).toBeNull();
      expect(cost.labourTotal).toBeNull();
      expect(cost.floorAreaM2).toBe(ng.floorAreaM2);
      expect(cost.blocks!).toBeGreaterThan(1000);
    }
    expect(planMarketIsPriced("ng")).toBe(true);
    expect(planMarketIsPriced("US")).toBe(false);
  });

  it("names the block the outer wall is built from", () => {
    const six = {
      ...house(),
      walls: { externalThicknessMm: 150, internalThicknessMm: 125 },
    };
    expect(planEngineInput(six, "NG").block_size).toBe("6inch");
    expect(planEngineInput(house(), "NG").block_size).toBe("9inch");
  });

  it("prices nothing rather than guessing at nothing", () => {
    expect(planCost(emptyPreset("Empty"), "NG")).toBeNull();
  });
  it("quotes exactly the engine's own total for a published plan", () => {
    // The 3-bedroom bungalow the catalogue publishes, converted to a drawing the
    // way the page converts it. The drawer's figure must be the engine's figure,
    // because it is the engine's computation read back, not a second arithmetic.
    const programme = BUILDING_TYPE_CATALOGUE.find(
      (entry) => entry.key === "3br-bungalow",
    )!;
    const specification = buildPlanSpecifications(programme, "NG")[0];
    const drawing = documentFromPlan(specification);

    const cost = planCost(drawing, "NG")!;
    const engine = calculateBuildToRoof(planEngineInput(drawing, "NG"));

    expect(cost.grandTotal).toBe(engine.grand_total);
    const engineBlocks = Math.round(
      engine.shopping_list
        .filter((line) => /block/i.test(line.label) && /pcs/i.test(line.unit))
        .reduce((sum, line) => sum + line.total_quantity, 0),
    );
    expect(cost.blocks).toBe(engineBlocks);
  });
});
