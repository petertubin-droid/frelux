import { describe, expect, it } from "vitest";
import { steelWeight } from "@/lib/engineering/steel-weight";

describe("steelWeight: impossible angle geometry", () => {
  it("refuses an angle thicker than its leg instead of weighing it", () => {
    expect(() =>
      steelWeight({
        shape: "angle",
        width_mm: 50,
        thickness_mm: 60,
        length_mm: 6000,
      }),
    ).toThrow("Thickness must be less than the leg length.");
    expect(() =>
      steelWeight({
        shape: "angle",
        width_mm: 50,
        thickness_mm: 50,
        length_mm: 6000,
      }),
    ).toThrow(/less than the leg/);
  });

  it("still weighs a real 50 x 6 angle: (2x50x6 - 36) = 564 mm^2, 4.43 kg/m", () => {
    const r = steelWeight({
      shape: "angle",
      width_mm: 50,
      thickness_mm: 6,
      length_mm: 1000,
    });
    expect(r.area_mm2).toBe(564);
    expect(r.mass_per_m).toBeCloseTo(4.4274, 4);
  });
});
