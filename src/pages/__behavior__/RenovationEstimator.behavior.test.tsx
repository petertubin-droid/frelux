/**
 * Behavioural tests for the renovation estimator: a visitor picks Custom,
 * types one room, ticks the work and presses Calculate materials. Hand-worked:
 *   wall area = 2(L + W) × H; ceiling = L × W; paint application = area × 2 coats
 *   (labour, billed on the area worked); a blank room is never measured as zero.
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

import RenovationEstimator from "@/pages/RenovationEstimator";

const open = () =>
  render(
    <MemoryRouter>
      <RenovationEstimator />
    </MemoryRouter>,
  );

const custom = () =>
  fireEvent.click(screen.getByRole("button", { name: /^Custom/ }));
const room = (l: string, w: string, h: string) => {
  typeInto(/^Length \(/, l);
  typeInto(/^Width \(/, w);
  typeInto(/^Height \(/, h);
};
const tick = (label: string) =>
  fireEvent.click(screen.getByRole("checkbox", { name: label }));

describe("Renovation estimator — visitor flow", () => {
  it("4 × 3 × 2.7 m room: two coats to the walls billed on the area worked", () => {
    open();
    custom();
    room("4", "3", "2.7");
    calculate();
    // 2 × (4 + 3) × 2.7 = 37.8 m² × 2 coats = 75.6 m² — not 83.16 (the 10%
    // roller loss belongs to the paint, not the painter's measured area).
    expect(billQty("Room 1: Paint to walls, 2 coats")).toBeCloseTo(75.6, 2);
    expect(hasBillRow(/Paint to ceiling/)).toBe(false);
  });

  it("ticking Paint ceiling adds the 12 m² soffit at two coats", () => {
    open();
    custom();
    room("4", "3", "2.7");
    tick("Paint ceiling");
    calculate();
    expect(billQty("Room 1: Paint to ceiling, 2 coats")).toBeCloseTo(24, 2);
  });

  it("feet: a 13.12 × 9.84 × 8.86 ft room is the 4 × 3 × 2.7 m room", () => {
    open();
    custom();
    pick(/^Units/, "feet");
    room("13.1234", "9.84252", "8.85827");
    calculate();
    expect(billQty("Room 1: Paint to walls, 2 coats")).toBeCloseTo(75.6, 1);
  });

  it("a blank custom room is not measured as zero", () => {
    open();
    custom();
    calculate();
    expect(hasBillRow(/Paint to walls/)).toBe(false);
    expect(document.body.textContent).toMatch(/Add at least one room/);
  });
});
