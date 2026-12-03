/**
 * Material quantities, recomputed by hand (audit 2026-12-03).
 *
 * The engine designs the slab and stair, then converts concrete to bags, sand
 * and aggregate. These expectations are derived from the mix definition, not
 * from the engine's output, so a regression fails rather than redefining the
 * answer:
 *
 *  - the batchable grade is the nominal 1:1.5:3 (5.5 parts);
 *  - dry volume is 1.54 x the ordered wet volume (BS 8500 site practice);
 *  - a 50 kg bag occupies 50/1440 m3 at 1440 kg/m3 loose bulk density;
 *  - cement = dry x (1/5.5) x 1440 / bagKg, rounded UP to whole bags;
 *  - sand = dry x (1.5/5.5) and aggregate = dry x (3/5.5).
 */
import { describe, expect, it } from "vitest";

import { calculateSuspendedFloorAndStair } from "./suspended-floor-stair";

const DRY_WET = 1.54;
const CEMENT_DENSITY = 1440;
const PARTS = 1 + 1.5 + 3;

const slab = (extra = {}) =>
  calculateSuspendedFloorAndStair({
    marketCode: "NG",
    floorLengthM: 10.19,
    floorWidthM: 6.4,
    suspendedFloors: 1,
    floorToFloorM: 3.3,
    ...extra,
  });

describe("suspended floor: concrete is the net slab plus the stair", () => {
  it("takes the slab volume from the net area, with the stair opening out", () => {
    const r = slab();
    const byHand =
      (r.slab.netAreaM2 * r.slab.thicknessMm) / 1000 +
      r.stair.perStair.concreteM3;
    expect(r.totals.concreteM3).toBeCloseTo(byHand, 2);
  });

  it("adds the concrete waste to the order, not to the design volume", () => {
    const r = slab();
    expect(r.totals.concreteOrderM3).toBeCloseTo(r.totals.concreteM3 * 1.05, 2);
  });

  it("scales the whole takeoff with the number of suspended floors", () => {
    const one = slab();
    const two = slab({ suspendedFloors: 2 });
    expect(two.totals.concreteM3).toBeCloseTo(one.totals.concreteM3 * 2, 2);
    expect(two.totals.cementBags).toBeCloseTo(one.totals.cementBags! * 2, -1);
  });
});

describe("suspended floor: cement, sand and aggregate follow the mix", () => {
  it("converts the ordered volume to cement bags at the market bag size", () => {
    const r = slab();
    const dry = r.totals.concreteOrderM3 * DRY_WET;
    const byHand = Math.ceil(
      ((dry * (1 / PARTS) * CEMENT_DENSITY) / r.totals.cementBagKg) * 1,
    );
    expect(r.totals.cementBags).toBe(byHand);
  });

  it("splits sand and aggregate in the same proportion as the cement", () => {
    const r = slab();
    const dry = r.totals.concreteOrderM3 * DRY_WET;
    expect(r.totals.sandM3).toBeCloseTo(dry * (1.5 / PARTS), 1);
    expect(r.totals.aggregateM3).toBeCloseTo(dry * (3 / PARTS), 1);
  });

  it("uses the market's own bag size rather than a constant", () => {
    const ng = slab();
    const us = slab({ marketCode: "US" });
    expect(ng.totals.cementBagKg).toBeGreaterThan(0);
    // Different bag sizes are a fact of the market, not a rounding detail: the
    // bag count has to move with it.
    expect(ng.totals.cementBagKg).not.toBe(us.totals.cementBagKg);
    const ngBagsPerTonne = 1000 / ng.totals.cementBagKg;
    const usBagsPerTonne = 1000 / us.totals.cementBagKg;
    expect(ngBagsPerTonne).not.toBeCloseTo(usBagsPerTonne, 3);
  });
});

describe("suspended floor: props cover every square metre of soffit", () => {
  it("counts the slab and the stair props together", () => {
    const r = slab();
    // The stair soffit sits in the opening already deducted from the slab net
    // area, so the two sets of props support different areas and add. Taking
    // the larger of the two dropped the stair's props entirely.
    expect(r.totals.props).toBe(r.slab.perFloor.props + r.stair.perStair.props);
  });

  it("covers the slab soffit at one prop per 1.2 x 1.2 m", () => {
    const r = slab();
    // Props stand under soffit. The stair's formwork area also counts riser
    // boards, stringer sides and landing edges, which are vertical faces and
    // need no prop, so the stair count is its soffit alone, not its formwork.
    const slabByHand = Math.ceil(r.slab.netAreaM2 / 1.44);
    expect(r.slab.perFloor.props).toBe(slabByHand);
  });

  it("is strictly larger than either set alone", () => {
    const r = slab();
    expect(r.totals.props).toBeGreaterThan(r.slab.perFloor.props);
    expect(r.totals.props).toBeGreaterThan(r.stair.perStair.props);
  });
});

describe("suspended floor: reinforcement mass", () => {
  it("derives every bar mass from its own diameter", () => {
    const r = slab();
    const mass = r.totals.rebar.reduce((sum, group) => sum + group.massKg, 0);
    // The total carries the 5% offcut allowance on top of the cut lengths.
    expect(mass * 1.05).toBeCloseTo(r.totals.rebarMassKg, 0);
    for (const group of r.totals.rebar) {
      // 10 mm is 0.617 kg/m, 12 mm 0.888 kg/m, 16 mm 1.579 kg/m.
      const kgPerM = { 10: 0.617, 12: 0.888, 16: 1.579 }[
        group.diameterMm as 10 | 12 | 16
      ];
      if (kgPerM) {
        expect(group.massKg).toBeCloseTo(group.lengthM * kgPerM, 0);
      }
    }
  });

  it("takes binding wire as 2% of the bar mass", () => {
    const r = slab();
    // 2% of the bar mass the engine reports, which already carries the offcut
    // allowance. The difference from 2% of the cut length is under a kilogram
    // on this slab, so the basis is stated rather than argued.
    expect(r.totals.bindingWireKg).toBeCloseTo(r.totals.rebarMassKg * 0.02, 1);
  });
});
