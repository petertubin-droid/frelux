import { describe, expect, it } from "vitest";
import { unitFactorsFor } from "../ifc-model-loader";
import { buildEstimateLines, subtotalByUnit } from "../model-estimate-link";

describe("unitFactorsFor", () => {
  it("SI prefixes: MILLI METRE = 0.001, area/volume prefixes square/cube", () => {
    const f = unitFactorsFor([
      { unitType: "LENGTHUNIT", name: "METRE", prefix: "MILLI" },
      { unitType: "AREAUNIT", name: "SQUARE_METRE", prefix: "CENTI" },
      { unitType: "VOLUMEUNIT", name: "CUBIC_METRE", prefix: "MILLI" },
      { unitType: "MASSUNIT", name: "GRAM", prefix: "KILO" },
    ]);
    expect(f.length).toBe(0.001);
    expect(f.area).toBeCloseTo(1e-4, 12);
    expect(f.volume).toBeCloseTo(1e-9, 18);
    expect(f.weight).toBe(1);
    expect(f.declared.length).toBe("MILLIMETRE");
  });

  it("conversion-based imperial units use exact factors; unknown ones are null", () => {
    const f = unitFactorsFor([
      { unitType: "LENGTHUNIT", name: "FOOT", conversionBased: true },
      { unitType: "AREAUNIT", name: "square feet", conversionBased: true },
      { unitType: "VOLUMEUNIT", name: "CUBIC_FURLONG", conversionBased: true },
      { unitType: "MASSUNIT", name: "POUND", conversionBased: true },
    ]);
    expect(f.length).toBe(0.3048);
    expect(f.area).toBe(0.09290304);
    expect(f.volume).toBeNull();
    expect(f.weight).toBe(0.45359237);
  });

  it("kinds the file does not assign stay SI (IFC default)", () => {
    expect(unitFactorsFor([])).toMatchObject({
      length: 1,
      area: 1,
      volume: 1,
      weight: 1,
    });
  });
});

describe("buildEstimateLines with unit factors", () => {
  const el = {
    expressID: 1,
    globalId: "W1",
    ifcClass: "IFCMEMBER",
    name: "Brace",
    quantities: [
      { name: "GrossWeight", kind: "weight" as const, value: 22.0462262 },
    ],
    geometry: [],
  };
  it("a pound weight becomes kg: 22.0462262 lb × 0.45359237 = 10 kg", () => {
    const idx = buildEstimateLines([el], {
      unitFactors: unitFactorsFor([
        { unitType: "MASSUNIT", name: "POUND", conversionBased: true },
      ]),
    });
    expect(idx.lines[0].quantity).toBeCloseTo(10, 6);
    expect(idx.lines[0].unit).toBe("kg");
  });
  it("an unknown weight unit drops the line and names it", () => {
    const idx = buildEstimateLines([el], {
      unitFactors: unitFactorsFor([
        { unitType: "MASSUNIT", name: "STONE", conversionBased: true },
      ]),
    });
    expect(idx.lines).toHaveLength(0);
    expect(idx.unconverted).toEqual(["Brace GrossWeight (STONE)"]);
  });
  it("subtotals never add different units", () => {
    const idx = buildEstimateLines([
      {
        ...el,
        globalId: "R1",
        ifcClass: "IFCROOF",
        name: "Roof",
        quantities: [{ name: "GrossArea", kind: "area" as const, value: 20 }],
      },
    ]);
    expect(subtotalByUnit(idx.lines)).toBe(
      "20 m² · 45 sheets · 360 screws · 0 m",
    );
  });
});
