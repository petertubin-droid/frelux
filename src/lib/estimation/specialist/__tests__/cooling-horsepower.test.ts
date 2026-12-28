/**
 * Cooling capacity in the unit people actually buy it in.
 *
 * A Nigerian shop sells a 12,000 BTU/h split as "1.5 HP" and a 9,000 BTU/h one
 * as "1 HP". The engine gave only BTU/h, so the figure had to be translated in
 * the buyer's head before it could be compared with a price. The conversion is
 * printed with its division, and the standard sizes on sale are pinned below so
 * a change to the convention cannot pass silently.
 */
import { describe, expect, it } from "vitest";
import {
  BTU_PER_HP,
  DEFAULT_UNIT_SIZES_BTU,
  horsepowerForBtu,
} from "../cooling-load-engine";

describe("horsepower as shops label a split", () => {
  it("uses 9,000 BTU/h to the horsepower", () => {
    expect(BTU_PER_HP).toBe(9000);
  });

  it("labels every size on sale the way the shop does", () => {
    const labels = DEFAULT_UNIT_SIZES_BTU.map((btu) => [
      btu,
      horsepowerForBtu(btu),
    ]);
    expect(labels).toEqual([
      [9000, 1],
      [12000, 1.5],
      [18000, 2],
      [24000, 2.5],
      [30000, 3.5],
      [36000, 4],
      [48000, 5.5],
      [60000, 6.5],
    ]);
  });

  it("lands on a half-horsepower step for a capacity in between", () => {
    expect(horsepowerForBtu(10500)).toBe(1);
    expect(horsepowerForBtu(11500)).toBe(1.5);
    expect(horsepowerForBtu(22000)).toBe(2.5);
  });

  it("is the division it prints, so a reader can check it", () => {
    for (const btu of DEFAULT_UNIT_SIZES_BTU) {
      const hp = horsepowerForBtu(btu);
      expect(Math.abs(hp * BTU_PER_HP - btu)).toBeLessThanOrEqual(
        BTU_PER_HP / 4,
      );
    }
  });
});
