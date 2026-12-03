import { describe, expect, it } from "vitest";

import {
  calculateSuspendedFloorAndStair,
  layoutStair,
  stairRulesForMarket,
} from "./suspended-floor-stair";
import { designSlab } from "./structural-calculator";
import { rebarMassPerM } from "@/lib/estimation/shared/rebar-mass";
import { resolveCementBag } from "@/config/cement-bag";
import { resolveRebarStockLength } from "@/config/steel-stock";

const duplex = (marketCode: string, extra = {}) =>
  calculateSuspendedFloorAndStair({
    marketCode,
    floorLengthM: 8.7,
    floorWidthM: 7.5,
    suspendedFloors: 1,
    floorToFloorM: 3.3,
    ...extra,
  });

describe("stair layout follows the market's code", () => {
  it.each(["NG", "GB", "US", "AU", "DE", "BR", "IN", "JP"])(
    "%s: every rise, going, step rule and pitch is inside the limits",
    (market) => {
      const layout = layoutStair(market, 3.3);
      const rules = layout.rules;
      expect(layout.riserMm).toBeLessThanOrEqual(rules.maxRiserMm);
      expect(layout.riserMm).toBeGreaterThanOrEqual(rules.minRiserMm);
      expect(layout.goingMm).toBeGreaterThanOrEqual(rules.minGoingMm);
      expect(layout.goingMm).toBeLessThanOrEqual(rules.maxGoingMm);
      if (rules.stepRuleMm) {
        expect(layout.stepRuleMm).toBeGreaterThanOrEqual(rules.stepRuleMm.min);
        expect(layout.stepRuleMm).toBeLessThanOrEqual(rules.stepRuleMm.max);
      }
      if (rules.maxPitchDeg !== null) {
        expect(layout.pitchDeg).toBeLessThanOrEqual(rules.maxPitchDeg);
      }
      // The risers climb exactly the floor-to-floor height.
      expect(Math.abs(layout.risers * layout.riserMm - 3300)).toBeLessThan(layout.risers * 0.05 + 1e-9);
      expect(layout.flights[0] + layout.flights[1]).toBe(layout.risers);
      expect(layout.widthM * 1000).toBeGreaterThanOrEqual(rules.minWidthMm);
      expect(layout.checks).toEqual([]);
    },
  );

  it("uses the IRC in the US and the strictest envelope where no code is configured", () => {
    expect(stairRulesForMarket("US").maxRiserMm).toBe(196);
    const fallback = stairRulesForMarket("BR");
    expect(fallback.isMarketSpecific).toBe(false);
    for (const market of ["GB", "US", "AU", "DE"]) {
      const rules = stairRulesForMarket(market);
      expect(fallback.maxRiserMm).toBeLessThanOrEqual(rules.maxRiserMm);
      expect(fallback.minGoingMm).toBeGreaterThanOrEqual(rules.minGoingMm);
    }
  });
});

describe("suspended slab and stair takeoff", () => {
  const result = duplex("NG");

  it("designs the slab with the site's slab designer and uses its thickness", () => {
    const { panels } = result.slab;
    const direct = designSlab({
      span_x: Math.min(panels.spanXM, panels.spanYM),
      span_y: Math.max(panels.spanXM, panels.spanYM),
      slab_type: "two_way",
      support_condition: "continuous",
      live_load: 2.5,
      dead_load: 1.5,
      concrete_grade: result.concrete.gradeId as never,
      steel_grade: "Fe500",
      cover_mm: 25,
      market_code: "NG",
    });
    expect(result.slab.thicknessMm).toBe(direct.recommended_thickness);
    expect(result.slab.perFloor.concreteM3).toBeCloseTo(
      result.slab.netAreaM2 * (result.slab.thicknessMm / 1000),
      2,
    );
  });

  it("deducts the stair opening from the slab", () => {
    expect(result.slab.stairOpeningM2).toBeGreaterThan(0);
    expect(result.slab.netAreaM2).toBeCloseTo(
      result.slab.grossAreaM2 - result.slab.stairOpeningM2,
      2,
    );
  });

  it("adds up the stair concrete from waist, steps and landing", () => {
    const { layout } = result.stair;
    const g = layout.goingMm / 1000;
    const r = layout.riserMm / 1000;
    const waist = layout.waistMm / 1000;
    const incl = (t: number, n: number) => Math.hypot(t * g, n * r);
    const expected =
      (incl(layout.treadsPerFlight[0], layout.flights[0]) +
        incl(layout.treadsPerFlight[1], layout.flights[1])) *
        layout.widthM *
        waist +
      (layout.treadsPerFlight[0] + layout.treadsPerFlight[1]) *
        0.5 *
        r *
        g *
        layout.widthM +
      layout.landingLengthM * layout.landingDepthM * waist;
    expect(result.stair.perStair.concreteM3).toBeCloseTo(expected, 2);
  });

  it("weighs every bar with its diameter's mass and buys whole stock lengths", () => {
    for (const bar of [
      ...result.slab.perFloor.bars,
      ...result.stair.perStair.bars,
    ]) {
      expect(bar.massKg).toBeCloseTo(
        bar.totalLengthM * rebarMassPerM(bar.diameterMm),
        1,
      );
      expect(bar.bars).toBeGreaterThan(0);
    }
    const stock = resolveRebarStockLength("NG").lengthM;
    for (const line of result.totals.rebar) {
      expect(line.stockLengths).toBe(Math.ceil((line.lengthM * 1.05) / stock));
    }
    expect(result.totals.bindingWireKg).toBeCloseTo(
      result.totals.rebarMassKg * 0.02,
      1,
    );
  });

  it("splits a batchable mix into cement, sand and aggregate at the market's bag size", () => {
    const t = result.totals;
    expect(t.concreteOrderM3).toBeCloseTo(t.concreteM3 * 1.05, 1);
    const dry = t.concreteOrderM3 * 1.54;
    expect(t.cementBags).toBe(
      Math.ceil(((dry / 5.5) * 1440) / resolveCementBag("NG").bagKg),
    );
    expect(t.sandM3!).toBeCloseTo((dry * 1.5) / 5.5, 1);
    expect(t.aggregateM3!).toBeCloseTo((dry * 3) / 5.5, 1);
  });

  it("scales with the number of suspended floors", () => {
    const two = duplex("NG", { suspendedFloors: 2 });
    expect(two.totals.concreteM3).toBeCloseTo(result.totals.concreteM3 * 2, 1);
    expect(two.totals.formworkM2).toBeCloseTo(result.totals.formworkM2 * 2, 1);
  });

  it("uses each market's own bag and bar stock length", () => {
    const us = duplex("US");
    const au = duplex("AU");
    expect(us.totals.cementBagKg).toBe(resolveCementBag("US").bagKg);
    expect(us.totals.rebar[0].stockLengthM).toBe(
      resolveRebarStockLength("US").lengthM,
    );
    expect(au.totals.rebar[0].stockLengthM).toBe(
      resolveRebarStockLength("AU").lengthM,
    );
    expect(us.stair.layout.rules.code).toMatch(/IRC/);
  });

  it("orders a strong grade ready-mixed instead of inventing a site mix", () => {
    const strong = duplex("NG", { concreteGrade: "C35/45" });
    expect(strong.concrete.nominalMix).toBeNull();
    expect(strong.totals.cementBags).toBeNull();
    expect(strong.totals.concreteM3).toBeGreaterThan(0);
  });

  it("says it is preliminary and rejects nonsense input", () => {
    expect(result.warnings.join(" ")).toMatch(/structural engineer/i);
    expect(() => duplex("NG", { floorToFloorM: 12 })).toThrow();
    expect(() => duplex("")).toThrow();
  });
});
