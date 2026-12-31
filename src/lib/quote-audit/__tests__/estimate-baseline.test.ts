import { beforeEach, describe, expect, it } from "vitest";
import {
  baselineFromResult,
  clearBaseline,
  loadBaseline,
  parseBaseline,
  saveBaseline,
} from "../estimate-baseline";
import type { BuildToRoofResult } from "@/types/build-to-roof";

const result = {
  project_name: "Abuja bungalow",
  total_floor_area: 140,
  number_of_floors: 1,
  stages: [
    {
      stage: "foundation",
      stage_label: "Foundation",
      materials_total: 3e6,
      labour_total: 1e6,
      stage_total: 4e6,
    },
    {
      stage: "roofing",
      stage_label: "Roofing",
      materials_total: 2e6,
      labour_total: 5e5,
      stage_total: 2.5e6,
    },
  ],
  shopping_list: [
    {
      label: "Cement (50 kg bag)",
      unit: "bag",
      unit_price: 9000,
      total_quantity: 500,
    },
    { label: "Unpriced", unit: "bag", unit_price: 0, total_quantity: 1 },
  ],
  materials_total: 5e6,
  labour_total: 2e6,
  wastage_allowance: 3e5,
  contingency: 7e5,
  grand_total: 7.7e6,
} as unknown as BuildToRoofResult;

describe("the estimate baseline", () => {
  beforeEach(() => localStorage.clear());

  it("keeps each stage and puts labour beyond the stages (supervision, day-rate trades) in fees", () => {
    const b = baselineFromResult(result, {
      source: "build-to-roof",
      marketCode: "ng",
      currencyCode: "ngn",
      now: new Date("2026-01-01"),
    });
    expect(b.stages.map((s) => [s.stage, s.total])).toEqual([
      ["foundation", 4e6],
      ["roofing", 2.5e6],
      ["fees_and_overheads", 5e5],
    ]);
    expect(b.stages.reduce((s, x) => s + x.total, 0) + b.contingency).toBe(
      b.grandTotal,
    );
    expect(b.marketCode).toBe("NG");
    expect(b.materials).toEqual([
      {
        label: "Cement (50 kg bag)",
        unit: "bag",
        unitPrice: 9000,
        quantity: 500,
      },
    ]);
  });

  it("saves and loads in the browser so Quote Checker and Track My Build can pick it up", () => {
    const b = baselineFromResult(result, {
      source: "plan-studio",
      marketCode: "NG",
      currencyCode: "NGN",
      projectName: "My plan",
    });
    expect(saveBaseline(b)).toBe(true);
    expect(loadBaseline()).toEqual(b);
    clearBaseline();
    expect(loadBaseline()).toBeNull();
  });

  it("refuses something that is not a baseline", () => {
    expect(parseBaseline({ version: 1, stages: [], grandTotal: 0 })).toBeNull();
    expect(parseBaseline("x")).toBeNull();
    localStorage.setItem("frelux:estimate-baseline:v1", "{not json");
    expect(loadBaseline()).toBeNull();
  });
});

describe("the Plan Studio drawing as a baseline", () => {
  it("takes its stages and puts the rest of the total in contingency", async () => {
    const { baselineFromPlanCost } = await import("../estimate-baseline");
    const b = baselineFromPlanCost(
      {
        priced: true,
        grandTotal: 9e6,
        materialsTotal: 6e6,
        labourTotal: 2e6,
        floorAreaM2: 90,
        storeys: 1,
        stageBreakdown: [
          { stage: "foundation", label: "Foundation", total: 3e6 },
          { stage: "walls", label: "Walls", total: 5e6 },
          { stage: "mystery", label: "?", total: 1 },
        ],
      },
      { marketCode: "ng", currencyCode: "ngn" },
    )!;
    expect(b.source).toBe("plan-studio");
    expect(b.stages.map((s) => s.stage)).toEqual(["foundation", "walls"]);
    expect(b.contingency).toBe(1e6);
  });

  it("gives no baseline for a drawing measured but not priced", async () => {
    const { baselineFromPlanCost } = await import("../estimate-baseline");
    expect(
      baselineFromPlanCost(
        {
          priced: false,
          grandTotal: null,
          materialsTotal: null,
          labourTotal: null,
          floorAreaM2: 90,
          storeys: 1,
          stageBreakdown: [],
        },
        { marketCode: "GH", currencyCode: "GHS" },
      ),
    ).toBeNull();
  });
});
