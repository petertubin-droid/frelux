import { describe, expect, it } from "vitest";
import { imperialOf } from "@/components/tools/specialist/units";

// Regression: kPa was divided by 47.88 (the Pa-per-psf figure), so a 389 kPa
// allowable bearing showed as 8.12 psf in feet markets instead of 8,124 psf.
describe("specialist imperial equivalents", () => {
  it("converts kPa to psf like kN/m² (1 kPa = 20.885 psf)", () => {
    expect(imperialOf(1, "kPa")).toEqual({ value: 20.89, unit: "psf" });
    expect(imperialOf(389, "kPa")!.value).toBeCloseTo(8124.4, 0);
    expect(imperialOf(389, "kPa")).toEqual(imperialOf(389, "kN/m²"));
  });

  it("keeps the force conversion: 100 kN = 22.48 kip", () => {
    expect(imperialOf(100, "kN")).toEqual({ value: 22.48, unit: "kip" });
  });
});
