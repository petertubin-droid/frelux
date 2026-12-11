import { describe, expect, it } from "vitest";
import {
  calculateJoineryMetalwork,
  BASE_CABINET_MODULE_M,
  RAILING_BAR_SPACING_M,
  RAILING_POST_SPACING_M,
} from "./joinery-metalwork-engine";

const line = (
  result: ReturnType<typeof calculateJoineryMetalwork>,
  key: string,
) => result.lines.find((entry) => entry.key === key);

describe("calculateJoineryMetalwork", () => {
  it("counts a kitchen run at the trade module", () => {
    const result = calculateJoineryMetalwork({
      kitchenBaseRunM: 3.6,
      kitchenWallUnitCount: 4,
    });
    expect(line(result, "base-cabinets")?.quantity).toBe(
      3.6 / BASE_CABINET_MODULE_M,
    );
    expect(line(result, "wall-units")?.quantity).toBe(4);
    expect(line(result, "worktop")?.quantity).toBe(3.6);
    expect(line(result, "end-panels")?.quantity).toBe(2);
  });

  it("rounds a part module up, never down", () => {
    const result = calculateJoineryMetalwork({ kitchenBaseRunM: 3.7 });
    expect(line(result, "base-cabinets")?.quantity).toBe(7);
  });

  it("defaults the worktop to the base run unless a separate run is entered", () => {
    const withRun = calculateJoineryMetalwork({
      kitchenBaseRunM: 4,
      worktopRunM: 4.6,
    });
    expect(line(withRun, "worktop")?.quantity).toBe(4.6);
    const withoutRun = calculateJoineryMetalwork({ kitchenBaseRunM: 4 });
    expect(line(withoutRun, "worktop")?.quantity).toBe(4);
  });

  it("counts wardrobe doors and bays on their own modules", () => {
    const result = calculateJoineryMetalwork({
      wardrobeRunM: 3,
      wardrobeHeightM: 2.4,
    });
    expect(line(result, "wardrobe-doors")?.quantity).toBe(5);
    expect(line(result, "wardrobe-bays")?.quantity).toBe(3);
    expect(line(result, "wardrobe-rail")?.quantity).toBe(3);
    expect(line(result, "wardrobe-boards")?.quantity).toBe(14.4);
  });

  it("counts balustrade posts, bars and bar length", () => {
    const result = calculateJoineryMetalwork({
      railingRunM: 3.6,
      railingHeightM: 1.1,
    });
    expect(line(result, "railing-posts")?.quantity).toBe(
      Math.ceil(3.6 / RAILING_POST_SPACING_M) + 1,
    );
    const bars = Math.floor(3.6 / RAILING_BAR_SPACING_M);
    expect(line(result, "railing-bars")?.quantity).toBe(bars);
    expect(line(result, "railing-bar-length")?.quantity).toBeCloseTo(
      bars * 1.1,
      2,
    );
    expect(line(result, "railing-top-rail")?.quantity).toBe(3.6);
  });

  it("counts burglary bars per opening and repeats the count", () => {
    const result = calculateJoineryMetalwork({
      burglaryOpenings: [{ widthM: 1.2, heightM: 1.2, count: 2 }],
    });
    const area = line(result, "burglary-area");
    expect(area?.quantity).toBeCloseTo(2.88, 2);
    // 13 verticals and 5 horizontals per opening, repeated twice.
    const vertical = Math.ceil(1.2 / 0.1) + 1;
    const horizontal = Math.ceil(1.2 / 0.3) + 1;
    expect(line(result, "burglary-bars")?.quantity).toBeCloseTo(
      (vertical * 1.2 + horizontal * 1.2) * 2,
      2,
    );
  });

  it("counts windows by area and number", () => {
    const result = calculateJoineryMetalwork({
      aluminiumWindowOpenings: [
        { widthM: 1.5, heightM: 1.2, count: 4 },
        { widthM: 0, heightM: 1.2, count: 2 },
      ],
    });
    expect(line(result, "window-count")?.quantity).toBe(4);
    expect(line(result, "window-area")?.quantity).toBeCloseTo(7.2, 2);
  });

  it("leaves every line unpriced when no rate is entered", () => {
    const result = calculateJoineryMetalwork({
      kitchenBaseRunM: 3,
      securityDoorCount: 2,
    });
    expect(result.total).toBeNull();
    expect(result.pricedLines).toBe(0);
    expect(result.unpricedLines).toBe(result.lines.length);
    expect(result.lines.every((entry) => entry.amount === null)).toBe(true);
  });

  it("prices only the lines that have a rate", () => {
    const result = calculateJoineryMetalwork({
      kitchenBaseRunM: 3,
      kitchenWallUnitCount: 2,
      railingRunM: 2,
      rates: { baseCabinet: 45000, railingPerM: 60000 },
    });
    // Five base cabinets at 45,000 and two metres of railing at 60,000.
    expect(line(result, "base-cabinets")?.amount).toBe(225000);
    expect(line(result, "railing-run")?.amount).toBe(120000);
    expect(line(result, "wall-units")?.amount).toBeNull();
    expect(result.total).toBe(345000);
    expect(result.pricedLines).toBe(2);
    expect(result.unpricedLines).toBeGreaterThan(0);
  });

  it("refuses a negative measurement instead of quoting it", () => {
    expect(() => calculateJoineryMetalwork({ kitchenBaseRunM: -2 })).toThrow(
      /cannot be negative/,
    );
    expect(() =>
      calculateJoineryMetalwork({ kitchenBaseRunM: Infinity }),
    ).toThrow(/cannot be negative or invalid/);
    expect(() =>
      calculateJoineryMetalwork({
        burglaryOpenings: [{ widthM: -1, heightM: 1, count: 1 }],
      }),
    ).toThrow(/cannot be negative/);
  });

  it("returns no lines at all for an empty form", () => {
    const result = calculateJoineryMetalwork({});
    expect(result.lines).toHaveLength(0);
    expect(result.total).toBeNull();
    expect(result.assumptions.length).toBeGreaterThan(0);
  });
});

describe("joinery counts and floating point", () => {
  const qty = (r: ReturnType<typeof calculateJoineryMetalwork>, key: string) =>
    r.lines.find((line) => line.key === key)?.quantity;

  it("gives a 2.1 m opening eight horizontal bars, not nine", () => {
    // 2.1 / 0.3 is 7.000000000000001 in binary; the count is 7 spaces + 1.
    const r = calculateJoineryMetalwork({
      burglaryOpenings: [{ widthM: 1, heightM: 2.1, count: 1 }],
    });
    // vertical: 1 / 0.1 + 1 = 11 bars of 2.1 m; horizontal: 8 bars of 1 m.
    expect(qty(r, "burglary-bars")).toBeCloseTo(11 * 2.1 + 8 * 1, 6);
  });

  it("does not drop a baluster on a 3.3 m run", () => {
    // 3.3 / 0.11 is 29.999999999999996 in binary; the run takes 30 bars.
    const r = calculateJoineryMetalwork({ railingRunM: 3.3, railingHeightM: 1 });
    expect(qty(r, "railing-bars")).toBe(30);
  });
});
