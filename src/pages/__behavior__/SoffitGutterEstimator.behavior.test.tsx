/**
 * Behavioural tests for the soffit, fascia and gutter estimator: a visitor
 * enters the eaves perimeter (or a footprint), presses Calculate materials and
 * reads the bill. Hand-worked with the default rules (5% waste, a downpipe every
 * 12 m, a bracket every 0.6 m):
 *   fascia = gutter = P × 1.05; soffit strip = P × overhang × 1.05;
 *   footprint band = (L + 2o)(W + 2o) − L·W, × 1.05;
 *   downpipes = ceil(P ÷ 12); brackets = ceil(gutter ÷ 0.6).
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  billQty,
  calculate,
  hasBillRow,
  pick,
  typeInto,
  chooseUnit,
} from "./specialty-shell-helpers";

vi.mock("@/components/ui/AdSlot", () => ({ default: () => null }));
vi.mock("@/lib/seo", () => ({
  useSeo: vi.fn(),
  useBreadcrumbJsonLd: vi.fn(),
  useFaqJsonLd: vi.fn(),
}));
vi.mock("@/components/calculators/useSpecialtyPrices", () => ({
  useSpecialtyPrices: () => ({
    priceMap: {},
    ruleRows: [],
    bookSummary: null,
    loading: false,
  }),
  mergePriceOverrides: (base: Record<string, number | null>) => ({ ...base }),
}));
vi.mock("@/lib/pricing/price-book-context", () => ({
  usePriceBook: () => ({
    book: { version: 1, entries: [] },
    resolve: () => ({ rates: {}, skipped: [] }),
    saveEntry: () => ({ ok: false, reason: "not here" }),
    removeEntry: () => {},
  }),
}));

import SoffitGutterEstimator from "@/pages/SoffitGutterEstimator";

const open = () =>
  render(
    <MemoryRouter>
      <SoffitGutterEstimator />
    </MemoryRouter>,
  );

describe("Soffit & gutter estimator — visitor flow", () => {
  it("40 m eaves perimeter at 0.6 m overhang gives the hand-worked bill", () => {
    open();
    chooseUnit("Metres");
    typeInto(/^Roof perimeter at the eaves/, "40");
    typeInto(/^Eaves overhang width/, "0.6");
    calculate();
    expect(billQty("Fascia board")).toBeCloseTo(42, 1); // 40 × 1.05
    expect(billQty("Rainwater gutter")).toBeCloseTo(42, 1);
    expect(billQty(/^Soffit panels/)).toBeCloseTo(25.2, 1); // 40 × 0.6 × 1.05
    expect(billQty("Downpipes")).toBe(4); // ceil(40 ÷ 12)
    expect(billQty("Gutter brackets")).toBe(70); // ceil(42 ÷ 0.6)
  });

  it("derives the eaves from a 10 × 8 m footprint without double-counting corners", () => {
    open();
    chooseUnit("Metres");
    pick(/^How do you have the perimeter/, "footprint");
    typeInto(/^Building length/, "10");
    typeInto(/^Building width/, "8");
    typeInto(/^Eaves overhang width/, "0.5");
    calculate();
    // P = 2 × 11 + 2 × 9 = 40 m; band = 11 × 9 − 80 = 19 m² → × 1.05
    expect(billQty("Fascia board")).toBeCloseTo(42, 1);
    expect(billQty(/^Soffit panels/)).toBeCloseTo(19.95, 1);
    expect(billQty("Downpipes")).toBe(4);
  });

  it("converts feet: 100 ft perimeter with a 2 ft overhang", () => {
    open();
    chooseUnit("Feet");
    typeInto(/^Roof perimeter at the eaves/, "100");
    typeInto(/^Eaves overhang width/, "2");
    calculate();
    // 30.48 m × 1.05 = 32.0 m; 30.48 × 0.6096 × 1.05 = 19.5 m²
    expect(billQty("Fascia board")).toBeCloseTo(32, 0);
    expect(billQty(/^Soffit panels/)).toBeCloseTo(19.51, 0);
    expect(billQty("Downpipes")).toBe(3); // ceil(30.48 ÷ 12)
  });

  it("PVC finish names the soffit line PVC", () => {
    open();
    chooseUnit("Metres");
    typeInto(/^Roof perimeter at the eaves/, "40");
    pick(/^Soffit finish/, "pvc");
    calculate();
    expect(hasBillRow(/^Soffit panels \(.*pvc/i)).toBe(true);
  });

  it("a blank perimeter produces no bill", () => {
    open();
    calculate();
    expect(hasBillRow("Fascia board")).toBe(false);
  });
});
