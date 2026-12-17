/**
 * Behavioural tests for the parapet & concrete fascia calculator: a visitor
 * sets the parapet run, height and typology, presses Calculate materials and
 * reads the bill. Hand-worked with the default rules (5% waste, 10 mm joints,
 * 75 mm coping, 90 kg/m³ stem steel, 110 kg/m³ fascia steel, 12 mm bar at
 * 0.888 kg/m × 12 m = 10.656 kg a length).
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

import ParapetFasciaCalculator from "@/pages/ParapetFasciaCalculator";

const open = () =>
  render(
    <MemoryRouter>
      <ParapetFasciaCalculator />
    </MemoryRouter>,
  );

describe("Parapet & fascia calculator — visitor flow", () => {
  it("10 m × 1 m blockwork parapet in 9 inch blocks", () => {
    open();
    chooseUnit("Metres");
    typeInto(/^Parapet run/, "10");
    typeInto(/^Height above the roof/, "1");
    calculate();
    // face 10 m²; block + joint = 0.46 × 0.235 = 0.1081 m² → ceil(92.5) = 93
    // laid, + ceil(93 × 0.05) = 5 → 98 to buy; DPC one course = 10 m.
    expect(billQty(/^Blocks \(9 inch block\)/)).toBe(98);
    expect(billQty("Damp proof course")).toBe(10);
    // A bedded coping carries no designed steel.
    expect(hasBillRow("Reinforcement, 12 mm bar")).toBe(false);
  });

  it("cast-in-place parapet: stem + coping concrete, steel and formwork", () => {
    open();
    chooseUnit("Metres");
    pick(/^How is the parapet built/, "reinforced_concrete");
    typeInto(/^Parapet run/, "10");
    typeInto(/^Height above the roof/, "1");
    calculate();
    // stem 10 × 1 × 0.15 = 1.5 m³; coping 10 × (0.15 + 2 × 0.025) × 0.075 =
    // 0.15 m³ → 1.65 m³ × 90 = 148.5 kg ÷ 10.656 = 13.9 → 14 lengths.
    expect(billQty("Reinforcement, 12 mm bar")).toBe(14);
    // formwork: both faces 20 m² + coping edges 10 × 2 × 0.075 = 1.5 m².
    expect(billQty("Formwork")).toBeCloseTo(21.5, 2);
    expect(hasBillRow(/^Blocks/)).toBe(false);
  });

  it("precast parapet counts whole panels and buys no site concrete", () => {
    open();
    chooseUnit("Metres");
    pick(/^How is the parapet built/, "precast_panel");
    typeInto(/^Parapet run/, "10");
    typeInto(/^Panel length/, "1.2");
    calculate();
    expect(billQty("Precast parapet panels")).toBe(9); // ceil(10 ÷ 1.2)
    expect(hasBillRow("Formwork")).toBe(false);
    expect(hasBillRow("Reinforcement, 12 mm bar")).toBe(false);
  });

  it("an in-situ fascia on a blockwork parapet adds its own steel", () => {
    open();
    chooseUnit("Metres");
    typeInto(/^Parapet run/, "10");
    pick(/^Fascia at the slab edge/, "in_situ");
    typeInto(/^Fascia depth/, "250");
    typeInto(/^Fascia width/, "150");
    calculate();
    // 10 × 0.25 × 0.15 = 0.375 m³ × 110 = 41.25 kg ÷ 10.656 → 4 lengths;
    // formwork = coping edges 1.5 + fascia 10 × (0.15 + 0.25) = 5.5 m².
    expect(billQty("Reinforcement, 12 mm bar")).toBe(4);
    expect(billQty("Formwork")).toBeCloseTo(5.5, 2);
  });

  it("converts feet: 32.8 ft × 3.28 ft is the 10 m × 1 m wall", () => {
    open();
    chooseUnit("Feet");
    typeInto(/^Parapet run/, "32.8084");
    typeInto(/^Height above the roof/, "3.28084");
    calculate();
    expect(billQty(/^Blocks \(9 inch block\)/)).toBe(98);
  });

  it("a blank run produces no bill", () => {
    open();
    typeInto(/^Parapet run/, "");
    calculate();
    expect(hasBillRow(/^Blocks/)).toBe(false);
  });
});
