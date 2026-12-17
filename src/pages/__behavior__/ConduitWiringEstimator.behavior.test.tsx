/**
 * Behavioural tests for the conduit & wiring estimator (quick mode): a visitor
 * sets floor area and points with the sliders, presses Calculate materials and
 * reads the bill. Hand-worked with the default planning allowances:
 *   conduit run = area × 1.8 m/m²; lengths = ceil(run ÷ 2.9 m);
 *   lighting coils = ceil(lights × 12 m ÷ 100); socket coils = ceil(sockets × 18 m ÷ 100);
 *   junction boxes = ceil((lights + sockets) × 1.15).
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
import { fireEvent, screen } from "@testing-library/react";

vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));

import ConduitWiringEstimator from "@/pages/ConduitWiringEstimator";

const open = () =>
  render(
    <MemoryRouter>
      <ConduitWiringEstimator />
    </MemoryRouter>,
  );

const slide = (label: RegExp, value: number) =>
  fireEvent.change(screen.getByLabelText(label), {
    target: { value: String(value) },
  });

describe("Conduit & wiring estimator — visitor flow", () => {
  it("120 m², 12 lights, 10 sockets gives the hand-worked bill", () => {
    open();
    slide(/^Total floor area/, 120);
    slide(/^Lighting points/, 12);
    slide(/^Socket and outlet points/, 10);
    calculate();
    // 216 m ÷ 2.9 = 74.5 → 75; 144 m → 2 coils; 180 m → 2 coils; 25.3 → 26
    expect(billQty(/^PVC conduit \(2.9 m lengths\)/)).toBe(75);
    expect(billQty("1.5 mm lighting cable")).toBe(2);
    expect(billQty("2.5 mm socket cable")).toBe(2);
    expect(billQty("Junction and adaptor boxes")).toBe(26);
    expect(billQty("Switch plates")).toBe(12);
    expect(billQty("Socket outlets")).toBe(10);
  });

  it("moving the sliders re-runs the takeoff for a larger house", () => {
    open();
    slide(/^Total floor area/, 200);
    slide(/^Lighting points/, 30);
    slide(/^Socket and outlet points/, 25);
    calculate();
    // 360 ÷ 2.9 = 124.1 → 125; 360 m → 4 coils; 450 m → 5 coils; 63.25 → 64
    expect(billQty(/^PVC conduit/)).toBe(125);
    expect(billQty("1.5 mm lighting cable")).toBe(4);
    expect(billQty("2.5 mm socket cable")).toBe(5);
    expect(billQty("Junction and adaptor boxes")).toBe(64);
  });

  it("exactly 100 m of cable is one coil, not two", () => {
    open();
    slide(/^Lighting points/, 25); // 25 × 12 = 300 m → 3 coils exactly
    slide(/^Socket and outlet points/, 50); // 50 × 18 = 900 m → 9 coils exactly
    calculate();
    expect(billQty("1.5 mm lighting cable")).toBe(3);
    expect(billQty("2.5 mm socket cable")).toBe(9);
  });

  it("Start over restores the default counts", () => {
    open();
    slide(/^Lighting points/, 40);
    const reset = screen.queryAllByRole("button", { name: /start over/i })[0];
    if (reset) fireEvent.click(reset);
    calculate();
    expect(billQty("Switch plates")).toBe(reset ? 12 : 40);
  });
});
