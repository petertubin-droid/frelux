/**
 * Paint deducts openings with the shared policy, not a private copy.
 *
 * The audit of 3 Dec 2026 found the paint engine carrying its own tiered rule.
 * It is the same rule `openings.ts` states, so the engine now delegates to it.
 * These tests are the guard: a door must deduct identically whether it is
 * priced by paint or by the shared module, in every unit paint accepts.
 */

import { describe, expect, it } from "vitest";

import {
  calculateTradeOpeningDeduction,
  paintOpeningGroups,
  tradePracticeOpeningDeduction,
} from "@/lib/estimation/paint-engine";
import { tradeDeduction } from "@/lib/estimation/openings";
import type { Unit } from "@/types";

const door = { width: 0.9, height: 2.1, quantity: 1 };

describe("paint openings use the shared policy", () => {
  it("deducts a 0.9 x 2.1 m door exactly as openings.ts does", () => {
    const paint = tradePracticeOpeningDeduction([door], "meters", 230);
    const shared = tradeDeduction(paintOpeningGroups([door], "meters"), 230);
    expect(paint.deduction_m2).toBeCloseTo(shared.deductionM2, 2);
    expect(paint.partial_openings).toBe(shared.partial);
    expect(paint.full_openings).toBe(shared.full);
    expect(paint.small_openings).toBe(shared.small);
  });

  it("keeps an opening of 0.5 m² or less, because the reveal offsets it", () => {
    const tiny = tradePracticeOpeningDeduction(
      [{ width: 0.6, height: 0.8, quantity: 1 }],
      "meters",
      230,
    );
    expect(tiny.deduction_m2).toBe(0);
    expect(tiny.small_openings).toBe(1);
  });

  it("deducts a large opening in full and adds its jamb reveal", () => {
    const wide = tradePracticeOpeningDeduction(
      [{ width: 2.4, height: 2.4, quantity: 1 }],
      "meters",
      230,
    );
    expect(wide.full_openings).toBe(1);
    // 2.4 x 2.4 = 5.76 m² deducted, reveal (2h + w) x 0.23 added back.
    expect(wide.deduction_m2).toBeCloseTo(5.76, 2);
    expect(wide.reveal_addition_m2).toBeCloseTo((2 * 2.4 + 2.4) * 0.23, 2);
  });

  it("reads feet as feet, so a 3 ft door is not a 3 m door", () => {
    const feet = tradePracticeOpeningDeduction(
      [{ width: 3, height: 6.8, quantity: 1 }],
      "feet",
      230,
    );
    // 3 x 6.8 ft = 0.9144 x 2.0726 m = 1.895 m², deducted at 85%.
    expect(feet.deduction_m2).toBeCloseTo(0.85 * (0.9144 * 2.07264), 1);
    expect(feet.partial_openings).toBe(1);
  });

  it("agrees with the shared module in inches too", () => {
    const inches = [{ width: 36, height: 80, quantity: 2 }];
    const paint = tradePracticeOpeningDeduction(inches, "inches", 230);
    const shared = tradeDeduction(paintOpeningGroups(inches, "inches"), 230);
    expect(paint.deduction_m2).toBeCloseTo(shared.deductionM2, 2);
  });

  it("reports no openings as no deduction, not as a zero-size opening", () => {
    const none = tradePracticeOpeningDeduction([], "meters", 230);
    expect(none.deduction_m2).toBe(0);
    expect(none.small_openings + none.partial_openings + none.full_openings).toBe(0);
  });

  it("keeps the wall-thickness reveal on the legacy deduction helper", () => {
    const result = calculateTradeOpeningDeduction(
      [{ width: 2.4, height: 2.4, quantity: 1 }],
      "meters",
    );
    expect(result.grossOpeningArea).toBeCloseTo(5.76, 2);
    expect(result.revealAreaAdded).toBeCloseTo((2 * 2.4 + 2.4) * 0.15, 2);
    expect(result.netDeductionArea).toBeCloseTo(
      5.76 - (2 * 2.4 + 2.4) * 0.15,
      2,
    );
  });
});

describe("paint units map to the shared length units", () => {
  const cases: [Unit, number, number][] = [
    ["meters", 0.9, 1000],
    ["feet", 3, 304.8],
    ["inches", 36, 25.4],
    ["centimeters", 90, 10],
    ["millimeters", 900, 1],
  ];

  it("converts each unit to millimetres exactly once", () => {
    for (const [unit, width, factor] of cases) {
      const groups = paintOpeningGroups([{ width, height: 2, quantity: 1 }], unit);
      expect(groups[0].widthMm).toBe(Math.round(width * factor));
    }
  });
});
