import { describe, expect, it } from "vitest";
import {
  sampleArea,
  sampleCementBag,
  sampleLength,
  sampleUnitSystem,
  sampleVolume,
} from "@/lib/home/sample-units";

/**
 * Hand arithmetic:
 *   3.048 m = 10 ft exactly (0.3048 m per foot)
 *   92.90304 m2 = 1000 sq ft (0.09290304 m2 per sq ft)
 *   1 m3 = 35.3146667 cu ft
 */
describe("sample units", () => {
  it("treats the markets that build in feet as imperial", () => {
    expect(sampleUnitSystem("US")).toBe("imperial");
    expect(sampleUnitSystem("CA")).toBe("imperial");
    expect(sampleUnitSystem("NG")).toBe("metric");
    expect(sampleUnitSystem("GB")).toBe("metric");
    expect(sampleUnitSystem("ke")).toBe("metric");
  });

  it("converts length on the exact foot definition", () => {
    const ten = sampleLength(3.048, "imperial");
    expect(ten.value).toBe("10");
    expect(ten.unit).toBe("ft");
    expect(sampleLength(3.048, "metric")).toEqual({ value: "3.05", unit: "m" });
  });

  it("converts area on the exact square foot definition", () => {
    const thousand = sampleArea(92.90304, "imperial");
    expect(thousand.value).toBe("1,000");
    expect(thousand.unit).toBe("sq ft");
    expect(sampleArea(92.90304, "metric").unit).toBe("m²");
  });

  it("converts volume to cubic feet", () => {
    const result = sampleVolume(1, "imperial");
    expect(Number(result.value.replace(/,/g, ""))).toBeCloseTo(35.31, 2);
    expect(result.unit).toBe("cu ft");
  });

  it("names the bag the market actually sells", () => {
    expect(sampleCementBag("imperial")).toBe("94 lb bags");
    expect(sampleCementBag("metric")).toBe("50 kg bags");
  });
});
