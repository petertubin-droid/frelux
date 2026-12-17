/**
 * Behavioural tests for the external scaffolding estimator: a visitor enters a
 * 24 m × 6 m face, picks steel tube or bamboo, presses Calculate materials and
 * reads the bill. Hand-worked at the defaults (2 m lift, 2.4 m bay, 4 boards per
 * bay, ties every 4 m, 1.05 m deck):
 *   lifts = ceil(6/2) = 3; bays = ceil(24/2.4) = 10; standards = 2(10+1) = 22;
 *   ledgers = 2·10·3 = 60; transoms = 11·3 = 33; boards = 3·10·4 = 120;
 *   ties = ceil(24/4)·ceil(6/4) = 12.
 *   Tube = 22·6 + 60·2.4 + 33·1.05 = 310.65 m; couplers = 2(60+33) = 186;
 *   boards = 120 × 2.4 = 288 m. Bamboo poles (6 m) = 22·1 + 60 + 33 = 115;
 *   lashing = 186 × 1.5 m = 279 m. Netting = face = 144 m².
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

import ExternalScaffoldingEstimator from "@/pages/ExternalScaffoldingEstimator";

function face(run: string, height: string) {
  render(
    <MemoryRouter>
      <ExternalScaffoldingEstimator />
    </MemoryRouter>,
  );
  chooseUnit("Metres");
  typeInto(/^Length of the face/, run);
  typeInto(/^Scaffold height/, height);
}

describe("External scaffolding estimator — visitor flow", () => {
  it("steel tube scaffold for a 24 × 6 m face matches the hand-worked schedule", () => {
    face("24", "6");
    calculate();
    expect(billQty("Steel scaffold tube")).toBeCloseTo(310.65, 1);
    expect(billQty("Right-angle couplers")).toBe(186);
    expect(billQty("Scaffold boards (working deck)")).toBeCloseTo(288, 1);
    expect(billQty("Wall ties")).toBe(12);
    expect(hasBillRow("Debris netting")).toBe(false);
    expect(hasBillRow(/^Bamboo/)).toBe(false);
  });

  it("bamboo swaps tube and couplers for 6 m poles, lashing and planks", () => {
    face("24", "6");
    pick(/^Scaffold system/, "bamboo");
    calculate();
    expect(billQty("Bamboo poles, 6 m")).toBe(115);
    expect(billQty("Bamboo lashing rope")).toBeCloseTo(279, 1);
    expect(billQty("Bamboo scaffold planks (working deck)")).toBeCloseTo(288, 1);
    expect(hasBillRow("Steel scaffold tube")).toBe(false);
  });

  it("wrapping the elevation adds netting equal to the face area", () => {
    face("24", "6");
    pick(/^Debris netting/, "yes");
    calculate();
    expect(billQty("Debris netting")).toBeCloseTo(144, 1);
  });

  it("a 1.2 m bay doubles the bays and the ledger couplers", () => {
    face("24", "6");
    typeInto(/^Bay length/, "1.2");
    calculate();
    // bays 20, standards 42, ledgers 120, transoms 63 → couplers 2 × 183
    expect(billQty("Right-angle couplers")).toBe(366);
  });

  it("a missing height produces no bill", () => {
    face("24", "");
    calculate();
    expect(hasBillRow("Steel scaffold tube")).toBe(false);
  });
});
