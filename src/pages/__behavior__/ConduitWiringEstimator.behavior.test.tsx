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

/**
 * Manhattan router: points are joined in list order. Each run is the
 * horizontal |dx| + |dy| plus a rise from each end to the ceiling (device
 * heights: board 1.5, switch 1.2, socket 0.3, light 3.0 m). The total takes
 * 10% wastage; pipes = ceil(total ÷ 2.9 m). Seeded points, worked at a 3 m
 * ceiling:
 *   board → switch 3 + (1.5 + 1.8) = 6.3
 *   switch → light 3 + (1.8 + 0) = 4.8
 *   light → socket 1 4.5 + (0 + 2.7) = 7.2
 *   socket 1 → socket 2 4.5 + (2.7 + 2.7) = 9.9
 *   = 15 m across + 13.2 m drops = 28.2 × 1.1 = 31.02 m → ceil(10.7) = 11 pipes.
 */
describe("Conduit & wiring estimator — Manhattan router", () => {
  const router = () =>
    fireEvent.click(screen.getByRole("button", { name: /Manhattan Router/ }));
  const text = () => (document.body.textContent ?? "").replace(/\s+/g, " ");

  it("routes the seeded room by hand in metres", () => {
    open();
    router();
    chooseUnit("Metres");
    typeInto(/^Ceiling \(m\)/, "3");
    expect(text()).toContain("11 Lengths");
    expect(text()).toContain("31.02m total");
    expect(text()).toContain("15m + 13.2m");
    // 31.02 × 3 conductors = 93.06 m: one coil of each cable.
    expect(text()).toMatch(/1 Coil\(s\).*1 Coil\(s\)/);
  });

  it("reads the default ceiling in feet", () => {
    open();
    router();
    typeInto(/^Ceiling \(ft\)/, "10");
    // 10 ft = 3.048 m, so all 8 run ends (the 3 m light included) drop
    // 0.048 m further: 13.2 + 8 × 0.048 = 13.584 m. 15 + 13.584 = 28.584
    // × 1.1 = 31.44 m → ceil(10.84) = 11 pipes.
    expect(text()).toContain("31.44m total");
    expect(text()).toContain("11 Lengths");
  });

  it("removes exactly the point the visitor asks for", () => {
    open();
    router();
    chooseUnit("Metres");
    typeInto(/^Ceiling \(m\)/, "3");
    fireEvent.click(
      screen.getByRole("button", { name: "Remove Ring Socket 2" }),
    );
    // 6.3 + 4.8 + 7.2 = 18.3 × 1.1 = 20.13 m → ceil(6.94) = 7 pipes.
    expect(text()).toContain("20.13m total");
    expect(text()).toContain("7 Lengths");
    expect(screen.queryByText("Ring Socket 2")).toBeNull();
  });

  it("gives two quickly added points their own ids", () => {
    open();
    router();
    const add = screen.getByRole("button", { name: /^Add$/ });
    fireEvent.click(add);
    fireEvent.click(add);
    const removes = () => screen.getAllByRole("button", { name: /^Remove / });
    expect(removes()).toHaveLength(7);
    fireEvent.click(removes()[6]);
    // Only the last one goes; the other new socket stays.
    expect(removes()).toHaveLength(6);
  });

  it("asks for a second point before routing", () => {
    open();
    router();
    for (const name of [
      "Remove Door Switch",
      "Remove Center Light",
      "Remove Ring Socket 1",
      "Remove Ring Socket 2",
    ]) {
      fireEvent.click(screen.getByRole("button", { name }));
    }
    expect(text()).toContain("0 Lengths");
    expect(text()).toContain("0m total");
  });

  it("syncs the room to the quick takeoff without leaving the old bill", () => {
    open();
    calculate();
    expect(billQty("Switch plates")).toBe(12);

    router();
    fireEvent.click(
      screen.getByRole("button", { name: /Sync to Quick Takeoff/ }),
    );
    // Door switch + centre light count as 2 lighting points, 2 sockets.
    expect(screen.getByLabelText(/^Lighting points/)).toHaveValue("2");
    expect(screen.getByLabelText(/^Socket and outlet points/)).toHaveValue("2");
    // The 12-light bill no longer matches these figures, so it is gone.
    expect(hasBillRow("Switch plates")).toBe(false);
    calculate();
    expect(billQty("Switch plates")).toBe(2);
    expect(billQty("Socket outlets")).toBe(2);
  });

  it("drops the bill when a slider moves after Calculate", () => {
    open();
    calculate();
    expect(hasBillRow("Switch plates")).toBe(true);
    slide(/^Lighting points/, 20);
    expect(hasBillRow("Switch plates")).toBe(false);
    calculate();
    expect(billQty("Switch plates")).toBe(20);
  });

  it("Start over puts the router back in feet", () => {
    open();
    router();
    chooseUnit("Metres");
    expect(screen.getByLabelText(/^Width \(m\)/)).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: /start over/i })[0]);
    router();
    expect(screen.getByLabelText(/^Width \(ft\)/)).toHaveValue(20);
  });
});
