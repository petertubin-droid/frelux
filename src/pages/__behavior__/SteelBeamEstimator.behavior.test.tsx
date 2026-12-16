/**
 * Behavioural tests for the structural steel I-beam calculator: a visitor picks
 * a profile, types a span and a count, optionally a merchant rate per tonne,
 * presses Calculate materials and reads the mass and cost. Figures are worked
 * by hand: cut length = span + 0.3 m bearing, mass = cut × beams × kg/m.
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";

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

import SteelBeamEstimator from "@/pages/SteelBeamEstimator";

function renderPage() {
  render(
    <MemoryRouter>
      <SteelBeamEstimator />
    </MemoryRouter>,
  );
}

const type = (label: RegExp, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const calculate = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Calculate materials$/ }));
const page = () => document.body.textContent ?? "";

describe("Steel beam calculator: what a visitor sees", () => {
  it("weighs two IPE 200 beams over a 20 ft span", async () => {
    renderPage();
    type(/^Span length/, "20");
    type(/^Number of beams/, "2");
    calculate();
    // 20 ft = 6.096 m + 0.3 m = 6.396 m cut × 2 × 22.4 kg/m = 286.5 kg
    await screen.findAllByText(/Structural steel IPE 200/);
    expect(page()).toMatch(/286\.5\d* kg/);
    // No rate entered: the mass is shown, the cost is left for the merchant.
    expect(page()).toMatch(/No steel rate was entered/);
  });

  it("costs the steel at the visitor's own rate per tonne", async () => {
    renderPage();
    type(/^Span length/, "20");
    type(/^Number of beams/, "2");
    type(/^Steel rate per tonne/, "1000000");
    calculate();
    await screen.findAllByText(/Structural steel IPE 200/);
    // 0.2865 t × 1,000,000 = 286,500
    expect(page()).toMatch(/286,5\d\d/);
    expect(page()).not.toMatch(/No steel rate was entered/);
  });

  it("changes the mass when the visitor picks a heavier profile", async () => {
    renderPage();
    fireEvent.change(screen.getByLabelText(/^Profile/), {
      target: { value: "ipe_240" },
    });
    type(/^Span length/, "20");
    calculate();
    // 6.396 m × 30.7 kg/m = 196.4 kg
    await screen.findAllByText(/Structural steel IPE 240/);
    expect(page()).toMatch(/196\.3\d* kg|196\.4 kg/);
  });

  it("warns about deflection on an open span past 8 m", async () => {
    renderPage();
    type(/^Span length/, "30"); // 9.144 m
    calculate();
    await screen.findAllByText(/Structural steel IPE 200/);
    expect(page()).toMatch(/deflection check before fabrication/);
  });

  it("gives no bill for a missing span", async () => {
    renderPage();
    calculate();
    expect(screen.queryAllByText(/Structural steel IPE 200/)).toHaveLength(0);
  });
});
