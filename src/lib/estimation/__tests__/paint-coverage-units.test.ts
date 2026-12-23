/**
 * Coverage is compared in m² per litre per coat, but paint types and qualities
 * are saved with their own unit. These tests pin the conversion that happens
 * before a rate is judged, with every figure worked by hand:
 *
 *   38 m² per US gallon  = 38 / 3.785411784             = 10.039 m²/L
 *   350 ft² per US gallon = 350 × 0.09290304 / 3.785411784 = 8.590 m²/L
 *   120 ft² per litre    = 120 × 0.09290304             = 11.148 m²/L
 *   200 m² per 20-L bucket = 200 / 20                    = 10 m²/L
 */
import { describe, expect, it } from "vitest";
import {
  coverageInM2PerLitre,
  resolveStoredPaintCoverage,
} from "../paint-coverage";

describe("coverageInM2PerLitre", () => {
  it("converts every stored unit to m² per litre", () => {
    expect(coverageInM2PerLitre(11, "m2_per_liter")).toBe(11);
    expect(coverageInM2PerLitre(38, "m2_per_gallon")).toBe(10.039);
    expect(coverageInM2PerLitre(350, "ft2_per_gallon")).toBe(8.59);
    expect(coverageInM2PerLitre(120, "ft2_per_liter")).toBe(11.148);
    expect(coverageInM2PerLitre(200, "m2_per_bucket")).toBe(10);
    expect(coverageInM2PerLitre(200, "m2_per_bucket", 25)).toBe(8);
  });

  it("reads a missing unit as m² per litre, the unit the column defaults to", () => {
    expect(coverageInM2PerLitre(10, null)).toBe(10);
    expect(coverageInM2PerLitre("10.5", undefined)).toBe(10.5);
  });

  it("does not guess at an unknown unit or a non-number", () => {
    expect(coverageInM2PerLitre(10, "sq_yd_per_quart")).toBeNull();
    expect(coverageInM2PerLitre(0, "m2_per_liter")).toBeNull();
    expect(coverageInM2PerLitre(-4, "m2_per_liter")).toBeNull();
    expect(coverageInM2PerLitre("abc", "m2_per_liter")).toBeNull();
    expect(coverageInM2PerLitre(null, "m2_per_liter")).toBeNull();
  });
});

describe("resolveStoredPaintCoverage", () => {
  it("a quality saved in m² per gallon is not taken as m² per litre", () => {
    // Old resolver: 38 read as 38 m²/L, almost four times the real spread,
    // so a 100 m² two-coat job was quoted 5.26 L instead of 19.92 L.
    const resolved = resolveStoredPaintCoverage({
      quality: { coverage: 38, coverage_unit: "m2_per_gallon" },
      paintType: { coverage_rate: 12, coverage_unit: "m2_per_liter" },
    });
    expect(resolved).toEqual({
      rate: 10.039,
      source: "quality",
      isFallback: false,
    });
  });

  it("a bucket rate is used, not skipped as implausible", () => {
    // 200 sat above the 100 m²/L ceiling, so the quality's own rate was
    // ignored and the paint type's 12 was quoted instead.
    const resolved = resolveStoredPaintCoverage({
      quality: { coverage: 200, coverage_unit: "m2_per_bucket" },
      paintType: { coverage_rate: 12, coverage_unit: "m2_per_liter" },
    });
    expect(resolved?.rate).toBe(10);
    expect(resolved?.source).toBe("quality");
  });

  it("a US paint type in ft² per gallon resolves to its real rate", () => {
    const resolved = resolveStoredPaintCoverage({
      quality: null,
      paintType: { coverage_rate: 350, coverage_unit: "ft2_per_gallon" },
    });
    expect(resolved).toEqual({
      rate: 8.59,
      source: "paint_type",
      isFallback: false,
    });
  });

  it("falls through an unreadable unit to the next configured rate", () => {
    const resolved = resolveStoredPaintCoverage({
      quality: { coverage: 10, coverage_unit: "sq_yd_per_quart" },
      paintType: { coverage_rate: 11, coverage_unit: "m2_per_liter" },
    });
    expect(resolved?.rate).toBe(11);
    expect(resolved?.source).toBe("paint_type");
  });

  it("returns null when nothing is configured anywhere", () => {
    expect(
      resolveStoredPaintCoverage({
        quality: { coverage: null },
        paintType: null,
        rule: null,
      }),
    ).toBeNull();
  });
});
