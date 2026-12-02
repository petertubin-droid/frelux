import { describe, expect, it } from "vitest";
import {
  CARBON_STEEL_DENSITY,
  convertLength,
  convertMass,
  steelWeight,
} from "./steel-weight";

/**
 * Hand arithmetic, carbon steel at 7,850 kg/m^3.
 *
 *   Plate 1 m x 1 m x 10 mm
 *     area    = 1000 x 10 = 10,000 mm^2
 *     volume  = 10,000 x 1000 mm = 1e7 mm^3 = 0.01 m^3
 *     mass    = 0.01 x 7850 = 78.5 kg  (the published figure for 10 mm plate)
 *
 *   Round bar 20 mm diameter, 1 m
 *     area    = pi x 400 / 4 = 314.1593 mm^2
 *     mass/m  = 314.1593e-6 x 7850 = 2.4662 kg/m  (matches the 2.466 kg/m
 *               tabulated for 20 mm bar, the same figure the reinforcement
 *               engine uses)
 *
 *   Pipe 100 mm outside, 5 mm wall, 1 m
 *     area    = pi (100^2 - 90^2)/4 = pi x 1900/4 = 1492.2569 mm^2
 *     mass/m  = 1492.2569e-6 x 7850 = 11.7142 kg/m
 *
 *   Equal angle 50 x 50 x 5, 1 m
 *     area    = 2 x 50 x 5 - 25 = 475 mm^2
 *     mass/m  = 475e-6 x 7850 = 3.7288 kg/m
 */

describe("steel weight", () => {
  it("weighs a square metre of 10 mm plate at 78.5 kg", () => {
    const result = steelWeight({
      shape: "plate",
      length_mm: 1000,
      width_mm: 1000,
      thickness_mm: 10,
    });
    expect(result.area_mm2).toBeCloseTo(10_000, 6);
    expect(result.volume_m3).toBeCloseTo(0.01, 9);
    expect(result.mass_kg).toBeCloseTo(78.5, 6);
  });

  it("matches the tabulated mass per metre of a 20 mm round bar", () => {
    const result = steelWeight({
      shape: "round_bar",
      length_mm: 1000,
      diameter_mm: 20,
    });
    expect(result.mass_per_m).toBeCloseTo(2.4662, 3);
    expect(result.mass_kg).toBeCloseTo(2.4662, 3);
  });

  it("takes the bore out of a pipe rather than weighing it solid", () => {
    const result = steelWeight({
      shape: "pipe",
      length_mm: 1000,
      diameter_mm: 100,
      thickness_mm: 5,
    });
    expect(result.area_mm2).toBeCloseTo(1492.2569, 3);
    expect(result.mass_per_m).toBeCloseTo(11.7142, 3);
  });

  it("counts the angle corner once", () => {
    const result = steelWeight({
      shape: "angle",
      length_mm: 1000,
      width_mm: 50,
      thickness_mm: 5,
    });
    expect(result.area_mm2).toBeCloseTo(475, 6);
    expect(result.mass_per_m).toBeCloseTo(3.7288, 3);
  });

  it("scales linearly with length", () => {
    const one = steelWeight({
      shape: "square_bar",
      length_mm: 1000,
      width_mm: 25,
    });
    const six = steelWeight({
      shape: "square_bar",
      length_mm: 6000,
      width_mm: 25,
    });
    expect(six.mass_kg).toBeCloseTo(one.mass_kg * 6, 6);
  });

  it("accepts another density instead of pretending stainless is carbon", () => {
    const stainless = steelWeight({
      shape: "plate",
      length_mm: 1000,
      width_mm: 1000,
      thickness_mm: 10,
      density_kg_m3: 8000,
    });
    expect(stainless.mass_kg).toBeCloseTo(80, 6);
    expect(CARBON_STEEL_DENSITY).toBe(7850);
  });

  it("refuses a wall thicker than the pipe radius", () => {
    expect(() =>
      steelWeight({
        shape: "pipe",
        length_mm: 1000,
        diameter_mm: 100,
        thickness_mm: 50,
      }),
    ).toThrow(/less than half/i);
  });

  it("refuses a dimension that cannot exist", () => {
    expect(() =>
      steelWeight({
        shape: "plate",
        length_mm: 1000,
        width_mm: 0,
        thickness_mm: 10,
      }),
    ).toThrow(/positive number/i);
  });

  it("converts inches and pounds on their exact definitions", () => {
    expect(convertLength(1, "inch", "mm")).toBeCloseTo(25.4, 10);
    expect(convertLength(1, "foot", "mm")).toBeCloseTo(304.8, 10);
    expect(convertMass(1, "lb", "kg")).toBeCloseTo(0.45359237, 10);
    expect(convertMass(2.20462262, "lb", "kg")).toBeCloseTo(1, 6);
  });
});
