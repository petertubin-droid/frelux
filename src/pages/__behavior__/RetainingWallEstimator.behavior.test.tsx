/**
 * Behavioural tests for the retaining wall estimator: a visitor measures a wall
 * in metres, picks soil and stem, presses Calculate materials and reads the
 * bill. Hand-worked: blocks = ceil(L × H × 10/m² × 1.10), weep holes =
 * ceil(L ÷ 1.5 m); weaker soil needs a wider footing.
 */
import React from "react";
import { describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import {
  billQty,
  calculate,
  hasBillRow,
  pageText,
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

import RetainingWallEstimator from "@/pages/RetainingWallEstimator";

function wall(length: string, height: string) {
  render(
    <MemoryRouter>
      <RetainingWallEstimator />
    </MemoryRouter>,
  );
  chooseUnit("Metres");
  typeInto(/^Wall length/, length);
  typeInto(/^Wall height/, height);
}

const footingWidth = () => {
  const m = pageText().match(/Footing width used[^\d]*([\d.]+)/);
  return m ? Number(m[1]) : NaN;
};

describe("Retaining wall estimator: what a visitor sees", () => {
  it("counts blocks and weep holes for a 10 m × 1.5 m block wall", () => {
    wall("10", "1.5");
    calculate();
    // 15 m² × 10 blocks/m² × 1.10 = 165 blocks
    expect(billQty("Hollow blocks (450 × 225)")).toBe(165);
    // 10 m ÷ 1.5 m = 6.7 → 7 weep holes
    expect(billQty("Weep hole pipes (50 mm PVC)")).toBe(7);
  });

  it("drops the blocks for a concrete stem", () => {
    wall("10", "1.5");
    pick(/^Stem construction/, "concrete");
    calculate();
    expect(hasBillRow("Hollow blocks (450 × 225)")).toBe(false);
    expect(billQty("Weep hole pipes (50 mm PVC)")).toBe(7);
  });

  it("widens the footing on wet clay", () => {
    wall("10", "1.2");
    calculate();
    const stable = footingWidth();
    pick(/^Soil type/, "wet_clay");
    calculate();
    expect(footingWidth()).toBeGreaterThan(stable);
  });

  it("gives no bill without a height", () => {
    wall("10", "");
    calculate();
    expect(hasBillRow(/Weep hole/)).toBe(false);
  });
});
