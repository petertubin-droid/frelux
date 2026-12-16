/**
 * Unbuilt internal wall face (2026-12-16).
 *
 * A plain opening or a low partition is wall face nobody builds, but the DPC
 * and footing still run under it. The face comes off the wall area; the run,
 * and every substructure quantity priced from it, is left whole.
 */
import { describe, expect, it } from "vitest";

import {
  calculateBuildToRoof,
  DEFAULT_LABOUR,
  DEFAULT_PRICES,
  DEFAULT_WASTAGE,
  convertBuildToRoofUnits,
  validateBuildToRoofInput,
} from "../build-to-roof-engine";
import { defaultBuildToRoofInput } from "@/lib/ai-foundation/engines-registry";
import type { BuildToRoofInput } from "@/types/build-to-roof";

const base = (patch: Partial<BuildToRoofInput> = {}): BuildToRoofInput => ({
  ...(defaultBuildToRoofInput() as unknown as BuildToRoofInput),
  wastage: { ...DEFAULT_WASTAGE },
  prices: { ...DEFAULT_PRICES },
  labour: { ...DEFAULT_LABOUR },
  building_length: 12,
  building_width: 10,
  number_of_floors: 1,
  floor_to_floor_height: 3,
  internal_wall_length: 20,
  internal_wall_thickness: 0.15,
  ...patch,
});

const quantity = (input: BuildToRoofInput, label: string): number =>
  calculateBuildToRoof(input)
    .stages.flatMap((stage) => stage.quantities)
    .find((line) => line.label === label)?.base_quantity ?? NaN;

describe("unbuilt internal wall face", () => {
  it("comes off the internal wall gross area", () => {
    expect(quantity(base(), "Internal wall gross area")).toBeCloseTo(60, 3);
    expect(
      quantity(
        base({ internal_wall_void_area: 7.5 }),
        "Internal wall gross area",
      ),
    ).toBeCloseTo(52.5, 3);
  });

  it("leaves the DPC and internal footings priced on the whole run", () => {
    const without = base();
    const withVoid = base({ internal_wall_void_area: 7.5 });
    for (const label of [
      "DPC length",
      "Internal wall footing excavation",
      "Internal wall footing concrete",
    ]) {
      expect(quantity(withVoid, label)).toBeCloseTo(
        quantity(without, label),
        6,
      );
    }
  });

  it("says in the formula that it was taken off", () => {
    const line = calculateBuildToRoof(base({ internal_wall_void_area: 2 }))
      .stages.flatMap((stage) => stage.quantities)
      .find((entry) => entry.label === "Internal wall gross area")!;
    expect(line.formula).toMatch(/Unbuilt internal wall face/);
    expect(line.inputs.unbuilt_face).toBe(2);
  });

  it("is never more than the run itself", () => {
    expect(
      quantity(
        base({ internal_wall_void_area: 1000 }),
        "Internal wall gross area",
      ),
    ).toBe(0);
  });

  it("scales as an area when a feet estimate is converted", () => {
    const converted = convertBuildToRoofUnits(
      base({ internal_wall_void_area: 10 }),
      0.3048,
    );
    expect(converted.internal_wall_void_area).toBeCloseTo(10 * 0.3048 ** 2, 9);
  });

  it("refuses a negative area", () => {
    const errors = validateBuildToRoofInput(
      base({ internal_wall_void_area: -1 }),
    );
    expect(JSON.stringify(errors)).toMatch(/Unbuilt internal wall face/);
  });
});
