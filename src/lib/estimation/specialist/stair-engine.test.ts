/**
 * The stairs-only engine.
 *
 * The page's promise is that a stair measured here agrees with the stair inside
 * the Suspended Slab & Stair Takeoff, that every layout it prints passes the
 * market's own stair code, and that the quantities scale with the stair rather
 * than with some hidden floor.
 */
import { describe, expect, it } from "vitest";
import { calculateStair } from "./stair-engine";
import { SpecialistInputError } from "./types";

describe("stair engine", () => {
  it("lays out a 3 m rise in Nigeria to the market's stair code", () => {
    const r = calculateStair({
      marketCode: "NG",
      floorToFloorM: 3,
      stairWidthM: 1,
    });
    expect(r.layout.risers).toBeGreaterThanOrEqual(13);
    expect(r.layout.risers).toBeLessThanOrEqual(17);
    expect(r.checks.every((c) => c.pass)).toBe(true);
    expect(r.layout.rules.markets).toContain("NG");
    expect(r.layout.pitchDeg).toBeLessThanOrEqual(
      r.layout.rules.maxPitchDeg ?? 90,
    );
  });

  it("passes its own code checks in every market it claims, at three heights", () => {
    for (const market of ["NG", "GB", "US", "AU", "DE"]) {
      for (const height of [2.4, 3.0, 3.6]) {
        const r = calculateStair({ marketCode: market, floorToFloorM: height });
        const failing = r.checks.filter((c) => !c.pass).map((c) => c.label);
        expect(failing, `${market} at ${height} m`).toEqual([]);
      }
    }
  });

  it("raises a narrow stair to the code's clear width", () => {
    const r = calculateStair({
      marketCode: "GB",
      floorToFloorM: 2.7,
      stairWidthM: 0.7,
    });
    expect(r.layout.widthM * 1000).toBeGreaterThanOrEqual(
      r.layout.rules.minWidthMm,
    );
  });

  it("measures concrete, formwork and steel for the stair alone", () => {
    const r = calculateStair({
      marketCode: "NG",
      floorToFloorM: 3,
      stairWidthM: 1,
    });
    expect(r.concreteM3).toBeGreaterThan(0.5);
    expect(r.concreteM3).toBeLessThan(6);
    expect(r.formworkM2).toBeGreaterThan(r.concreteM3);
    expect(r.rebarMassKg).toBeGreaterThan(20);
    expect(r.cementBags).toBeGreaterThan(0);
    const keys = r.lines.map((l) => l.key);
    for (const key of [
      "stair-concrete",
      "stair-formwork",
      "stair-binding-wire",
    ]) {
      expect(keys).toContain(key);
    }
    expect(keys.some((k) => k.startsWith("stair-rebar-"))).toBe(true);
    // Every line explains its own arithmetic.
    expect(r.lines.every((l) => l.basis.trim().length > 10)).toBe(true);
  });

  it("grows the quantities with the rise, not with a hidden floor", () => {
    const low = calculateStair({
      marketCode: "NG",
      floorToFloorM: 2.4,
      stairWidthM: 1,
    });
    const high = calculateStair({
      marketCode: "NG",
      floorToFloorM: 4.2,
      stairWidthM: 1,
    });
    expect(high.layout.risers).toBeGreaterThan(low.layout.risers);
    expect(high.concreteM3).toBeGreaterThan(low.concreteM3);
    expect(high.rebarMassKg).toBeGreaterThan(low.rebarMassKg);
  });

  it("agrees with the stair inside the suspended slab tool", async () => {
    const { calculateSuspendedSlabStair } =
      await import("./suspended-slab-stair-engine");
    const stair = calculateStair({
      marketCode: "NG",
      floorToFloorM: 3,
      stairWidthM: 1,
    });
    const slab = calculateSuspendedSlabStair({
      marketCode: "NG",
      floorLengthM: 12,
      floorWidthM: 10,
      suspendedFloors: 1,
      floorToFloorM: 3,
      stairWidthM: 1,
    });
    expect(stair.layout.risers).toBe(slab.takeoff.stair.layout.risers);
    expect(stair.layout.riserMm).toBeCloseTo(
      slab.takeoff.stair.layout.riserMm,
      6,
    );
    expect(stair.layout.goingMm).toBeCloseTo(
      slab.takeoff.stair.layout.goingMm,
      6,
    );
    expect(stair.layout.waistMm).toBe(slab.takeoff.stair.layout.waistMm);
    expect(stair.concreteM3).toBeCloseTo(
      slab.takeoff.stair.perStair.concreteM3,
      2,
    );
    expect(stair.formworkM2).toBeCloseTo(
      slab.takeoff.stair.perStair.formworkM2,
      2,
    );
  });

  it("is deterministic and refuses a height outside a real storey", () => {
    const a = calculateStair({ marketCode: "NG", floorToFloorM: 3 });
    const b = calculateStair({ marketCode: "NG", floorToFloorM: 3 });
    expect(JSON.stringify(a)).toBe(JSON.stringify(b));
    expect(() =>
      calculateStair({ marketCode: "NG", floorToFloorM: 9 }),
    ).toThrow(SpecialistInputError);
    expect(() =>
      calculateStair({ marketCode: "NG", floorToFloorM: Number.NaN }),
    ).toThrow(SpecialistInputError);
  });
});
