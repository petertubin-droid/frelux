/**
 * Behavioural tests for the slab prop & formwork (Acrow) calculator: a visitor
 * describes the slab, beams or columns, presses Calculate materials and reads
 * the bill. Hand-worked:
 *   slab props = (ceil(L ÷ grid) + 1) × (ceil(W ÷ grid) + 1), edges included;
 *   primary bearers = prop columns × L; forkheads = one per prop;
 *   column contact = n × 2(a + b) × h; clamp sets = n × (ceil(h ÷ s) + 1);
 *   deck ordered = contact × (1 + waste); release oil = ceil(contact ÷ 25 m²/L).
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

vi.mock("@/components/calculators/SaveToProjectButton", () => ({
  default: () => null,
}));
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

import SlabPropFormworkCalculator from "@/pages/SlabPropFormworkCalculator";

const open = () =>
  render(
    <MemoryRouter>
      <SlabPropFormworkCalculator />
    </MemoryRouter>,
  );

const sizedProps = () => {
  const rows = Array.from(document.querySelectorAll("tbody tr td span.font-medium"));
  return rows.filter((s) => /^Size \d Acrow props/.test(s.textContent ?? "")).length;
};

describe("Slab prop & formwork calculator — visitor flow", () => {
  it("6 × 4 m slab on a 1.0 m grid sets 35 props at every intersection", () => {
    open();
    chooseUnit("Metres");
    typeInto(/^Floor-to-soffit headroom/, "3");
    typeInto(/^Slab length/, "6");
    typeInto(/^Slab width/, "4");
    typeInto(/^Slab thickness/, "0.15");
    pick(/^Prop grid/, "heavy");
    calculate();
    // (6 + 1) × (4 + 1) = 35, not 6 × 4 = 24 which leaves the edges bare.
    expect(billQty(/^Size \d Acrow props$/)).toBe(35);
    expect(sizedProps()).toBe(1);
    expect(billQty("U-heads / forkheads")).toBe(35);
    expect(billQty(/^Primary bearers/)).toBeCloseTo(30, 2); // 5 lines × 6 m
  });

  it("columns only: contact area, clamps, push-pull props and oil", () => {
    open();
    chooseUnit("Metres");
    pick(/^Decking slab/, "no");
    pick(/^Columns$/, "yes");
    typeInto(/^Number of columns/, "4");
    typeInto(/^Column height/, "3");
    typeInto(/^Column side A/, "0.3");
    typeInto(/^Column side B/, "0.3");
    typeInto(/^Push-pull props per column/, "2");
    typeInto(/^Clamp spacing/, "0.6");
    typeInto(/^Cutting waste/, "10");
    calculate();
    // contact 4 × 2 × 0.6 × 3 = 14.4 m² → × 1.10 = 15.84 m² of plywood
    expect(billQty(/^Formwork deck: Plywood/)).toBeCloseTo(15.84, 2);
    expect(billQty("Column clamp sets")).toBe(24); // 4 × (ceil(3 ÷ 0.6) + 1)
    expect(billQty("Push-pull props (column alignment)")).toBe(8);
    expect(billQty("Formwork release oil")).toBe(1); // ceil(14.4 ÷ 25)
    expect(hasBillRow(/^Size \d Acrow props/)).toBe(false);
  });

  it("weekly hire bills 14 days as 2 prop-weeks per prop", () => {
    open();
    chooseUnit("Metres");
    typeInto(/^Floor-to-soffit headroom/, "3");
    typeInto(/^Slab length/, "6");
    typeInto(/^Slab width/, "4");
    typeInto(/^Slab thickness/, "0.15");
    pick(/^Prop grid/, "heavy");
    pick(/^Pricing/, "hire_weekly");
    typeInto(/^Days in place/, "14");
    calculate();
    expect(billQty(/^Size \d Acrow props \(hire\)$/)).toBe(70); // 35 × 2
  });

  it("converts feet: a 19.685 × 13.123 ft slab is the 6 × 4 m slab", () => {
    open();
    chooseUnit("Feet");
    typeInto(/^Floor-to-soffit headroom/, "9.8425");
    typeInto(/^Slab length/, "19.685");
    typeInto(/^Slab width/, "13.123");
    typeInto(/^Slab thickness/, "0.492");
    pick(/^Prop grid/, "heavy");
    calculate();
    expect(billQty(/^Size \d Acrow props$/)).toBe(35);
  });

  it("a blank slab produces no prop bill", () => {
    open();
    calculate();
    expect(hasBillRow(/^Size \d Acrow props/)).toBe(false);
  });
});
